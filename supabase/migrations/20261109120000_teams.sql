-- ============================================================
-- Phase 3: Teams
--   teams + team_members (many-to-many between teams and profiles)
--   helpers: is_team_leader(team), is_any_team_leader(), leads_member(profile)
--   leaders: see their team's members + availability, see draft programs,
--            edit items and schedule their own team while a program is draft,
--            then submit it for approval (submit_service).
-- ============================================================

-- 1. Tables
create table public.teams (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  description text,
  created_at  timestamptz not null default now()
);

-- Composite primary key: a person is in a team at most once
create table public.team_members (
  team_id    uuid not null references public.teams (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  is_leader  boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (team_id, profile_id)
);

-- The primary key already covers "members of this team";
-- this one covers "teams of this person"
create index team_members_profile_id_idx
  on public.team_members (profile_id);

alter table public.teams enable row level security;
alter table public.team_members enable row level security;


-- 2. Helpers. security definer: they must read team_members no matter
--    what the caller may see, and it avoids policies that call themselves.
create function public.is_team_leader(target_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.team_members tm
    where tm.team_id = target_team_id
      and tm.profile_id = (select auth.uid())
      and tm.is_leader
  );
$$;

create function public.is_any_team_leader()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.team_members tm
    where tm.profile_id = (select auth.uid())
      and tm.is_leader
  );
$$;

-- "Is this person in a team that I lead?"
create function public.leads_member(target_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.team_members mine
    join public.team_members theirs on theirs.team_id = mine.team_id
    where mine.profile_id = (select auth.uid())
      and mine.is_leader
      and theirs.profile_id = target_profile_id
  );
$$;

revoke execute on function public.is_team_leader(uuid) from public, anon;
revoke execute on function public.is_any_team_leader() from public, anon;
revoke execute on function public.leads_member(uuid) from public, anon;


-- 3. Policies: teams (everyone reads, pastors write)
create policy "Logged-in users read teams"
  on public.teams for select to authenticated
  using (true);

create policy "Pastors create teams"
  on public.teams for insert to authenticated
  with check ((select public.is_pastor()));

create policy "Pastors update teams"
  on public.teams for update to authenticated
  using ((select public.is_pastor()))
  with check ((select public.is_pastor()));

create policy "Pastors delete teams"
  on public.teams for delete to authenticated
  using ((select public.is_pastor()));


-- 4. Policies: team_members
--    read: your own memberships, your team (if you lead it), or everything (pastor)
--    write: pastors only
create policy "Read own memberships, leaders their team, pastors all"
  on public.team_members for select to authenticated
  using (
    profile_id = (select auth.uid())
    or (select public.is_pastor())
    or public.is_team_leader(team_id)
  );

create policy "Pastors add team members"
  on public.team_members for insert to authenticated
  with check ((select public.is_pastor()));

create policy "Pastors update team members"
  on public.team_members for update to authenticated
  using ((select public.is_pastor()))
  with check ((select public.is_pastor()));

create policy "Pastors remove team members"
  on public.team_members for delete to authenticated
  using ((select public.is_pastor()));


-- 5. Leaders see the people they lead, and their blockout dates.
--    (Policies for the same command are OR'ed with the existing ones.)
create policy "Leaders read their team members"
  on public.profiles for select to authenticated
  using (public.leads_member(id));

create policy "Leaders read their team's blocks"
  on public.availability_blocks for select to authenticated
  using (public.leads_member(profile_id));


-- 6. Leaders also see programs that aren't approved yet.
--    A second SELECT policy next to "Members read approved services,
--    pastors read all": a row is visible when EITHER policy says yes.
create policy "Leaders read all services"
  on public.services for select to authenticated
  using ((select public.is_any_team_leader()));


-- 7. Assignments can belong to a team ("Keys" in the Worship team).
--    team_id null = a key person in the header, managed by pastors.
alter table public.service_assignments
  add column team_id uuid references public.teams (id) on delete set null;

create index service_assignments_team_id_idx
  on public.service_assignments (team_id);

-- Leaders schedule their OWN team, only while the program is a draft,
-- and only with people who are in that team.
create policy "Leaders create team assignments"
  on public.service_assignments for insert to authenticated
  with check (
    team_id is not null
    and public.is_team_leader(team_id)
    and exists (
      select 1 from public.services s
      where s.id = service_assignments.service_id and s.status = 'draft'
    )
    and (
      profile_id is null
      or exists (
        select 1 from public.team_members tm
        where tm.team_id = service_assignments.team_id
          and tm.profile_id = service_assignments.profile_id
      )
    )
  );

create policy "Leaders update team assignments"
  on public.service_assignments for update to authenticated
  using (
    team_id is not null
    and public.is_team_leader(team_id)
    and exists (
      select 1 from public.services s
      where s.id = service_assignments.service_id and s.status = 'draft'
    )
  )
  with check (
    team_id is not null
    and public.is_team_leader(team_id)
    and (
      profile_id is null
      or exists (
        select 1 from public.team_members tm
        where tm.team_id = service_assignments.team_id
          and tm.profile_id = service_assignments.profile_id
      )
    )
  );

create policy "Leaders delete team assignments"
  on public.service_assignments for delete to authenticated
  using (
    team_id is not null
    and public.is_team_leader(team_id)
    and exists (
      select 1 from public.services s
      where s.id = service_assignments.service_id and s.status = 'draft'
    )
  );


-- 8. The column guard now knows about leaders.
--    Same trigger, new function body.
create or replace function public.service_assignments_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  is_manager boolean;
begin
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


-- 9. Leaders edit run-sheet items while the program is a draft
create policy "Leaders create items in draft services"
  on public.service_items for insert to authenticated
  with check (
    (select public.is_any_team_leader())
    and exists (
      select 1
      from public.service_sections sec
      join public.services s on s.id = sec.service_id
      where sec.id = service_items.section_id and s.status = 'draft'
    )
  );

create policy "Leaders update items in draft services"
  on public.service_items for update to authenticated
  using (
    (select public.is_any_team_leader())
    and exists (
      select 1
      from public.service_sections sec
      join public.services s on s.id = sec.service_id
      where sec.id = service_items.section_id and s.status = 'draft'
    )
  )
  with check (
    (select public.is_any_team_leader())
    and exists (
      select 1
      from public.service_sections sec
      join public.services s on s.id = sec.service_id
      where sec.id = service_items.section_id and s.status = 'draft'
    )
  );

create policy "Leaders delete items in draft services"
  on public.service_items for delete to authenticated
  using (
    (select public.is_any_team_leader())
    and exists (
      select 1
      from public.service_sections sec
      join public.services s on s.id = sec.service_id
      where sec.id = service_items.section_id and s.status = 'draft'
    )
  );


-- 10. draft → submitted. Leaders can't update services themselves, so this
--     is a security definer function that does exactly one thing.
create function public.submit_service(target_service_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (public.is_pastor() or public.is_any_team_leader()) then
    raise exception 'Only team leaders and pastors can submit a program';
  end if;

  update public.services
  set status = 'submitted'
  where id = target_service_id
    and status = 'draft'
    and not is_template;

  if not found then
    raise exception 'Only a draft program can be submitted';
  end if;
end;
$$;

revoke execute on function public.submit_service(uuid) from public, anon;


-- 11. copy_service also copies the team of each position
create or replace function public.copy_service(
  source_id   uuid,
  new_date    date,
  as_template boolean default false,
  new_title   text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  new_service_id uuid;
  new_section_id uuid;
  sec            record;
begin
  if not as_template and new_date is null then
    raise exception 'A date is required to copy a service';
  end if;

  insert into public.services (title, service_date, theme, program_starts_at, is_template, notes)
  select coalesce(nullif(trim(new_title), ''), title),
         case when as_template then null else new_date end,
         null,
         program_starts_at,
         as_template,
         notes
  from public.services
  where id = source_id
  returning id into new_service_id;

  if new_service_id is null then
    raise exception 'Service not found';
  end if;

  -- Positions: templates keep the roles (and their team); copies keep the people too
  -- (status starts again at 'pending': it's a new Sunday)
  insert into public.service_assignments (service_id, role_name, person_label, profile_id, team_id, position)
  select new_service_id,
         role_name,
         case when as_template then null else person_label end,
         case when as_template then null else profile_id end,
         team_id,
         position
  from public.service_assignments
  where service_id = source_id;

  for sec in
    select id, position, title, leader_label
    from public.service_sections
    where service_id = source_id
    order by position
  loop
    insert into public.service_sections (service_id, position, title, leader_label)
    values (new_service_id, sec.position, sec.title, sec.leader_label)
    returning id into new_section_id;

    insert into public.service_items (section_id, position, fixed_start, duration_min, action, who, sound, screen)
    select new_section_id, position, fixed_start, duration_min, action, who, sound, screen
    from public.service_items
    where section_id = sec.id;
  end loop;

  return new_service_id;
end;
$$;
