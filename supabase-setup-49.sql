-- Run ONCE in Supabase: SQL Editor > + New query > paste ALL > Run. (After supabase-setup-48.sql.)
-- Giveaways (forum category): only admins and moderators can create one. EVERYONE can see them.
-- A giveaway gives away EMG items, a Robux amount, a Ruby amount, or "other" (free text), and has an end time.
-- Safe to run again.

create table if not exists public.giveaways(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  username text not null,
  kind text not null check (kind in ('items','robux','rubies','other')),
  items text[] not null default '{}',
  amount bigint check (amount is null or amount between 1 and 1000000000),
  prize_text text not null default '' check (char_length(prize_text) <= 120),
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint giveaway_prize_ok check (
    (kind = 'items'  and cardinality(items) between 1 and 30 and amount is null and length(array_to_string(items, '|')) <= 2000)
    or (kind in ('robux','rubies') and amount is not null and cardinality(items) = 0)
    or (kind = 'other' and char_length(btrim(prize_text)) between 1 and 120 and cardinality(items) = 0 and amount is null)
  )
);
create index if not exists giveaways_ends_idx on public.giveaways (ends_at desc);

alter table public.giveaways enable row level security;
revoke all on public.giveaways from anon, authenticated;
grant select on public.giveaways to anon, authenticated;
grant insert, delete on public.giveaways to authenticated;

drop policy if exists "giveaways read" on public.giveaways;
drop policy if exists "giveaways post" on public.giveaways;
drop policy if exists "giveaways delete" on public.giveaways;
create policy "giveaways read" on public.giveaways for select to anon, authenticated using (true);
create policy "giveaways post" on public.giveaways for insert to authenticated
  with check (
    public.is_mod()
    and user_id = auth.uid()
    and username = (select username from public.profiles where id = auth.uid())
    and ends_at > now()
  );
create policy "giveaways delete" on public.giveaways for delete to authenticated using (public.is_mod());

-- giveaways of banned accounts are hidden from the public (staff still see them), like the rest of the site
do $$
begin
  if to_regprocedure('public.is_banned_id(uuid)') is not null then
    drop policy if exists "hide banned giveaways" on public.giveaways;
    create policy "hide banned giveaways" on public.giveaways as restrictive for select
      using (not public.is_banned_id(user_id) or public.is_mod());
  end if;
end $$;

notify pgrst, 'reload schema';
select 'Giveaways are ready.' as result;
