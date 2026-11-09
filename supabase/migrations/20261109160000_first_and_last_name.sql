-- ============================================================
-- "Fam" is the LAST NAME and "Nòmber" the FIRST NAME.
--
--   Fam     → last_name   (the column was called `family` for one migration)
--   Nòmber  → first_name  (new)
--
-- full_name stays, because the whole app shows and copies it (nav bar,
-- pickers, person_label on assignments). From now on it is DERIVED:
-- a trigger rebuilds it as "first_name last_name" on every save, so the
-- two can never disagree.
-- ============================================================

alter table public.profiles rename column family to last_name;

alter table public.profiles add column first_name text;

-- Column grants follow a renamed column; the new one needs its own
grant update (first_name) on public.profiles to authenticated;


-- BEFORE INSERT OR UPDATE: keep full_name in step with the two parts.
-- If both parts are empty, full_name is left alone (a profile that only
-- has an old full_name doesn't lose it).
create function public.profiles_set_full_name()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.first_name is not null or new.last_name is not null then
    -- concat_ws skips nulls: "Ana" + null → "Ana", not "Ana "
    new.full_name := nullif(trim(concat_ws(' ', new.first_name, new.last_name)), '');
  end if;
  return new;
end;
$$;

create trigger profiles_set_full_name
  before insert or update on public.profiles
  for each row execute function public.profiles_set_full_name();

revoke execute on function public.profiles_set_full_name() from public, anon, authenticated;


-- Existing people only have a full_name. Put it in first_name as a starting
-- point (splitting "Maria de Windt" automatically would guess wrong);
-- each person, or a pastor, moves the last name over once.
update public.profiles
set first_name = full_name
where first_name is null
  and last_name is null
  and full_name is not null;
