-- CampusConnect migration 0005: private Storage buckets and file policies.
--
-- Two PRIVATE buckets (public = false):
--   resumes        application/pdf
--   certifications application/pdf, image/png, image/jpeg
-- Cap: 2 MB per file (2097152 bytes) — the agreed cap from the project brief.
--
-- Upload layout: <auth-user-uuid>/<random-name> — the first path segment must
-- be the uploader's own id, enforced by policy. Clients generate the random
-- file name; the database never trusts the original name for storage.
--
-- Read access: owner, admins, and (only) a recruiter of a job the student
-- applied to. For resumes the link is via applications.resume_id; for
-- certifications via the student being an applicant. Signed URLs are
-- short-lived and minted server-side by Agent 2 after a role/ownership check.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('resumes', 'resumes', false, 2097152, array['application/pdf']),
  ('certifications', 'certifications', false, 2097152,
   array['application/pdf', 'image/png', 'image/jpeg'])
on conflict (id) do update
  set public            = excluded.public,
      file_size_limit   = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------- uploads --
create policy "cc_students_upload_own_files"
  on storage.objects for insert to authenticated
  with check (
    bucket_id in ('resumes', 'certifications')
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.cc_role() = 'student'
  );

create policy "cc_owners_overwrite_own_files"
  on storage.objects for update to authenticated
  using (
    bucket_id in ('resumes', 'certifications')
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id in ('resumes', 'certifications')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "cc_owners_delete_own_files"
  on storage.objects for delete to authenticated
  using (
    bucket_id in ('resumes', 'certifications')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ------------------------------------------------------------------ reads --
-- Owner or admin.
create policy "cc_owner_or_admin_read_files"
  on storage.objects for select to authenticated
  using (
    bucket_id in ('resumes', 'certifications')
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.cc_role() = 'admin'
    )
  );

-- Recruiters: a resume only after the student submitted it with an
-- application to the recruiter's own job.
create policy "cc_recruiter_read_submitted_resumes"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'resumes'
    and public.cc_role() = 'recruiter'
    and exists (
      select 1
      from public.applications a
      join public.resumes r on r.id = a.resume_id
      join public.jobs j on j.id = a.job_id
      where j.posted_by = auth.uid()
        and r.storage_path = storage.objects.name
        and r.student_id = a.student_id
    )
  );

-- Recruiters: certificates of students who applied to their own jobs.
create policy "cc_recruiter_read_applicant_certifications"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'certifications'
    and public.cc_role() = 'recruiter'
    and exists (
      select 1
      from public.applications a
      join public.jobs j on j.id = a.job_id
      where j.posted_by = auth.uid()
        and a.student_id = (storage.foldername(name))[1]::uuid
    )
  );
