-- Run ONCE in Supabase: SQL Editor > + New query > paste ALL > Run. (After supabase-setup-51.sql.)
-- Giveaway invites: a person who joined a giveaway gets an invite link. Every NEW account that opens the link and
-- joins the giveaway adds +25% of a normal entry to the inviter's chance on the wheel (max 4 friends = double chance).
-- All the checks run here on the server, so they can not be skipped from the website:
--   * the friend's account must be made AFTER the invite link was created (brand-new accounts only)
--   * not the same person: same IP / same network / linked account as the inviter is refused
--   * only one invited friend per network for each giveaway
--   * VPNs and proxies are refused (looked up with proxycheck.io, results are kept 7 days)
-- Safe to run again.

-- the server needs this to ask proxycheck.io about an IP address (Supabase has it, it just has to be switched on)
do $$ begin
  create extension if not exists http with schema extensions;
exception when others then
  raise notice 'Could not switch on the http extension (%). Turn it on in Database > Extensions, search "http".', sqlerrm;
end $$;

-- ---------- storage (nobody can read these tables from the website) ----------
create table if not exists public.gw_settings(key text primary key, value text not null);
create table if not exists public.ip_flags(
  ip text primary key,
  proxy boolean not null,
  checked_at timestamptz not null default now()
);
create table if not exists public.gw_invites(
  code text primary key,
  giveaway_id uuid not null references public.giveaways(id) on delete cascade,
  inviter_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (giveaway_id, inviter_id)
);
create table if not exists public.gw_referrals(
  giveaway_id uuid not null references public.giveaways(id) on delete cascade,
  invitee_id uuid not null references auth.users(id) on delete cascade,
  inviter_id uuid not null references auth.users(id) on delete cascade,
  ip text,
  status text not null check (status in ('ok','rejected')),
  reason text not null default '',
  tries smallint not null default 1,
  created_at timestamptz not null default now(),
  primary key (giveaway_id, invitee_id)
);
alter table public.gw_settings enable row level security;
alter table public.ip_flags enable row level security;
alter table public.gw_invites enable row level security;
alter table public.gw_referrals enable row level security;
revoke all on public.gw_settings, public.ip_flags, public.gw_invites, public.gw_referrals from anon, authenticated;

-- how many friends each entry has (shown on the wheel: more friends = a bigger slice)
alter table public.giveaway_entries add column if not exists refs smallint not null default 0;
do $$ begin
  alter table public.giveaway_entries add constraint giveaway_entries_refs_ok check (refs between 0 and 4);
exception when duplicate_object then null; end $$;

-- ---------- VPN / proxy check ----------
-- true = VPN or proxy, false = normal connection, null = could not check (the invite is then not counted yet)
-- Optional: a free proxycheck.io key lifts the daily limit:  insert into public.gw_settings values ('proxycheck_key','YOUR_KEY') on conflict (key) do update set value = excluded.value;
-- To switch the VPN check off:                               insert into public.gw_settings values ('vpn_check','off') on conflict (key) do update set value = excluded.value;
create or replace function public.ip_is_proxy(p_raw text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare f record; k text; r record; j jsonb; v text;
begin
  if coalesce((select value from public.gw_settings where key = 'vpn_check'), 'on') = 'off' then return false; end if;
  if p_raw is null then return null; end if;
  select * into f from public.ip_flags where ip = p_raw and checked_at > now() - interval '7 days';
  if found then return f.proxy; end if;
  select value into k from public.gw_settings where key = 'proxycheck_key';
  begin
    perform http_set_curlopt('CURLOPT_TIMEOUT', '5');
    select * into r from http_get('https://proxycheck.io/v2/' || p_raw || '?vpn=1' || case when k is not null and k <> '' then '&key=' || k else '' end);
    j := r.content::jsonb;
    if (j ->> 'status') in ('ok', 'warning') and j ? p_raw then
      v := lower(coalesce(j -> p_raw ->> 'proxy', 'no'));
      insert into public.ip_flags(ip, proxy) values (p_raw, v = 'yes')
        on conflict (ip) do update set proxy = excluded.proxy, checked_at = now();
      return v = 'yes';
    end if;
  exception when others then
    null;
  end;
  return null;
end $$;
revoke all on function public.ip_is_proxy(text) from public, anon, authenticated;

-- ---------- recount the friends of one entry ----------
create or replace function public.gw_recount(gid uuid, uid uuid) returns void
language sql security definer set search_path = public as $$
  update public.giveaway_entries set refs = least(4, (
    select count(*) from public.gw_referrals r where r.giveaway_id = gid and r.inviter_id = uid and r.status = 'ok'))
  where giveaway_id = gid and user_id = uid
$$;
revoke all on function public.gw_recount(uuid, uuid) from public, anon, authenticated;

-- ---------- my invite link (only for people who joined, while the giveaway runs) ----------
create or replace function public.gw_my_invite(gid uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c text; n int;
begin
  if me is null then raise exception 'Log in first.'; end if;
  if to_regprocedure('public.is_banned_id(uuid)') is not null and public.is_banned_id(me) then
    raise exception 'Your account can not do this.'; end if;
  if exists(select 1 from public.giveaways where id = gid and (ends_at <= now() or drawn_at is not null)) then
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

-- who invited me? (also works before logging in, so the page can say "X invited you")
create or replace function public.gw_invite_info(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('giveaway_id', i.giveaway_id, 'inviter', p.username)
  from public.gw_invites i join public.profiles p on p.id = i.inviter_id
  where i.code = p_code
$$;

-- ---------- count my invite (called after I joined through someone's link) ----------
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
  if exists(select 1 from public.giveaways where id = gid and (ends_at <= now() or drawn_at is not null)) then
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

-- ---------- leaving a giveaway also removes the invites tied to it ----------
create or replace function public.leave_giveaway(gid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); who uuid;
begin
  if me is null then raise exception 'Log in first.'; end if;
  if exists(select 1 from public.giveaways where id = gid and ends_at > now() and drawn_at is null) then
    -- the friends I invited stop counting
    delete from public.gw_referrals where giveaway_id = gid and inviter_id = me;
    -- if I was invited, my inviter loses that friend
    select inviter_id into who from public.gw_referrals where giveaway_id = gid and invitee_id = me;
    delete from public.gw_referrals where giveaway_id = gid and invitee_id = me;
    if who is not null then perform public.gw_recount(gid, who); end if;
  end if;
  delete from public.giveaway_entries e using public.giveaways g
    where e.giveaway_id = gid and e.user_id = me and g.id = e.giveaway_id and g.ends_at > now();
  delete from public.giveaway_notify where giveaway_id = gid and user_id = me
    and not exists(select 1 from public.giveaway_entries where giveaway_id = gid and user_id = me);
end $$;

-- ---------- moderators: see the invite checks of a giveaway ----------
create or replace function public.gw_referral_log(gid uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_mod() then raise exception 'Moderators only.'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('invitee', pi.username, 'inviter', pn.username, 'status', r.status, 'reason', r.reason, 'at', r.created_at) order by r.created_at desc)
    from public.gw_referrals r
    join public.profiles pi on pi.id = r.invitee_id
    join public.profiles pn on pn.id = r.inviter_id
    where r.giveaway_id = gid), '[]'::jsonb);
end $$;

-- ---------- the draw: friends make your slice bigger (+25% of a normal entry each) ----------
create or replace function public.draw_giveaway(gid uuid) returns text
language plpgsql security definer set search_path = public as $$
declare g public.giveaways; w public.giveaway_entries; ids uuid[]; lbl text;
begin
  if not public.is_mod() then raise exception 'Only moderators can spin the wheel.'; end if;
  select * into g from public.giveaways where id = gid for update;
  if not found then raise exception 'This giveaway no longer exists.'; end if;
  if g.ends_at > now() then raise exception 'The timer is not over yet.'; end if;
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

revoke all on function public.gw_my_invite(uuid), public.gw_claim_invite(uuid, text), public.leave_giveaway(uuid),
  public.gw_referral_log(uuid), public.draw_giveaway(uuid) from public, anon;
grant execute on function public.gw_my_invite(uuid), public.gw_claim_invite(uuid, text), public.leave_giveaway(uuid),
  public.gw_referral_log(uuid), public.draw_giveaway(uuid) to authenticated;
revoke all on function public.gw_invite_info(text) from public;
grant execute on function public.gw_invite_info(text) to anon, authenticated;

notify pgrst, 'reload schema';
select 'Giveaway invites are ready.' as result;
