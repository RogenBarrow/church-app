-- ============================================================
-- Phase 6: pastors change a member's role.
-- Users can't update profiles.role (column grant from the very first
-- migration), so this goes through a security definer function that
-- checks the caller itself.
-- ============================================================

create function public.set_member_role(target_profile_id uuid, new_role public.app_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_pastor() then
    raise exception 'Only pastors can change roles';
  end if;

  -- Never end up with zero pastors by accident
  if target_profile_id = (select auth.uid()) and new_role <> 'pastor' then
    raise exception 'You cannot remove your own pastor role';
  end if;

  update public.profiles
  set role = new_role
  where id = target_profile_id;

  if not found then
    raise exception 'Member not found';
  end if;
end;
$$;

revoke execute on function public.set_member_role(uuid, public.app_role) from public, anon;
