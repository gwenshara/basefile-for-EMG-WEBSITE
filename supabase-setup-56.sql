-- Run ONCE in Supabase: SQL Editor > + New query > paste ALL > Run.
-- Password reset links:
--   * an admin or moderator opens a member's profile > Moderation > "Password link" and creates a one-time link
--   * they send the link to the member; it opens reset-password.html where the member picks a new password
--   * a link works once, expires after 24 hours, and creating a new link cancels the old one
--   * only the hash of the link is stored, so nobody (not even staff) can read an old link again
--   * after the change the member is logged out everywhere
--   * moderators can't make links for admins or other moderators (admins can)
-- Also adds gw_admin_set_password for the admin "Reset password" window in the name menu. Safe to run again.

create table if not exists public.password_resets(
  token_hash text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_by text not null default '',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours',
  used_at timestamptz
);
create index if not exists password_resets_user_idx on public.password_resets(user_id);
alter table public.password_resets enable row level security;
revoke all on public.password_resets from anon, authenticated;

-- internal: set a new password and log the account out everywhere
create or replace function public._gw_set_pw(uid uuid, pw text) returns void
language plpgsql security definer set search_path = public, extensions, auth as $$
begin
  update auth.users set encrypted_password = extensions.crypt(pw, extensions.gen_salt('bf')), updated_at = now() where id = uid;
  begin delete from auth.refresh_tokens where user_id::text = uid::text; exception when others then null; end;
  begin delete from auth.sessions where user_id = uid; exception when others then null; end;
end $$;
revoke all on function public._gw_set_pw(uuid, text) from public, anon, authenticated;

-- staff: create a link for one member
create or replace function public.create_reset_link(target text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t public.profiles%rowtype; tok text; me text;
begin
  if not public.is_mod() then raise exception 'Only admins and moderators can do this.'; end if;
  select * into t from public.profiles where lower(username) = lower(target);
  if not found then raise exception 'Member not found.'; end if;
  if (t.role = 'admin' or 'moderator' = any(coalesce(t.roles, '{}'))) and t.id <> auth.uid() and not public.is_admin() then
    raise exception 'Only an admin can make a link for an admin or a moderator.'; end if;
  tok := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  delete from public.password_resets where user_id = t.id and used_at is null;
  delete from public.password_resets where created_at < now() - interval '7 days';
  select username into me from public.profiles where id = auth.uid();
  insert into public.password_resets(token_hash, user_id, created_by)
    values (encode(sha256(convert_to(tok, 'utf8')), 'hex'), t.id, coalesce(me, ''));
  return jsonb_build_object('token', tok, 'username', t.username, 'expires_at', now() + interval '24 hours');
end $$;

-- the reset page asks: is this link still good, and for whom? (works when logged out)
create or replace function public.check_reset_link(tok text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v text;
begin
  select p.username into v from public.password_resets r join public.profiles p on p.id = r.user_id
   where r.token_hash = encode(sha256(convert_to(coalesce(tok, ''), 'utf8')), 'hex') and r.used_at is null and r.expires_at > now();
  if v is null then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true, 'username', v);
end $$;

-- the reset page sets the new password (works when logged out; the link is the proof)
create or replace function public.use_reset_link(tok text, newpw text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r public.password_resets%rowtype; v text;
begin
  if newpw is null or char_length(newpw) < 6 then return jsonb_build_object('error', 'Password must be at least 6 characters.'); end if;
  if octet_length(newpw) > 72 then return jsonb_build_object('error', 'Password is too long.'); end if;
  select * into r from public.password_resets
   where token_hash = encode(sha256(convert_to(coalesce(tok, ''), 'utf8')), 'hex') and used_at is null and expires_at > now() for update;
  if not found then return jsonb_build_object('error', 'This link is not valid anymore. Ask a moderator for a new one.'); end if;
  perform public._gw_set_pw(r.user_id, newpw);
  update public.password_resets set used_at = now() where token_hash = r.token_hash;
  select username into v from public.profiles where id = r.user_id;
  return jsonb_build_object('ok', true, 'username', v);
end $$;

-- admin only: set a password directly (the "Reset password" window in the admin's name menu)
create or replace function public.gw_admin_set_password(uname text, newpw text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t public.profiles%rowtype;
begin
  if not public.is_admin() then raise exception 'Only admins can do this.'; end if;
  if newpw is null or char_length(newpw) < 6 then return jsonb_build_object('error', 'Password must be at least 6 characters.'); end if;
  select * into t from public.profiles where lower(username) = lower(trim(uname));
  if not found then return jsonb_build_object('error', 'Member not found.'); end if;
  perform public._gw_set_pw(t.id, newpw);
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.create_reset_link(text) from public, anon;
revoke all on function public.check_reset_link(text) from public;
revoke all on function public.use_reset_link(text, text) from public;
revoke all on function public.gw_admin_set_password(text, text) from public, anon;
grant execute on function public.create_reset_link(text) to authenticated;
grant execute on function public.check_reset_link(text) to anon, authenticated;
grant execute on function public.use_reset_link(text, text) to anon, authenticated;
grant execute on function public.gw_admin_set_password(text, text) to authenticated;

select 'Password reset links are ready.' as result;
