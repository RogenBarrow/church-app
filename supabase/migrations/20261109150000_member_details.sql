-- ============================================================
-- Membership details: the columns of "Draft kopjes miembresia.xlsx"
--
--   Excel header                                  column
--   Fam                                           family
--   Nòmber                                        full_name      (already there)
--   Fecha di nasementu                            birth_date
--   Adres                                         address
--   Bario                                         neighborhood
--   Number di telefòn                             phone          (already there)
--   Email adress                                  email
--   Profeshon / Estudio                           profession
--   Talento i Abilidatnan                         talents
--   Okupashon aktual den iglesia                  church_role
--   Tin deseo di sirbi den un area den iglesia    serve_interest
-- ============================================================

-- 1. The new columns. All optional: a profile starts empty and gets filled in.
alter table public.profiles
  add column family         text,
  add column birth_date     date,
  add column address        text,
  add column neighborhood   text,
  add column email          text,
  add column profession     text,
  add column talents        text,
  add column church_role    text,
  add column serve_interest text;


-- 2. Who may change what.
--    Column grants (first migration): users may only update the columns listed
--    here. `role` and `email` are NOT in the list, so nobody can change those
--    through the API, not even on their own row.
grant update (family, birth_date, address, neighborhood, profession, talents, church_role, serve_interest)
  on public.profiles to authenticated;

--    Pastors keep the membership list, so they may edit everyone's row.
--    (OR'ed with "Users update own profile"; the column grants still apply.)
create policy "Pastors update profiles"
  on public.profiles for update to authenticated
  using ((select public.is_pastor()))
  with check ((select public.is_pastor()));


-- 3. Email. The real one lives in auth.users (it's what people log in with).
--    profiles.email is a read-only COPY so the members list can show it:
--    filled at signup, and kept in sync when someone changes their email.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email);
  return new;
end;
$$;

create function public.sync_profile_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set email = new.email
  where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.sync_profile_email();

revoke execute on function public.sync_profile_email() from public, anon, authenticated;

-- Backfill: the people who signed up before this migration
update public.profiles p
set email = u.email
from auth.users u
where u.id = p.id
  and p.email is distinct from u.email;
