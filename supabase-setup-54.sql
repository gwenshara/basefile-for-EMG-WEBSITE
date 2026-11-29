-- Run ONCE in Supabase: SQL Editor > + New query > paste ALL > Run. Safe to run again.
-- Needs supabase-setup-18.sql (push notifications) and supabase-setup-49.sql (giveaways).
-- Adds a "Giveaways" notification (people can switch it off in Settings > Notifications):
-- when a moderator creates a giveaway, everyone with notifications on gets the prize.

alter table public.push_subs alter column prefs
  set default '{"dm":true,"group":true,"mm":true,"vote":true,"upd":true,"newitem":true,"gw":true}'::jsonb;

create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_prefs jsonb default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); np jsonb; r jsonb;
begin
  if me is null then raise exception 'Log in first.'; end if;
  if p_endpoint is null or char_length(p_endpoint) > 1000 or p_endpoint !~ '^https://' then raise exception 'Bad push address.'; end if;
  if p_prefs is not null then
    np := jsonb_build_object(
      'dm',      coalesce(p_prefs->>'dm', 'true')      <> 'false',
      'group',   coalesce(p_prefs->>'group', 'true')   <> 'false',
      'mm',      coalesce(p_prefs->>'mm', 'true')      <> 'false',
      'vote',    coalesce(p_prefs->>'vote', 'true')    <> 'false',
      'upd',     coalesce(p_prefs->>'upd', 'true')     <> 'false',
      'newitem', coalesce(p_prefs->>'newitem', 'true') <> 'false',
      'gw',      coalesce(p_prefs->>'gw', 'true')      <> 'false');
  end if;
  insert into public.push_subs(user_id, endpoint, p256dh, auth, prefs)
  values (me, p_endpoint, p_p256dh, p_auth, coalesce(np, '{"dm":true,"group":true,"mm":true,"vote":true,"upd":true,"newitem":true,"gw":true}'::jsonb))
  on conflict (endpoint) do update set
    p256dh = excluded.p256dh,
    auth = excluded.auth,
    prefs = case when np is not null then np
                 when public.push_subs.user_id = me then public.push_subs.prefs
                 else excluded.prefs end,
    user_id = me
  returning prefs into r;
  return r;
end $$;
revoke all on function public.push_subscribe(text, text, text, jsonb) from public, anon;
grant execute on function public.push_subscribe(text, text, text, jsonb) to authenticated;

create or replace function public.push_set_prefs(p_endpoint text, p_prefs jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare np jsonb; r jsonb;
begin
  np := jsonb_build_object(
    'dm',      coalesce(p_prefs->>'dm', 'true')      <> 'false',
    'group',   coalesce(p_prefs->>'group', 'true')   <> 'false',
    'mm',      coalesce(p_prefs->>'mm', 'true')      <> 'false',
    'vote',    coalesce(p_prefs->>'vote', 'true')    <> 'false',
    'upd',     coalesce(p_prefs->>'upd', 'true')     <> 'false',
    'newitem', coalesce(p_prefs->>'newitem', 'true') <> 'false',
      'gw',      coalesce(p_prefs->>'gw', 'true')      <> 'false');
  update public.push_subs set prefs = np where endpoint = p_endpoint and user_id = auth.uid() returning prefs into r;
  return r;
end $$;
revoke all on function public.push_set_prefs(text, jsonb) from public, anon;
grant execute on function public.push_set_prefs(text, jsonb) to authenticated;


create or replace function public.push_who() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb; total int;
begin
  if not public.is_mod() then raise exception 'Only admins and moderators can do this.'; end if;
  select count(*) into total from public.profiles p
    where not public.is_banned_id(p.id) or public.is_admin();
  select coalesce(jsonb_agg(x order by lower(x->>'u')), '[]'::jsonb) into r from (
    select jsonb_build_object(
      'u', p.username,
      'devices', count(*),
      'since', min(ps.created_at),
      'status', p.status,
      'prefs', jsonb_build_object(
        'dm',      bool_or(coalesce(ps.prefs->>'dm', 'true')      <> 'false'),
        'group',   bool_or(coalesce(ps.prefs->>'group', 'true')   <> 'false'),
        'mm',      bool_or(coalesce(ps.prefs->>'mm', 'true')      <> 'false'),
        'vote',    bool_or(coalesce(ps.prefs->>'vote', 'true')    <> 'false'),
        'upd',     bool_or(coalesce(ps.prefs->>'upd', 'true')     <> 'false'),
        'newitem', bool_or(coalesce(ps.prefs->>'newitem', 'true') <> 'false'),
        'gw',      bool_or(coalesce(ps.prefs->>'gw', 'true')      <> 'false'))) as x
    from public.push_subs ps
    join public.profiles p on p.id = ps.user_id
    where not public.is_banned_id(p.id) or public.is_admin()
    group by p.id, p.username, p.status
  ) t;
  return jsonb_build_object('total', total, 'users', r);
end $$;
revoke all on function public.push_who() from public, anon;
grant execute on function public.push_who() to authenticated;

create or replace function public.tg_push_giveaway() returns trigger
language plpgsql security definer set search_path = public as $$
declare ids uuid[]; msg text;
begin
  msg := case new.kind
    when 'items'  then array_to_string(new.items, ', ')
    when 'robux'  then to_char(new.amount, 'FM999,999,999,999') || ' Robux'
    when 'rubies' then to_char(new.amount, 'FM999,999,999,999') || ' Rubies'
    else new.prize_text end;
  select array_agg(distinct ps.user_id) into ids
    from public.push_subs ps
    where ps.user_id is distinct from new.user_id;
  if ids is null then return new; end if;
  perform public.push_send(ids, 'gw', 'Giveaway', msg, 'forum-giveaways.html', 'gw-' || new.id::text);
  return new;
exception when others then
  return new;
end $$;
drop trigger if exists push_giveaway on public.giveaways;
create trigger push_giveaway after insert on public.giveaways for each row execute function public.tg_push_giveaway();

notify pgrst, 'reload schema';
