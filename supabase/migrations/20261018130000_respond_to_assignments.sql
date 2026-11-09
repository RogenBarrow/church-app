-- ============================================================
-- My schedule: assigned members accept or decline their own
-- assignment. They may change the status column and NOTHING else.
--
-- Column grants can't express this: pastors and members are both
-- the "authenticated" role, and pastors must still edit every
-- column. So: RLS decides WHICH ROWS, a trigger decides WHICH COLUMNS.
-- ============================================================

-- 1. Members may update their OWN assignments.
--    Policies for the same command are OR'ed: pastors keep
--    "Pastors update assignments", members get this one.
create policy "Members update own assignments"
  on public.service_assignments for update to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));


-- 2. BEFORE UPDATE: the column guard + bookkeeping
create function public.service_assignments_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Non-pastors may change the status and nothing else.
  -- to_jsonb(row) - 'status' means "the whole row except status",
  -- so columns added later (team_id in Phase 3) are protected too.
  if not public.is_pastor()
     and (to_jsonb(new) - 'status') is distinct from (to_jsonb(old) - 'status') then
    raise exception 'You can only accept or decline your own assignment';
  end if;

  -- A different person was assigned: their answer starts at pending
  if new.profile_id is distinct from old.profile_id then
    new.status := 'pending';
  end if;

  return new;
end;
$$;

create trigger service_assignments_before_update
  before update on public.service_assignments
  for each row execute function public.service_assignments_before_update();


-- 3. The approval reset, but only for REAL changes to the program.
--    Accepting/declining (status only) or saving without changes
--    keeps an approved program approved.
create function public.reset_service_from_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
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

-- Swap the old trigger (shared with sections) for the new function
drop trigger service_assignments_reset_status on public.service_assignments;

create trigger service_assignments_reset_status
  after insert or update or delete on public.service_assignments
  for each row execute function public.reset_service_from_assignment();


-- Trigger functions are never called directly
revoke execute on function public.service_assignments_before_update() from public, anon, authenticated;
revoke execute on function public.reset_service_from_assignment() from public, anon, authenticated;
