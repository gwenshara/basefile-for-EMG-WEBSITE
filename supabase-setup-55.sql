-- Run ONCE in Supabase: SQL Editor > + New query > paste ALL > Run. (After supabase-setup-53.sql.)
-- Giveaway chat: a live chat next to the wheel. The rules are enforced here on the server, so they can't be skipped:
--   * at least 1 second between two messages of the same person
--   * at most 5 messages in 8 seconds, then a mute (30 s, doubling up to 8 min if it keeps happening)
--   * the same message can't be sent twice within 30 seconds
--   * no links, no CAPS shouting, no long runs of the same character (moderators and admins are exempt)
--   * max 200 characters, banned accounts can't write
-- Moderators and admins can delete a message. Only the last 300 messages of each giveaway are kept. Safe to run again.

create table if not exists public.giveaway_chat(
  id bigint generated always as identity primary key,
  giveaway_id uuid not null references public.giveaways(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  username text not null,
  text text not null check (char_length(text) between 1 and 200),
  created_at timestamptz not null default now()
);
create index if not exists giveaway_chat_gid_idx on public.giveaway_chat (giveaway_id, id desc);
create index if not exists giveaway_chat_user_idx on public.giveaway_chat (user_id, created_at desc);

create table if not exists public.giveaway_chat_mutes(
  user_id uuid primary key references auth.users(id) on delete cascade,
  until_at timestamptz not null default now(),
  strikes int not null default 0,
  last_strike timestamptz not null default now()
);

-- nobody touches these tables directly: everything goes through the functions below
alter table public.giveaway_chat enable row level security;
alter table public.giveaway_chat_mutes enable row level security;
revoke all on public.giveaway_chat from anon, authenticated;
revoke all on public.giveaway_chat_mutes from anon, authenticated;

-- read: newest 60 when after_id = 0, otherwise everything newer than after_id. Admin names come back flagged (shown in red).
create or replace function public.gw_chat_list(gid uuid, after_id bigint default 0, lim int default 100)
returns table(id bigint, user_id uuid, username text, is_admin boolean, text text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Log in to read the chat.'; end if;
  lim := greatest(1, least(coalesce(lim, 100), 100));
  if coalesce(after_id, 0) <= 0 then
    return query select t.id, t.user_id, t.username, t.is_admin, t.text, t.created_at from (
      select c.id, c.user_id, c.username, coalesce(p.role = 'admin', false) as is_admin, c.text, c.created_at
      from public.giveaway_chat c left join public.profiles p on p.id = c.user_id
      where c.giveaway_id = gid order by c.id desc limit least(lim, 60)) t order by t.id;
  else
    return query select c.id, c.user_id, c.username, coalesce(p.role = 'admin', false), c.text, c.created_at
      from public.giveaway_chat c left join public.profiles p on p.id = c.user_id
      where c.giveaway_id = gid and c.id > after_id order by c.id limit lim;
  end if;
end $$;

create or replace function public.gw_chat_send(gid uuid, msg text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid(); uname text; staff boolean; m text; last_t timestamptz; burst int;
  mu public.giveaway_chat_mutes; letters int; upper_n int; secs int; sk int; rid bigint;
begin
  if me is null then raise exception 'Log in to chat.'; end if;
  if public.is_banned() then raise exception 'You are banned, so you can''t chat.'; end if;
  if not exists(select 1 from public.giveaways where id = gid) then raise exception 'This giveaway no longer exists.'; end if;
  select username into uname from public.profiles where id = me;
  if uname is null then raise exception 'Account profile not found.'; end if;
  staff := coalesce(public.is_mod(), false);

  -- clean the text: no control characters, one space between words
  m := btrim(regexp_replace(regexp_replace(coalesce(msg, ''), '[\x01-\x1f\x7f]', ' ', 'g'), '\s+', ' ', 'g'));
  if char_length(m) < 1 then raise exception 'Write a message first.'; end if;
  if char_length(m) > 200 then raise exception 'Messages are 200 characters at most.'; end if;

  -- muted?
  select * into mu from public.giveaway_chat_mutes where user_id = me;
  if found and mu.until_at > now() then
    raise exception 'Don''t spam! Each message is precious. You can write again in % seconds.', ceil(extract(epoch from (mu.until_at - now())))::int;
  end if;

  -- 1 second between two messages
  select max(created_at), count(*) filter (where created_at > now() - interval '8 seconds')
    into last_t, burst from public.giveaway_chat where user_id = me and created_at > now() - interval '1 minute';
  if last_t is not null and now() - last_t < interval '900 milliseconds' then
    raise exception 'Slow down: wait 1 second between messages.';
  end if;

  -- flood: 5 messages in 8 seconds earns a mute that grows each time (strikes are forgotten after an hour)
  if not staff and coalesce(burst, 0) >= 5 then
    sk := case when mu.user_id is not null and mu.last_strike > now() - interval '1 hour' then mu.strikes + 1 else 1 end;
    secs := least(480, 30 * (2 ^ least(sk - 1, 4))::int);
    insert into public.giveaway_chat_mutes(user_id, until_at, strikes, last_strike)
      values (me, now() + make_interval(secs => secs), sk, now())
      on conflict (user_id) do update set until_at = excluded.until_at, strikes = excluded.strikes, last_strike = excluded.last_strike;
    -- returned (not raised) so the mute is saved: a raised error would undo it
    return jsonb_build_object('error', format('Don''t spam! Each message is precious. You are muted for %s seconds.', secs));
  end if;

  if not staff then
    if m ~* '(https?://|www\.|discord\.gg|discord\.com/invite|[a-z0-9-]+\.(com|net|org|io|gg|xyz|ru|me|co|ly|tk|cc)(/|\b))' then
      raise exception 'Links aren''t allowed in the chat.';
    end if;
    if m ~ '(.)\1{7,}' then raise exception 'Too many repeated characters.'; end if;
    letters := char_length(regexp_replace(m, '[^A-Za-z]', '', 'g'));
    upper_n := char_length(regexp_replace(m, '[^A-Z]', '', 'g'));
    if letters >= 10 and upper_n::numeric / letters > 0.7 then raise exception 'Please don''t shout (no all-caps).'; end if;
  end if;

  -- same message again within 30 seconds
  if exists(select 1 from public.giveaway_chat where user_id = me and giveaway_id = gid
            and created_at > now() - interval '30 seconds' and lower(text) = lower(m)) then
    raise exception 'Don''t repeat the same message.';
  end if;

  insert into public.giveaway_chat(giveaway_id, user_id, username, text) values (gid, me, uname, m) returning id into rid;

  -- keep it small: only the newest 300 messages of a giveaway stay (checked now and then)
  if random() < 0.05 then
    delete from public.giveaway_chat where giveaway_id = gid
      and id < coalesce((select c.id from public.giveaway_chat c where c.giveaway_id = gid order by c.id desc offset 300 limit 1), 0);
  end if;
  return jsonb_build_object('id', rid);
end $$;

create or replace function public.gw_chat_delete(mid bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(public.is_mod(), false) then raise exception 'Only moderators can delete messages.'; end if;
  delete from public.giveaway_chat where id = mid;
end $$;

revoke all on function public.gw_chat_list(uuid, bigint, int) from public, anon;
revoke all on function public.gw_chat_send(uuid, text) from public, anon;
revoke all on function public.gw_chat_delete(bigint) from public, anon;
grant execute on function public.gw_chat_list(uuid, bigint, int) to authenticated;
grant execute on function public.gw_chat_send(uuid, text) to authenticated;
grant execute on function public.gw_chat_delete(bigint) to authenticated;

notify pgrst, 'reload schema';
select 'Giveaway chat is ready.' as result;
