-- ============================================================
-- INFRA MEDIK POS — Migration 023: Admin-issued password resets
-- Run after 022
--
-- An admin triggers a reset from the Users page. The Edge Function
-- generates a 32-byte token, stores only its SHA-256 hash here, and
-- emails the raw token as a link. The link is valid for 6 hours.
--
-- The TTL lives in the database (password_reset_ttl) rather than in
-- the Edge runtime so expiry cannot drift with the function host's
-- clock, and so it is auditable in one place.
-- ============================================================

create table password_reset_tokens (
  id         uuid primary key default uuid_generate_v4(),
  user_id    uuid not null references profiles(id) on delete cascade,
  -- SHA-256 hex of the raw token. The raw token exists only in the
  -- recipient's email — a dump of this table cannot be replayed.
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at    timestamptz,
  revoked_at timestamptz,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- At most one link should be live per user; this index backs that lookup.
create index idx_prt_user_live
  on password_reset_tokens(user_id)
  where used_at is null and revoked_at is null;

create index idx_prt_expires on password_reset_tokens(expires_at);

alter table password_reset_tokens enable row level security;

-- Deliberately no policies: anon and authenticated clients can never read
-- or write this table. Only the service role (Edge Functions) and the
-- security-definer functions below touch it.

-- ─── TTL ─────────────────────────────────────────────────────
create or replace function password_reset_ttl()
returns interval
language sql
immutable
as $$ select interval '6 hours' $$;

-- ─── Issue (admin-gated, called from request-password-reset) ──
create or replace function admin_issue_password_reset(
  p_user_id    uuid,
  p_email      text,
  p_token_hash text
)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile profiles%rowtype;
  v_expires timestamptz;
begin
  if not is_admin() then
    raise exception 'Forbidden: admin access required';
  end if;

  select * into v_profile
  from profiles
  where id = p_user_id
    and deleted_at is null;

  if not found then
    raise exception 'User not found or already removed';
  end if;

  -- Same guard as admin_soft_delete_user: the caller must name the
  -- account, so a stale UI row cannot reset the wrong person.
  if lower(trim(v_profile.email)) <> lower(trim(p_email)) then
    raise exception 'Email does not match this account';
  end if;

  if not v_profile.is_active then
    raise exception 'Reactivate this account before resetting its password';
  end if;

  -- Issuing a new link invalidates any link still outstanding.
  update password_reset_tokens
  set revoked_at = now()
  where user_id = p_user_id
    and used_at is null
    and revoked_at is null;

  v_expires := now() + password_reset_ttl();

  insert into password_reset_tokens (user_id, token_hash, expires_at, created_by)
  values (p_user_id, p_token_hash, v_expires, auth.uid());

  return v_expires;
end;
$$;

-- ─── Revoke (admin-gated; rollback when the email fails to send) ──
create or replace function admin_revoke_password_reset(p_token_hash text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not is_admin() then
    raise exception 'Forbidden: admin access required';
  end if;

  update password_reset_tokens
  set revoked_at = now()
  where token_hash = p_token_hash
    and used_at is null
    and revoked_at is null;
end;
$$;

-- ─── Consume (service role only, called from reset-password) ──
-- Atomically burns the token and returns its owner. Burning before the
-- password is written closes the replay window; reset-password restores
-- the token if the auth update then fails.
create or replace function consume_password_reset_token(p_token_hash text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token password_reset_tokens%rowtype;
begin
  select * into v_token
  from password_reset_tokens
  where token_hash = p_token_hash
  for update;

  -- Error codes are matched by the Edge Function; keep them stable.
  if not found or v_token.revoked_at is not null then
    raise exception 'INVALID_TOKEN';
  end if;

  if v_token.used_at is not null then
    raise exception 'USED_TOKEN';
  end if;

  if v_token.expires_at <= now() then
    raise exception 'EXPIRED_TOKEN';
  end if;

  update password_reset_tokens
  set used_at = now()
  where id = v_token.id;

  return v_token.user_id;
end;
$$;

-- ─── Restore (service role only; undo a burn the auth update rejected) ──
create or replace function restore_password_reset_token(p_token_hash text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update password_reset_tokens
  set used_at = null
  where token_hash = p_token_hash
    and revoked_at is null
    and expires_at > now();
end;
$$;

-- ─── Finalize (service role only; run after the password is written) ──
-- Clears the forced-change flag (the user just chose their own password)
-- and kills every existing session so any attacker session dies with the
-- old credentials.
create or replace function finalize_password_reset(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update profiles
  set must_change_password = false,
      updated_at           = now()
  where id = p_user_id;

  -- Touching auth internals is intentional: GoTrue exposes no admin API
  -- to revoke a user's sessions by id. Deleting the session rows makes
  -- their refresh tokens unusable. Failures here must not fail the reset
  -- itself — the password is already changed by this point.
  --
  -- Whether the migration owner may write to the auth schema depends on
  -- the project, so this degrades to a warning instead of an error. After
  -- deploying, confirm revocation actually works: reset a test user who
  -- is signed in elsewhere and check that their session dies. If these
  -- warnings appear in the logs, grant the owner DELETE on auth.sessions
  -- and UPDATE on auth.refresh_tokens.
  begin
    delete from auth.sessions where user_id = p_user_id;
  exception when others then
    raise warning 'finalize_password_reset: auth.sessions cleanup failed for %: %',
      p_user_id, sqlerrm;
  end;

  begin
    update auth.refresh_tokens
    set revoked = true
    where user_id = p_user_id::text
      and revoked = false;
  exception when others then
    raise warning 'finalize_password_reset: auth.refresh_tokens cleanup failed for %: %',
      p_user_id, sqlerrm;
  end;
end;
$$;

-- ─── Housekeeping ────────────────────────────────────────────
-- Spent and expired rows have no further use. Call from a scheduled job
-- if/when pg_cron is enabled; harmless to leave uncalled.
create or replace function purge_expired_password_reset_tokens()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  delete from password_reset_tokens
  where expires_at < now() - interval '30 days';
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ─── Grants ──────────────────────────────────────────────────
-- Postgres grants EXECUTE on a new function to PUBLIC. Revoking from
-- anon/authenticated alone would be a no-op while that PUBLIC grant
-- stands, so every function here is revoked from PUBLIC first and then
-- granted back only to the roles that must call it.

-- Admin-gated: called with the admin's own JWT, and they enforce
-- is_admin() themselves.
revoke all on function admin_issue_password_reset(uuid, text, text) from public;
grant execute on function admin_issue_password_reset(uuid, text, text)
  to authenticated, service_role;

revoke all on function admin_revoke_password_reset(text) from public;
grant execute on function admin_revoke_password_reset(text)
  to authenticated, service_role;

-- Service role only: these have no caller check, because the token is the
-- credential. They must be unreachable with an anon or user JWT —
-- finalize_password_reset in particular takes a bare user_id.
revoke all on function consume_password_reset_token(text) from public;
grant execute on function consume_password_reset_token(text) to service_role;

revoke all on function restore_password_reset_token(text) from public;
grant execute on function restore_password_reset_token(text) to service_role;

revoke all on function finalize_password_reset(uuid) from public;
grant execute on function finalize_password_reset(uuid) to service_role;

revoke all on function purge_expired_password_reset_tokens() from public;
grant execute on function purge_expired_password_reset_tokens() to service_role;

-- Only ever called from inside the security-definer functions above,
-- which execute as the owner — no caller needs it directly.
revoke all on function password_reset_ttl() from public;
