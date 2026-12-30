-- ============================================================
-- Two fixes found while testing (30 December 2026):
--
-- 1. People are asked "can you make it?" while the program is still a draft,
--    but members could only see APPROVED programs, so there was nothing to
--    answer. Now everyone sees their OWN positions, whatever the status.
--    The rest of a draft program stays hidden.
--
-- 2. Removing a member who is on a program: refused for an administrator,
--    and for a pastor the name stayed behind and an approved program fell
--    back to draft.
-- ============================================================

-- 1a. Your own positions (OR'ed with "Read assignments of visible services").
--     Needed to answer: an update only finds rows you may read.
create policy "Read own assignments"
  on public.service_assignments for select to authenticated
  using (profile_id = (select auth.uid()));

-- 1b. The date and name of the service belong to a program the member may
--     not read yet. A policy on `services` would open the whole program
--     (sections and items ask "can you see the service?"), so this function
--     gives out just these columns, and only for the caller's own positions.
create function public.my_assignments(from_date date)
returns table (
  id                uuid,
  role_name         text,
  status            public.assignment_status,
  service_id        uuid,
  service_title     text,
  service_theme     text,
  service_date      date,
  program_starts_at time,
  service_status    public.service_status
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.role_name, a.status,
         s.id, s.title, s.theme, s.service_date, s.program_starts_at, s.status
  from public.service_assignments a
  join public.services s on s.id = a.service_id
  where a.profile_id = (select auth.uid())
    and not s.is_template
    and s.service_date >= from_date
  order by s.service_date, a.position;
$$;

revoke execute on function public.my_assignments(date) from public, anon;
grant execute on function public.my_assignments(date) to authenticated;


-- 2. When a profile is deleted, the foreign key empties profile_id on that
--    person's positions ("on delete set null"). That is an UPDATE, so both
--    triggers below run for it. They now recognise it: profile_id becomes
--    null AND the person no longer exists.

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

  -- The person was removed. On a coming program (or a template) the position
  -- becomes open; on a past one the name stays, as a record of who served.
  if old.profile_id is not null and new.profile_id is null
     and not exists (select 1 from public.profiles p where p.id = old.profile_id) then
    if exists (
      select 1 from public.services s
      where s.id = new.service_id
        and (s.is_template
             or s.service_date >= (now() at time zone 'America/Curacao')::date)
    ) then
      new.person_label := null;
      new.status := 'pending';
    end if;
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

  if tg_op = 'UPDATE' then
    if (to_jsonb(new) - 'status') is not distinct from (to_jsonb(old) - 'status') then
      return null;
    end if;

    -- Someone was removed from the member list: the program itself didn't
    -- change, so it stays approved (with an open position)
    if old.profile_id is not null and new.profile_id is null
       and not exists (select 1 from public.profiles p where p.id = old.profile_id) then
      return null;
    end if;
  end if;

  update public.services
  set status = 'draft'
  where status = 'approved'
    and id in (old.service_id, new.service_id);
  return null;
end;
$$;
