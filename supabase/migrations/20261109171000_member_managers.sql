-- ============================================================
-- Roles, as the church uses them:
--
--   pastor         everything
--   administrator  manages the MEMBERS: sees everyone, edits their details,
--                  adds / invites / removes members. Nothing else: for
--                  services, teams and events an administrator is a member.
--   leader         (not a value here: it is team_members.is_leader, per team)
--                  helps with service programs, sees the members of their team
--   member         sees approved programs, their own schedule and availability
--
-- Changing someone's ROLE stays with the pastor (set_member_role):
-- otherwise an administrator could make themselves pastor.
-- ============================================================

-- "May this user manage the membership list?" = pastor or administrator
create function public.can_manage_members()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role in ('pastor', 'administrator')
  );
$$;

revoke execute on function public.can_manage_members() from public, anon;


-- Read everyone (OR'ed with "own profile / pastors" and "leaders read their team")
create policy "Member managers read all profiles"
  on public.profiles for select to authenticated
  using ((select public.can_manage_members()));

-- Edit everyone's details. The column grants still decide WHICH columns:
-- `role` is not among them, so this can't be used to promote anyone.
create policy "Member managers update profiles"
  on public.profiles for update to authenticated
  using ((select public.can_manage_members()))
  with check ((select public.can_manage_members()));

-- The members list shows each person's teams, so administrators may read
-- who is in which team. (Changing teams stays with the pastor.)
create policy "Member managers read team memberships"
  on public.team_members for select to authenticated
  using ((select public.can_manage_members()));
