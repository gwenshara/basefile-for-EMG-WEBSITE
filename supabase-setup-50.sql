-- Run ONCE in Supabase: SQL Editor > + New query > paste ALL > Run. (After supabase-setup-49.sql.)
-- Giveaway wheel: people enter a giveaway (they need a verified Discord OR a linked Roblox account),
-- and after the timer ends a moderator spins the wheel. The winner is picked here on the server, at random.
-- Safe to run again.

alter table public.giveaways add column if not exists winner_id uuid;
alter table public.giveaways add column if not exists winner_name text;
alter table public.giveaways add column if not exists drawn_at timestamptz;

create table if not exists public.giveaway_entries(
  giveaway_id uuid not null references public.giveaways(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  username text not null,
  created_at timestamptz not null default now(),
  primary key (giveaway_id, user_id)
);
alter table public.giveaway_entries enable row level security;
revoke all on public.giveaway_entries from anon, authenticated;
grant select on public.giveaway_entries to anon, authenticated;
drop policy if exists "giveaway entries read" on public.giveaway_entries;
create policy "giveaway entries read" on public.giveaway_entries for select to anon, authenticated using (true);

-- may this account enter? (verified Discord, or a Roblox account linked with the code check)
create or replace function public.giveaway_eligible() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles
    where id = auth.uid() and (discord_verified = true or coalesce(roblox_id, 0) > 0))
$$;
revoke all on function public.giveaway_eligible() from public, anon;
grant execute on function public.giveaway_eligible() to authenticated;

create or replace function public.enter_giveaway(gid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g public.giveaways; uname text;
begin
  if auth.uid() is null then raise exception 'Log in to enter.'; end if;
  select * into g from public.giveaways where id = gid;
  if not found then raise exception 'This giveaway no longer exists.'; end if;
  if g.ends_at <= now() or g.drawn_at is not null then raise exception 'This giveaway has ended.'; end if;
  if to_regprocedure('public.is_banned_id(uuid)') is not null and public.is_banned_id(auth.uid()) then
    raise exception 'Your account can not enter.'; end if;
  if not public.giveaway_eligible() then
    raise exception 'Link and verify your Discord or Roblox account on your profile first.'; end if;
  select username into uname from public.profiles where id = auth.uid();
  insert into public.giveaway_entries(giveaway_id, user_id, username) values (gid, auth.uid(), uname)
    on conflict (giveaway_id, user_id) do nothing;
end $$;

create or replace function public.leave_giveaway(gid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Log in first.'; end if;
  delete from public.giveaway_entries e using public.giveaways g
    where e.giveaway_id = gid and e.user_id = auth.uid() and g.id = e.giveaway_id and g.ends_at > now();
end $$;

-- moderators / admins only: after the timer, pick the winner at random (only once per giveaway)
create or replace function public.draw_giveaway(gid uuid) returns text
language plpgsql security definer set search_path = public as $$
declare g public.giveaways; w public.giveaway_entries;
begin
  if not public.is_mod() then raise exception 'Only moderators can spin the wheel.'; end if;
  select * into g from public.giveaways where id = gid for update;
  if not found then raise exception 'This giveaway no longer exists.'; end if;
  if g.ends_at > now() then raise exception 'The timer is not over yet.'; end if;
  if g.drawn_at is not null then raise exception 'The wheel was already spun.'; end if;
  select * into w from public.giveaway_entries where giveaway_id = gid order by random() limit 1;
  if not found then raise exception 'Nobody entered this giveaway.'; end if;
  update public.giveaways set winner_id = w.user_id, winner_name = w.username, drawn_at = now() where id = gid;
  return w.username;
end $$;

revoke all on function public.enter_giveaway(uuid), public.leave_giveaway(uuid), public.draw_giveaway(uuid) from public, anon;
grant execute on function public.enter_giveaway(uuid), public.leave_giveaway(uuid), public.draw_giveaway(uuid) to authenticated;

notify pgrst, 'reload schema';
select 'Giveaway wheel is ready.' as result;
