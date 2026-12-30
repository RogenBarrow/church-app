-- ============================================================
-- A pastor can give someone a role BEFORE they have a login: while adding
-- them, or later on their page. (set_member_role never asked for a login;
-- the app did.) For that to be useful and safe:
--
-- 1. The role and the leadership move along when the person gets a login.
-- 2. The email address decides who gets that login. So for someone with a
--    role, or who leads a department, only a pastor may change the address.
--    Otherwise an administrator could type their own address on a pastor's
--    record, sign up with it, and be pastor.
-- ============================================================

create or replace function public.profiles_guard_email()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- The app itself (as opposed to a trigger or function of the database)
  if new.email is not distinct from old.email
     or current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  -- An account's address is a copy of the login address: never changed here
  if old.has_account then
    new.email := old.email;
    return new;
  end if;

  if not public.is_pastor()
     and (
       old.role <> 'member'
       or exists (
         select 1 from public.team_members tm
         where tm.profile_id = old.id and tm.is_leader
       )
     ) then
    raise exception 'Solamente un pastor por kambia e email di un persona ku un ròl';
  end if;

  return new;
end;
$$;


-- Same function as before, plus the role, and a leader stays leader
create or replace function public.claim_member_record(account_id uuid, account_email text)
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
      serve_interest = coalesce(serve_interest, rec.serve_interest),
      -- A role the account already got from a pastor stays
      role           = case when role = 'member' then rec.role else role end,
      is_approved    = true
  where id = account_id;

  -- Teams. In a team that both are in: keep the account's row (the primary key
  -- allows one), as leader if either of them was
  update public.team_members mine
  set is_leader = true
  from public.team_members theirs
  where mine.profile_id = account_id
    and theirs.profile_id = rec.id
    and theirs.team_id = mine.team_id
    and theirs.is_leader;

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
