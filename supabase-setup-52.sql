-- Run ONCE in Supabase: SQL Editor > + New query > paste ALL > Run. Safe to run again.
-- Needs supabase-setup-45.sql. Saves traffic: "See who voted" no longer sends every voter's picture each time
-- it is opened. The page now keeps the pictures on the visitor's device for 12 hours and downloads only the
-- missing ones. Visitors who are logged out still get the pictures inside the list, so nothing changes for them.
create or replace function public.poll_voters(p_poll uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('i', p.id, 'u', p.username, 'v', pv.vote, 't', pv.created_at,
           'a', case when auth.uid() is null and p.avatar is not null and char_length(p.avatar) <= 100000 then p.avatar end)
           order by pv.created_at), '[]'::jsonb)
  from public.poll_votes pv
  join public.profiles p on p.id = pv.user_id
  where pv.poll_id = p_poll
    and (not public.is_banned_id(pv.user_id) or public.is_admin())
$$;
revoke all on function public.poll_voters(uuid) from public;
grant execute on function public.poll_voters(uuid) to anon, authenticated;
notify pgrst, 'reload schema';
