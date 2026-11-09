-- ============================================================
-- Pastors and administrators add members.
--
-- Until now a profile could only exist for someone who signed up:
-- profiles.id WAS the auth.users id. Many church members will never
-- log in, so from now on there are two kinds of profile:
--
--   has_account = true    someone with a login. id = their auth.users id
--                         (so `id = auth.uid()` in every policy still works).
--   has_account = false   a RECORD ONLY, typed in by a pastor. id is random.
--
-- When a record-only member gets an account later (a pastor invites them,
-- or they sign up themselves with the same email and confirm it), the
-- record is MERGED into the account's profile: details, teams and
-- positions on services move over, and the record disappears.
-- ============================================================

-- 1. Profiles no longer require a login account
alter table public.profiles drop constraint profiles_id_fkey;
alter table public.profiles alter column id set default gen_random_uuid();

alter table public.profiles
  add column has_account boolean not null default false;

-- Everyone who exists today signed up themselves
update public.profiles p
set has_account = true
where exists (select 1 from auth.users u where u.id = p.id);

-- Two records with the same email would make "which one is this account?"
-- impossible to answer. (Accounts are already unique: auth.users takes care.)
create unique index profiles_record_email_key
  on public.profiles (lower(email))
  where not has_account;


-- 2. Pastors and administrators (can_manage_members) add and remove RECORDS.
--    Never accounts, never another role: the policy itself refuses
--    has_account = true or a role other than member.
create policy "Member managers add member records"
  on public.profiles for insert to authenticated
  with check ((select public.can_manage_members()) and not has_account and role = 'member');

create policy "Member managers delete member records"
  on public.profiles for delete to authenticated
  using ((select public.can_manage_members()) and not has_account);

-- A record's email is typed by the pastor, so it must be editable…
grant update (email) on public.profiles to authenticated;

-- …but an ACCOUNT's email is a copy of the login email and only the sync
-- trigger may change it. That trigger runs as the function owner, not as
-- the API role, which is how the two are told apart.
create function public.profiles_guard_email()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.has_account
     and new.email is distinct from old.email
     and current_user in ('authenticated', 'anon') then
    new.email := old.email;
  end if;
  return new;
end;
$$;

create trigger profiles_guard_email
  before update on public.profiles
  for each row execute function public.profiles_guard_email();

revoke execute on function public.profiles_guard_email() from public, anon, authenticated;


-- 3. Moving a record's positions to the account changes
--    service_assignments.profile_id. Two triggers would object: the column
--    guard ("you may only change status") and the approval reset (an approved
--    program would fall back to draft just because someone got an account).
--    The merge announces itself with a transaction-local setting, and both
--    triggers step aside for it. The API can't set this: only SQL can.
create or replace function public.service_assignments_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  is_manager boolean;
begin
  if current_setting('app.merging_member', true) = 'on' then
    return new;
  end if;

  -- A pastor, or the leader of this assignment's team (who may not move it to another team)
  is_manager := public.is_pastor()
    or (
      old.team_id is not null
      and new.team_id is not distinct from old.team_id
      and public.is_team_leader(old.team_id)
    );

  -- Everyone else may change the status and nothing else
  if not is_manager
     and (to_jsonb(new) - 'status') is distinct from (to_jsonb(old) - 'status') then
    raise exception 'You can only accept or decline your own assignment';
  end if;

  -- Only the assigned person (or a pastor) answers
  if new.status is distinct from old.status
     and old.profile_id is distinct from (select auth.uid())
     and not public.is_pastor() then
    raise exception 'Only the assigned person can accept or decline';
  end if;

  -- A different person was assigned: their answer starts at pending
  if new.profile_id is distinct from old.profile_id then
    new.status := 'pending';
  end if;

  return new;
end;
$$;

create or replace function public.reset_service_from_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_setting('app.merging_member', true) = 'on' then
    return null;
  end if;

  if tg_op = 'UPDATE'
     and (to_jsonb(new) - 'status') is not distinct from (to_jsonb(old) - 'status') then
    return null;
  end if;

  update public.services
  set status = 'draft'
  where status = 'approved'
    and id in (old.service_id, new.service_id);
  return null;
end;
$$;


-- 4. The merge: record → account
create function public.claim_member_record(account_id uuid, account_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec public.profiles%rowtype;
begin
  if account_email is null then
    return;
  end if;

  select * into rec
  from public.profiles
  where not has_account
    and lower(email) = lower(account_email)
  for update;

  if not found then
    return;
  end if;

  perform set_config('app.merging_member', 'on', true);

  -- Details: what the account already has wins, the record fills the gaps
  update public.profiles
  set first_name     = coalesce(first_name, rec.first_name),
      last_name      = coalesce(last_name, rec.last_name),
      full_name      = coalesce(full_name, rec.full_name),
      phone          = coalesce(phone, rec.phone),
      birth_date     = coalesce(birth_date, rec.birth_date),
      address        = coalesce(address, rec.address),
      neighborhood   = coalesce(neighborhood, rec.neighborhood),
      profession     = coalesce(profession, rec.profession),
      talents        = coalesce(talents, rec.talents),
      church_role    = coalesce(church_role, rec.church_role),
      serve_interest = coalesce(serve_interest, rec.serve_interest)
  where id = account_id;

  -- Teams (skip a team the account is already in: the primary key allows one row)
  delete from public.team_members tm
  where tm.profile_id = rec.id
    and exists (
      select 1 from public.team_members mine
      where mine.team_id = tm.team_id and mine.profile_id = account_id
    );

  update public.team_members
  set profile_id = account_id
  where profile_id = rec.id;

  -- Positions on services
  update public.service_assignments
  set profile_id = account_id
  where profile_id = rec.id;

  delete from public.profiles where id = rec.id;

  perform set_config('app.merging_member', 'off', true);
end;
$$;

revoke execute on function public.claim_member_record(uuid, text) from public, anon, authenticated;


-- 5. When does an account claim its record?
--    - invited by a pastor  → immediately (the pastor vouches for the email)
--    - signed up themselves → only once the email is CONFIRMED. Otherwise
--      anyone could type someone else's email and take over their record.
--    A failed merge must never block a signup, so it's wrapped: on any
--    error the merge is undone, a warning is logged, the signup goes on.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, has_account)
  values (new.id, new.email, true);

  if new.invited_at is not null or new.email_confirmed_at is not null then
    begin
      perform public.claim_member_record(new.id, new.email);
    exception when others then
      raise warning 'claim_member_record failed for %: %', new.id, sqlerrm;
    end;
  end if;

  return new;
end;
$$;

create function public.handle_user_confirmed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    perform public.claim_member_record(new.id, new.email);
  exception when others then
    raise warning 'claim_member_record failed for %: %', new.id, sqlerrm;
  end;
  return new;
end;
$$;

create trigger on_auth_user_confirmed
  after update of email_confirmed_at on auth.users
  for each row
  when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function public.handle_user_confirmed();

-- An account that is deleted leaves the member behind as a record
-- (the foreign key used to delete the whole profile).
create function public.handle_user_deleted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    update public.profiles
    set has_account = false
    where id = old.id;
  exception when others then
    raise warning 'could not turn profile % into a record: %', old.id, sqlerrm;
  end;
  return old;
end;
$$;

create trigger on_auth_user_deleted
  after delete on auth.users
  for each row execute function public.handle_user_deleted();

revoke execute on function public.handle_user_confirmed() from public, anon, authenticated;
revoke execute on function public.handle_user_deleted() from public, anon, authenticated;
