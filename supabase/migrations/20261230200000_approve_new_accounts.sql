-- ============================================================
-- Anyone can sign up, and until now every account could read the approved
-- programs (with names), the departments and the events. From now on a new
-- account sees nothing until it is APPROVED:
--
--   automatically   invited, or the (confirmed) email address is already on
--                   the member list
--   by hand         a pastor or administrator approves it (approve_member)
-- ============================================================

-- 1. The flag. Nobody can change it directly: `profiles` has column grants,
--    and this column is not among them.
alter table public.profiles
  add column is_approved boolean not null default false;

-- Everyone who has an account today stays in
update public.profiles set is_approved = true where has_account;

create function public.is_approved_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and is_approved
  );
$$;

revoke execute on function public.is_approved_member() from public, anon;
grant execute on function public.is_approved_member() to authenticated;


-- 2. The gate. Normal policies are OR'ed: one "yes" is enough. A RESTRICTIVE
--    policy is AND'ed on top: without it, nothing else counts. So the
--    existing policies stay exactly as they are.
--    `profiles` has no gate: you may always read and fill in your own details,
--    and the other policies there already ask for a role.
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'services', 'service_assignments', 'service_sections', 'service_items',
    'teams', 'team_members', 'team_roles', 'events', 'event_rsvps',
    'availability_blocks', 'church_identity', 'service_times'
  ]
  loop
    execute format(
      'create policy "Only approved accounts" on public.%I as restrictive for all to authenticated
         using ((select public.is_approved_member()))
         with check ((select public.is_approved_member()))',
      table_name
    );
  end loop;
end;
$$;

-- This function skips RLS, so it needs the check itself
create or replace function public.event_rsvp_counts()
returns table (event_id uuid, going int, maybe int, not_going int)
language sql
stable
security definer
set search_path = ''
as $$
  select r.event_id,
         coalesce(sum(1 + r.guests) filter (where r.status = 'going'), 0)::int,
         (count(*) filter (where r.status = 'maybe'))::int,
         (count(*) filter (where r.status = 'not_going'))::int
  from public.event_rsvps r
  where (select public.is_approved_member())
  group by r.event_id;
$$;


-- 3. Approving by hand
create function public.approve_member(target_profile_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.can_manage_members() or not public.is_approved_member() then
    raise exception 'Only pastors and administrators can approve accounts';
  end if;

  update public.profiles
  set is_approved = true
  where id = target_profile_id and has_account;

  if not found then
    raise exception 'Account not found';
  end if;
end;
$$;

revoke execute on function public.approve_member(uuid) from public, anon;
grant execute on function public.approve_member(uuid) to authenticated;


-- 4. Approving automatically.
--    An invitation is itself the approval…
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, has_account, is_approved)
  values (new.id, new.email, true, new.invited_at is not null);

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

--    …and so is being on the member list. claim_member_record only runs for a
--    confirmed or invited address. Same function as before, plus is_approved.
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
      is_approved    = true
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
