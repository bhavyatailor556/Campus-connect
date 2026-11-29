-- CampusConnect migration 0008: branch and division integration.
--
-- Approved structure (owner, 2026-11-29): four branches, each with exactly
-- four divisions A-D — 16 branch-division combinations in total:
--   IT (Information Technology)                  A B C D
--   AIDS (Artificial Intelligence and Data Sci.) A B C D
--   AIML (Artificial Intelligence and ML)        A B C D
--   CE (Computer Engineering)                    A B C D
--
-- Design rules:
--   - Branch-level placement eligibility, division-level identification:
--     jobs and drives target BRANCHES; the division only identifies the
--     student's academic section. No division-level recruiter eligibility.
--   - `student_profiles.division_id` is a composite foreign key
--     (branch_id, division_id) -> divisions (branch_id, id), so an invalid
--     branch-division pair is rejected by the database itself. Nullable:
--     records created before this migration keep working and remain valid.
--   - Divisions are seed-managed reference data: clients can read them but
--     never insert/update/delete.
--   - The sign-up trigger is replaced to validate that the division belongs
--     to the chosen branch (metadata comes from the registration form).

-- --------------------------------------------------------------- divisions --
create table public.divisions (
  id        bigint generated always as identity primary key,
  branch_id bigint not null references public.branches (id) on delete cascade,
  name      text not null check (name in ('A', 'B', 'C', 'D')),
  unique (branch_id, name)
);

comment on table public.divisions is
  'Academic divisions per branch (A-D). Seed-managed reference data: clients read, never write.';

-- Composite uniqueness lets student_profiles enforce the branch-division
-- pair with a plain foreign key.
alter table public.divisions
  add constraint divisions_branch_id_id_key unique (branch_id, id);

-- --------------------------------------------------- student_profiles link --
alter table public.student_profiles add column division_id bigint;

-- Composite foreign key: when BOTH branch_id and division_id are set, the
-- pair must exist in divisions, so an invalid branch-division combination
-- (or changing the branch while keeping the old division) is rejected by the
-- database. A NULL division_id is exempt (SQL MATCH SIMPLE), which keeps
-- every pre-existing record valid during the transition.
alter table public.student_profiles
  add constraint student_profiles_branch_division_fkey
  foreign key (branch_id, division_id)
  references public.divisions (branch_id, id);

-- A division is only meaningful with a branch. Without this, a NULL branch_id
-- would skip the composite foreign key check.
alter table public.student_profiles
  add constraint student_profiles_division_needs_branch
  check (division_id is null or branch_id is not null);

comment on column public.student_profiles.division_id is
  'Academic division within the branch (e.g. IT-A). Nullable for records created before divisions existed; new registrations and profile edits require it.';

-- Column privileges (merged with the 0002 column grants).
grant insert (division_id) on public.student_profiles to authenticated;
grant update (division_id) on public.student_profiles to authenticated;

-- ----------------------------------------------------------------- grants ---
-- Reference data, exactly like branches: readable by anonymous visitors
-- (the registration form needs it), never writable by client roles.
-- Drop any default privileges first, so client roles end up with SELECT only.
revoke all on public.divisions from anon, authenticated;
grant select on public.divisions to anon;
grant select on public.divisions to authenticated;

-- -------------------------------------------------------------------- RLS ---
alter table public.divisions enable row level security;

-- Reference data only (branch, division letter A-D). The predicate mirrors
-- the table's CHECK constraint rather than being an unrestricted `true`, so
-- the policy can never expose anything outside the approved 16 rows.
create policy "divisions_read_public"
  on public.divisions
  for select
  to anon, authenticated
  using (name in ('A', 'B', 'C', 'D'));

-- ------------------------------------------------- sign-up trigger update ---
-- Same logic as 0002 plus division handling: the division must belong to the
-- chosen branch (validated against the divisions table).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role     text;
  v_name     text;
  v_branch   bigint;
  v_branch_raw text;
  v_division bigint;
  v_division_raw text;
begin
  v_role := coalesce(nullif(btrim(new.raw_user_meta_data ->> 'role'), ''), '');
  if v_role not in ('student', 'recruiter') then
    raise exception 'CC005: public registration is limited to student and recruiter roles';
  end if;

  v_name := coalesce(new.raw_user_meta_data ->> 'full_name', '');
  if btrim(v_name) = '' then
    v_name := split_part(new.email, '@', 1);
  end if;

  insert into public.profiles (id, full_name, email, role)
  values (new.id, v_name, new.email, v_role);

  if v_role = 'student' then
    v_branch_raw := new.raw_user_meta_data ->> 'branch_id';
    if v_branch_raw is not null and btrim(v_branch_raw) <> '' then
      begin
        v_branch := v_branch_raw::bigint;
      exception
        when others then
          raise exception 'CC013: branch_id metadata is not a valid id';
      end;
      if not exists (select 1 from public.branches b where b.id = v_branch) then
        raise exception 'CC006: branch_id does not match any branch';
      end if;
    end if;

    v_division_raw := new.raw_user_meta_data ->> 'division_id';
    if v_division_raw is not null and btrim(v_division_raw) <> '' then
      begin
        v_division := v_division_raw::bigint;
      exception
        when others then
          raise exception 'CC013: division_id metadata is not a valid id';
      end;
      -- The division must belong to the selected branch.
      if v_branch is null or not exists (
        select 1 from public.divisions dv
        where dv.id = v_division
          and dv.branch_id = v_branch
      ) then
        raise exception 'CC013: division does not belong to the selected branch';
      end if;
    end if;

    -- New student accounts must have both a branch and a division.
    if v_branch is null or v_division is null then
      raise exception 'CC013: branch and division are required for student registration';
    end if;

    insert into public.student_profiles (user_id, branch_id, division_id)
    values (new.id, v_branch, v_division);
  else
    insert into public.recruiter_profiles (user_id)
    values (new.id);
  end if;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
