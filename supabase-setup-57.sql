-- Run ONCE in Supabase: SQL Editor > + New query > paste ALL > Run. (After supabase-setup-56.sql.)
-- Giveaway time controls for admins and moderators:
--   * Pause the timer (it stops where it is) and resume it later
--   * Add time (also works while paused, or when the giveaway is waiting for members)
--   * Minimum members: if fewer people joined when the timer ends, the giveaway WAITS (people can still join).
--     It can be spun as soon as enough people joined. You can change the minimum at any time.
-- Safe to run again.

alter table public.giveaways add column if not exists paused_at timestamptz;
alter table public.giveaways add column if not exists min_entries int not null default 0;
alter table public.giveaways add column if not exists entries_n int not null default 0;
do $$ begin
  alter table public.giveaways add constraint giveaways_min_ok check (min_entries between 0 and 10000);
exception when duplicate_object then null; end $$;

-- the number of entries is kept on the giveaway, so the list and the home banner know it without loading every entry
create or replace function public.tg_gw_entries_n() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then update public.giveaways set entries_n = entries_n + 1 where id = new.giveaway_id;
  else update public.giveaways set entries_n = greatest(0, entries_n - 1) where id = old.giveaway_id; end if;
  return null;
end $$;
drop trigger if exists gw_entries_n on public.giveaway_entries;
create trigger gw_entries_n after insert or delete on public.giveaway_entries for each row execute function public.tg_gw_entries_n();
update public.giveaways g set entries_n = (select count(*) from public.giveaway_entries e where e.giveaway_id = g.id);

-- a new giveaway can't start paused or with fake entries
drop policy if exists "giveaways post" on public.giveaways;
create policy "giveaways post" on public.giveaways for insert to authenticated
  with check (
    public.is_mod()
    and user_id = auth.uid()
    and username = (select username from public.profiles where id = auth.uid())
    and ends_at > now()
    and paused_at is null
    and entries_n = 0
  );

-- "closed" = the wheel is done or ready: drawn, or the timer is over (and not paused) AND enough members joined.
-- A giveaway with a timer that is over but too few members is WAITING and stays open for joining.
create or replace function public.gw_closed(gid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select g.drawn_at is not null
      or (g.paused_at is null and g.ends_at <= now() and g.entries_n >= g.min_entries)
    from public.giveaways g where g.id = gid), true)
$$;
revoke all on function public.gw_closed(uuid) from public, anon;
grant execute on function public.gw_closed(uuid) to authenticated;

-- ---------- moderator controls ----------
create or replace function public.gw_pause(gid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g public.giveaways;
begin
  if not public.is_mod() then raise exception 'Only moderators can do this.'; end if;
  select * into g from public.giveaways where id = gid for update;
  if not found then raise exception 'This giveaway no longer exists.'; end if;
  if g.drawn_at is not null then raise exception 'The wheel was already spun.'; end if;
  if g.paused_at is not null then raise exception 'The timer is already paused.'; end if;
  if g.ends_at <= now() then raise exception 'The timer is already over. Add time to start it again.'; end if;
  update public.giveaways set paused_at = now() where id = gid;
end $$;

create or replace function public.gw_resume(gid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g public.giveaways;
begin
  if not public.is_mod() then raise exception 'Only moderators can do this.'; end if;
  select * into g from public.giveaways where id = gid for update;
  if not found then raise exception 'This giveaway no longer exists.'; end if;
  if g.paused_at is null then raise exception 'The timer is not paused.'; end if;
  update public.giveaways set ends_at = ends_at + (now() - paused_at), paused_at = null where id = gid;
end $$;

-- add 1 minute to 30 days. If the timer is over (waiting for members) a new countdown starts from now.
create or replace function public.gw_add_time(gid uuid, secs int) returns void
language plpgsql security definer set search_path = public as $$
declare g public.giveaways;
begin
  if not public.is_mod() then raise exception 'Only moderators can do this.'; end if;
  if secs is null or secs < 60 or secs > 2592000 then raise exception 'Add between 1 minute and 30 days.'; end if;
  select * into g from public.giveaways where id = gid for update;
  if not found then raise exception 'This giveaway no longer exists.'; end if;
  if g.drawn_at is not null then raise exception 'The wheel was already spun.'; end if;
  if g.paused_at is not null then
    update public.giveaways set ends_at = ends_at + make_interval(secs => secs) where id = gid;
  else
    update public.giveaways set ends_at = greatest(ends_at, now()) + make_interval(secs => secs) where id = gid;
  end if;
end $$;

create or replace function public.gw_set_min(gid uuid, n int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_mod() then raise exception 'Only moderators can do this.'; end if;
  if n is null or n < 0 or n > 10000 then raise exception 'The minimum must be between 0 and 10000.'; end if;
  update public.giveaways set min_entries = n where id = gid and drawn_at is null;
  if not found then raise exception 'This giveaway is finished or no longer exists.'; end if;
end $$;

-- "Start now": ends the timer (also when paused), but only if enough members joined
create or replace function public.start_giveaway_now(gid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g public.giveaways;
begin
  if not public.is_mod() then raise exception 'Only moderators can start a giveaway now.'; end if;
  select * into g from public.giveaways where id = gid for update;
  if not found then raise exception 'This giveaway no longer exists.'; end if;
  if g.drawn_at is not null then raise exception 'The wheel was already spun.'; end if;
  if g.entries_n < g.min_entries then
    raise exception 'Waiting for members: % of % joined. Lower the minimum or wait.', g.entries_n, g.min_entries; end if;
  update public.giveaways set ends_at = least(ends_at, now()), paused_at = null where id = gid;
end $$;

-- ---------- the functions below now understand pause and waiting ----------
create or replace function public.enter_giveaway(gid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g public.giveaways; uname text;
begin
  if auth.uid() is null then raise exception 'Log in to enter.'; end if;
  select * into g from public.giveaways where id = gid;
  if not found then raise exception 'This giveaway no longer exists.'; end if;
  if public.gw_closed(gid) then raise exception 'This giveaway has ended.'; end if;
  if to_regprocedure('public.is_banned_id(uuid)') is not null and public.is_banned_id(auth.uid()) then
    raise exception 'Your account can not enter.'; end if;
  if not public.giveaway_eligible() then
    raise exception 'Link and verify your Discord or Roblox account on your profile first.'; end if;
  select username into uname from public.profiles where id = auth.uid();
  insert into public.giveaway_entries(giveaway_id, user_id, username) values (gid, auth.uid(), uname)
    on conflict (giveaway_id, user_id) do nothing;
end $$;

create or replace function public.gw_my_invite(gid uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c text; n int;
begin
  if me is null then raise exception 'Log in first.'; end if;
  if to_regprocedure('public.is_banned_id(uuid)') is not null and public.is_banned_id(me) then
    raise exception 'Your account can not do this.'; end if;
  if public.gw_closed(gid) then
    raise exception 'This giveaway has ended.'; end if;
  if not exists(select 1 from public.giveaway_entries where giveaway_id = gid and user_id = me) then
    raise exception 'Join the giveaway first, then you can invite friends.'; end if;
  select code into c from public.gw_invites where giveaway_id = gid and inviter_id = me;
  if c is null then
    loop
      c := substr(md5(random()::text || clock_timestamp()::text || me::text), 1, 10);
      exit when not exists(select 1 from public.gw_invites where code = c);
    end loop;
    insert into public.gw_invites(code, giveaway_id, inviter_id) values (c, gid, me);
  end if;
  select count(*) into n from public.gw_referrals where giveaway_id = gid and inviter_id = me and status = 'ok';
  return jsonb_build_object('code', c, 'refs', n, 'max', 4);
end $$;

create or replace function public.gw_claim_invite(gid uuid, p_ref text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid(); inv public.gw_invites; ref public.gw_referrals; acc timestamptz;
  v_raw text := public.req_ip(); v_ip text := public.norm_ip(public.req_ip());
  n int; prx boolean; why text; iname text;
begin
  if me is null then raise exception 'Log in first.'; end if;
  select * into inv from public.gw_invites where code = p_ref and giveaway_id = gid;
  if not found then return jsonb_build_object('ok', false, 'status', 'rejected', 'msg', 'This invite link is not valid.'); end if;
  select username into iname from public.profiles where id = inv.inviter_id;
  if inv.inviter_id = me then
    return jsonb_build_object('ok', false, 'status', 'rejected', 'msg', 'You can''t use your own invite link. Alts and VPNs are detected, so don''t try to invite yourself!'); end if;
  if public.gw_closed(gid) then
    return jsonb_build_object('ok', false, 'status', 'rejected', 'msg', 'This giveaway has ended.'); end if;
  if not exists(select 1 from public.giveaway_entries where giveaway_id = gid and user_id = me) then
    return jsonb_build_object('ok', false, 'status', 'rejected', 'msg', 'Join the giveaway first.'); end if;
  if not exists(select 1 from public.giveaway_entries where giveaway_id = gid and user_id = inv.inviter_id) then
    return jsonb_build_object('ok', false, 'status', 'rejected', 'msg', iname || ' left the giveaway, so the invite does not count.'); end if;

  select * into ref from public.gw_referrals where giveaway_id = gid and invitee_id = me;
  if found and ref.status = 'ok' then
    return jsonb_build_object('ok', true, 'status', 'counted', 'msg', 'Your invite already counts for ' || iname || '.'); end if;
  if found and ref.tries >= 3 then
    return jsonb_build_object('ok', false, 'status', 'rejected', 'msg', 'This invite was checked too many times and can not be counted.'); end if;

  select count(*) into n from public.gw_referrals where giveaway_id = gid and inviter_id = inv.inviter_id and status = 'ok';
  if n >= 4 then
    return jsonb_build_object('ok', false, 'status', 'full', 'msg', iname || ' already has all 4 friends. You are still in the giveaway.'); end if;

  select created_at into acc from public.profiles where id = me;
  if acc is null or acc <= inv.created_at then
    why := 'Only brand-new accounts count, made after the invite link was created.';
  elsif v_ip is null then
    why := 'We could not read your connection, so the invite can not be checked.';
  elsif exists(select 1 from public.user_ips u where u.user_id = inv.inviter_id and public.norm_ip(u.ip) = v_ip)
     or exists(select 1 from public.signup_ips s where s.user_id = inv.inviter_id and s.ip = v_ip)
     or exists(select 1 from public.linked_account_ids(me) l where l = inv.inviter_id) then
    why := 'This looks like the same person or the same network as ' || iname || '. Alts and VPNs are detected, so don''t try to invite yourself!';
  elsif exists(select 1 from public.gw_referrals r where r.giveaway_id = gid and r.status = 'ok' and r.ip = v_ip) then
    why := 'Another invited friend already joined from this network.';
  else
    prx := public.ip_is_proxy(v_raw);
    if prx is null then
      return jsonb_build_object('ok', false, 'status', 'unknown', 'msg', 'We could not check your connection right now. Try again in a few minutes.');
    elsif prx then
      why := 'A VPN or proxy was detected. Turn it off and try again. Alts and VPNs are detected, so don''t try to invite yourself!';
    end if;
  end if;

  if why is not null then
    insert into public.gw_referrals as gr(giveaway_id, invitee_id, inviter_id, ip, status, reason)
      values (gid, me, inv.inviter_id, v_ip, 'rejected', why)
    on conflict (giveaway_id, invitee_id) do update
      set tries = gr.tries + 1, reason = excluded.reason, ip = excluded.ip, inviter_id = excluded.inviter_id;
    return jsonb_build_object('ok', false, 'status', 'rejected', 'msg', why);
  end if;

  insert into public.gw_referrals(giveaway_id, invitee_id, inviter_id, ip, status, reason)
    values (gid, me, inv.inviter_id, v_ip, 'ok', '')
  on conflict (giveaway_id, invitee_id) do update
    set status = 'ok', reason = '', ip = excluded.ip, inviter_id = excluded.inviter_id;
  perform public.gw_recount(gid, inv.inviter_id);
  return jsonb_build_object('ok', true, 'status', 'counted', 'msg', 'Done! ' || iname || ' now has a bigger slice on the wheel.');
end $$;

create or replace function public.leave_giveaway(gid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); who uuid;
begin
  if me is null then raise exception 'Log in first.'; end if;
  if not public.gw_closed(gid) then
    -- the friends I invited stop counting
    delete from public.gw_referrals where giveaway_id = gid and inviter_id = me;
    -- if I was invited, my inviter loses that friend
    select inviter_id into who from public.gw_referrals where giveaway_id = gid and invitee_id = me;
    delete from public.gw_referrals where giveaway_id = gid and invitee_id = me;
    if who is not null then perform public.gw_recount(gid, who); end if;
  end if;
  delete from public.giveaway_entries e using public.giveaways g
    where e.giveaway_id = gid and e.user_id = me and g.id = e.giveaway_id and not public.gw_closed(gid);
  delete from public.giveaway_notify where giveaway_id = gid and user_id = me
    and not exists(select 1 from public.giveaway_entries where giveaway_id = gid and user_id = me);
end $$;

create or replace function public.draw_giveaway(gid uuid) returns text
language plpgsql security definer set search_path = public as $$
declare g public.giveaways; w public.giveaway_entries; ids uuid[]; lbl text;
begin
  if not public.is_mod() then raise exception 'Only moderators can spin the wheel.'; end if;
  select * into g from public.giveaways where id = gid for update;
  if not found then raise exception 'This giveaway no longer exists.'; end if;
  if g.paused_at is not null then raise exception 'The timer is paused. Resume it first.'; end if;
  if g.ends_at > now() then raise exception 'The timer is not over yet.'; end if;
  if g.entries_n < g.min_entries then
    raise exception 'Waiting for members: % of % joined.', g.entries_n, g.min_entries; end if;
  if g.drawn_at is not null then raise exception 'The wheel was already spun.'; end if;
  -- weighted random pick: the entry with the smallest  -ln(random) / weight  wins, so its chance is weight / total weight
  select * into w from public.giveaway_entries where giveaway_id = gid
    order by (-ln(greatest(1e-12, 1 - random()))) / (1 + 0.25 * least(4, greatest(0, refs))) limit 1;
  if not found then raise exception 'Nobody entered this giveaway.'; end if;
  update public.giveaways set winner_id = w.user_id, winner_name = w.username, drawn_at = now() where id = gid;
  begin
    select array_agg(user_id) into ids from public.giveaway_notify where giveaway_id = gid;
    lbl := case g.kind
      when 'items' then (select string_agg(x, ', ') from unnest(g.items[1:3]) x) || case when cardinality(g.items) > 3 then ' +' || (cardinality(g.items) - 3) || ' more' else '' end
      when 'robux' then g.amount::text || ' Robux'
      when 'rubies' then g.amount::text || ' Rubies'
      else g.prize_text end;
    if ids is not null and to_regprocedure('public.push_send(uuid[],text,text,text,text,text)') is not null then
      perform public.push_send(ids, 'gw', 'Giveaway winner', 'The winner of the giveaway for ' || coalesce(lbl, 'the prize') || ' is ' || w.username || '!', 'forum-giveaways.html', 'gw-' || gid::text);
    end if;
  exception when others then null;
  end;
  return w.username;
end $$;

revoke all on function public.gw_pause(uuid), public.gw_resume(uuid), public.gw_add_time(uuid, int), public.gw_set_min(uuid, int),
  public.start_giveaway_now(uuid), public.enter_giveaway(uuid), public.leave_giveaway(uuid), public.draw_giveaway(uuid),
  public.gw_my_invite(uuid), public.gw_claim_invite(uuid, text) from public, anon;
grant execute on function public.gw_pause(uuid), public.gw_resume(uuid), public.gw_add_time(uuid, int), public.gw_set_min(uuid, int),
  public.start_giveaway_now(uuid), public.enter_giveaway(uuid), public.leave_giveaway(uuid), public.draw_giveaway(uuid),
  public.gw_my_invite(uuid), public.gw_claim_invite(uuid, text) to authenticated;

notify pgrst, 'reload schema';
select 'Giveaway pause, add time and minimum members are ready.' as result;
