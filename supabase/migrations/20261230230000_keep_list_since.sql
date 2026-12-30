-- ============================================================
-- Someone who was on the list before they had a login lost their "on the
-- list since" date when the login came: their record is merged into the new
-- account, and the account kept its own created_at. Now the oldest one stays.
--
-- The same function as in 20261230220000, plus created_at.
-- ============================================================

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
      is_approved    = true,
      -- "On the list since": the day they were added, not the day of the login
      created_at     = least(created_at, rec.created_at)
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
