-- Run ONCE in Supabase: SQL Editor > + New query > paste ALL > Run. (After supabase-setup-50.sql.)
-- Giveaways: (1) "Notify me" for people who joined: they get a push notification when the winner is picked.
--            (2) moderators can start a giveaway right away (end the timer now).
-- Safe to run again.

create table if not exists public.giveaway_notify(
  giveaway_id uuid not null references public.giveaways(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (giveaway_id, user_id)
);
alter table public.giveaway_notify enable row level security;
revoke all on public.giveaway_notify from anon, authenticated;
grant select on public.giveaway_notify to authenticated;
drop policy if exists "giveaway notify own" on public.giveaway_notify;
create policy "giveaway notify own" on public.giveaway_notify for select to authenticated using (user_id = auth.uid());

-- turn "notify me" on or off (only if you are in the giveaway)
create or replace function public.giveaway_set_notify(gid uuid, want boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Log in first.'; end if;
  if want then
    if not exists(select 1 from public.giveaway_entries where giveaway_id = gid and user_id = auth.uid()) then
      raise exception 'Enter the giveaway first.'; end if;
    insert into public.giveaway_notify(giveaway_id, user_id) values (gid, auth.uid()) on conflict do nothing;
  else
    delete from public.giveaway_notify where giveaway_id = gid and user_id = auth.uid();
  end if;
end $$;
revoke all on function public.giveaway_set_notify(uuid, boolean) from public, anon;
grant execute on function public.giveaway_set_notify(uuid, boolean) to authenticated;

-- leaving a giveaway also removes the notification
create or replace function public.leave_giveaway(gid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Log in first.'; end if;
  delete from public.giveaway_entries e using public.giveaways g
    where e.giveaway_id = gid and e.user_id = auth.uid() and g.id = e.giveaway_id and g.ends_at > now();
  delete from public.giveaway_notify where giveaway_id = gid and user_id = auth.uid()
    and not exists(select 1 from public.giveaway_entries where giveaway_id = gid and user_id = auth.uid());
end $$;

-- moderators / admins: end the timer right now, so the wheel can be spun at once
create or replace function public.start_giveaway_now(gid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_mod() then raise exception 'Only moderators can start a giveaway now.'; end if;
  update public.giveaways set ends_at = now() where id = gid and ends_at > now() and drawn_at is null;
end $$;
revoke all on function public.start_giveaway_now(uuid) from public, anon;
grant execute on function public.start_giveaway_now(uuid) to authenticated;

-- the draw now also sends the "notify me" push notifications
create or replace function public.draw_giveaway(gid uuid) returns text
language plpgsql security definer set search_path = public as $$
declare g public.giveaways; w public.giveaway_entries; ids uuid[]; lbl text;
begin
  if not public.is_mod() then raise exception 'Only moderators can spin the wheel.'; end if;
  select * into g from public.giveaways where id = gid for update;
  if not found then raise exception 'This giveaway no longer exists.'; end if;
  if g.ends_at > now() then raise exception 'The timer is not over yet.'; end if;
  if g.drawn_at is not null then raise exception 'The wheel was already spun.'; end if;
  select * into w from public.giveaway_entries where giveaway_id = gid order by random() limit 1;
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

notify pgrst, 'reload schema';
select 'Giveaway notify and start-now are ready.' as result;
