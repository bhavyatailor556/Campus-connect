-- CampusConnect migration 0004: notifications, Realtime and email dispatch.
--
-- One notifications row drives the in-app alert and (where applicable) the
-- email. Matrix (docs/CampusConnect-System-Architecture.md):
--   Job submitted or edited            -> Admins    | no email
--   Job approved or rejected           -> Recruiter | email
--   New application                    -> Recruiter | no email
--   Application status/interview update-> Student   | email only if opted in
--   New announcement                   -> Audience  | no email
--
-- Email dispatch (approved decisions M1/M2):
--   - email_claimed_at is a lease; claim_pending_notifications() claims rows
--     atomically (FOR UPDATE SKIP LOCKED) and recovers expired leases, so
--     concurrent workers never claim the same row twice.
--   - record_email_result() enforces the 3-attempt maximum.
--   - The dispatcher (Agent 2, src/lib/email/** + a cron-called Route Handler)
--     sends via Resend with a stable idempotency key derived from the
--     notification id and the same payload on retries. Resend's dedupe makes
--     double sends unlikely, but exactly-once delivery is not guaranteed.
--   - Both functions are executable by service_role only (the admin client).

-- =============================================================== notify core =
-- Private notification writer. Not callable by clients (no EXECUTE grant):
-- event triggers below are the only callers. Inactive users receive nothing.
-- Email rules: pending only when the caller asked for an email AND the
-- recipient either is not a student or has opted in; otherwise 'skipped'.
create function public.notify(
  p_user_id uuid,
  p_message text,
  p_link    text default null,
  p_email   boolean default false
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_role    text;
  v_opt_in  boolean;
  v_email_status text;
begin
  select pr.role, pr.email_opt_in into v_role, v_opt_in
    from public.profiles pr
    where pr.id = p_user_id and pr.is_active;
  if not found then
    return;  -- disabled or unknown users never get notifications
  end if;

  if p_email and (v_role <> 'student' or v_opt_in) then
    v_email_status := 'pending';
  else
    v_email_status := 'skipped';
  end if;

  insert into public.notifications (user_id, message, link, email_status)
  values (p_user_id, p_message, p_link, v_email_status);
end;
$$;

revoke all on function public.notify(uuid, text, text, boolean) from public, anon, authenticated;

-- Realtime broadcast: AFTER INSERT on notifications, push the row to the
-- user's private topic. A Realtime failure (for example no client has ever
-- connected that day) must never block the business transaction, so errors
-- are swallowed; the client reloads from the table on reconnect.
create function public.notify_broadcast()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    perform realtime.send(
      payload => jsonb_build_object(
        'id',         new.id,
        'message',    new.message,
        'link',       new.link,
        'is_read',    new.is_read,
        'created_at', new.created_at
      ),
      event   => 'new_notification',
      topic   => 'user:' || new.user_id::text,
      private => true
    );
  exception
    when others then
      null;  -- delivery is best-effort; the table row is the source of truth
  end;
  return new;
end;
$$;

revoke all on function public.notify_broadcast() from public, anon, authenticated;

create trigger notifications_broadcast_trigger
  after insert on public.notifications
  for each row execute function public.notify_broadcast();

-- =========================================================== event triggers ==
-- jobs: submitted -> admins; edited (or reverted to pending after an edit)
--       -> admins; approved/rejected -> recruiter with email.
create function public.jobs_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid;
begin
  if tg_op = 'INSERT' then
    for v_admin in
      select pr.id from public.profiles pr
      where pr.role = 'admin' and pr.is_active
    loop
      perform public.notify(v_admin, 'New job submitted for review: ' || new.title,
                            '/admin/jobs', false);
    end loop;
    return new;
  end if;

  -- UPDATE
  if new.status <> old.status then
    if new.status in ('approved', 'rejected') then
      perform public.notify(
        new.posted_by,
        'Your job "' || new.title || '" was ' || new.status ||
          coalesce(' — ' || new.review_note, ''),
        '/recruiter/jobs',
        true  -- email (recruiters are not opt-in gated)
      );
    elsif new.status = 'pending' and old.status in ('approved', 'rejected') then
      for v_admin in
        select pr.id from public.profiles pr
        where pr.role = 'admin' and pr.is_active
      loop
        perform public.notify(v_admin, 'Job re-submitted after edit: ' || new.title,
                              '/admin/jobs', false);
      end loop;
    end if;
  elsif new.status = 'pending'
        and (
          new.company_id  is distinct from old.company_id
          or new.drive_id    is distinct from old.drive_id
          or new.title       is distinct from old.title
          or new.job_type    is distinct from old.job_type
          or new.description is distinct from old.description
          or new.location    is distinct from old.location
          or new.salary_text is distinct from old.salary_text
          or new.min_cgpa    is distinct from old.min_cgpa
          or new.deadline    is distinct from old.deadline
        ) then
    for v_admin in
      select pr.id from public.profiles pr
      where pr.role = 'admin' and pr.is_active
    loop
      perform public.notify(v_admin, 'Pending job edited: ' || new.title,
                            '/admin/jobs', false);
    end loop;
  end if;

  return new;
end;
$$;

revoke all on function public.jobs_notify() from public, anon, authenticated;

create trigger jobs_notify_trigger
  after insert or update on public.jobs
  for each row execute function public.jobs_notify();

-- applications: new application -> recruiter (no email); status change ->
-- student (email only if opted in, enforced inside notify()).
create function public.applications_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job_title text;
begin
  select j.title into v_job_title
    from public.jobs j where j.id = coalesce(new.job_id, old.job_id);

  if tg_op = 'INSERT' then
    perform public.notify(
      (select j.posted_by from public.jobs j where j.id = new.job_id),
      'New application for "' || v_job_title || '"',
      '/recruiter/jobs',
      false
    );
    return new;
  end if;

  -- UPDATE: status transition only.
  if new.status <> old.status then
    perform public.notify(
      new.student_id,
      'Your application for "' || v_job_title || '" is now: ' || new.status,
      '/student/applications',
      true  -- email requested; notify() gates it on the student's opt-in
    );
  end if;
  return new;
end;
$$;

revoke all on function public.applications_notify() from public, anon, authenticated;

create trigger applications_notify_trigger
  after insert or update on public.applications
  for each row execute function public.applications_notify();

-- interviews: scheduled / cancelled / completed -> student (email only if
-- opted in, enforced inside notify()).
create function public.interviews_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid;
  v_job_title text;
begin
  select a.student_id, j.title into v_student, v_job_title
    from public.applications a
    join public.jobs j on j.id = a.job_id
    where a.id = coalesce(new.application_id, old.application_id);

  if tg_op = 'INSERT' then
    perform public.notify(
      v_student,
      'Interview scheduled for "' || v_job_title || '" at ' ||
        to_char(new.scheduled_at, 'DD Mon YYYY, HH24:MI'),
      '/student/interviews',
      true
    );
    return new;
  end if;

  if new.status <> old.status then
    perform public.notify(
      v_student,
      'Your interview for "' || v_job_title || '" is now: ' || new.status,
      '/student/interviews',
      true
    );
  end if;
  return new;
end;
$$;

revoke all on function public.interviews_notify() from public, anon, authenticated;

create trigger interviews_notify_trigger
  after insert or update on public.interviews
  for each row execute function public.interviews_notify();

-- announcements: fan out to the chosen audience (no email).
create function public.announcements_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
begin
  for v_user in
    select pr.id from public.profiles pr
    where pr.is_active
      and (
        (new.audience = 'all')
        or (new.audience = 'students' and pr.role = 'student')
        or (new.audience = 'recruiters' and pr.role = 'recruiter')
      )
  loop
    perform public.notify(v_user, 'Announcement: ' || new.title,
                          '/student/notifications', false);
  end loop;
  return new;
end;
$$;

revoke all on function public.announcements_notify() from public, anon, authenticated;

create trigger announcements_notify_trigger
  after insert on public.announcements
  for each row execute function public.announcements_notify();

-- ============================================================ email dispatch =
-- Atomically claim pending email rows. Expired leases are recoverable, so a
-- crashed worker cannot starve the queue. Executable by service_role only.
create function public.claim_pending_notifications(
  p_lease_minutes integer default 10,
  p_batch_limit   integer default 25
)
returns setof public.notifications
language sql
volatile
security definer
set search_path = ''
as $$
  update public.notifications n
  set email_claimed_at = now()
  where n.id in (
    select c.id
    from public.notifications c
    where c.email_status = 'pending'
      and (
        c.email_claimed_at is null
        or c.email_claimed_at <= now() - make_interval(mins => greatest(p_lease_minutes, 1))
      )
    order by c.created_at, c.id
    limit greatest(p_batch_limit, 1)
    for update skip locked
  )
  returning n.*;
$$;

revoke all on function public.claim_pending_notifications(integer, integer)
  from public, anon, authenticated;
grant execute on function public.claim_pending_notifications(integer, integer)
  to service_role;

-- Record the outcome of a send attempt. Success -> 'sent'. Failure increments
-- email_attempts; the third failure marks the row 'failed' (terminal). The
-- claim is always released. Executable by service_role only.
create function public.record_email_result(p_notification_id bigint, p_sent boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_attempts integer;
begin
  select n.email_attempts into v_attempts
    from public.notifications n
    where n.id = p_notification_id
    for update;
  if not found then
    raise exception 'CC006: notification not found';
  end if;

  if p_sent then
    update public.notifications n
      set email_status = 'sent',
          email_claimed_at = null
      where n.id = p_notification_id;
  elsif v_attempts + 1 >= 3 then
    update public.notifications n
      set email_status = 'failed',
          email_attempts = v_attempts + 1,
          email_claimed_at = null
      where n.id = p_notification_id;
  else
    update public.notifications n
      set email_status = 'pending',
          email_attempts = v_attempts + 1,
          email_claimed_at = null
      where n.id = p_notification_id;
  end if;
end;
$$;

revoke all on function public.record_email_result(bigint, boolean)
  from public, anon, authenticated;
grant execute on function public.record_email_result(bigint, boolean)
  to service_role;

-- ================================================== realtime.messages policy =
-- Only the matching user may receive their private topic
-- user:<id>:notifications. Realtime Authorization must be enabled (default)
-- and "Allow public access" disabled in the project's Realtime settings.
drop policy if exists "authenticated can receive broadcasts" on realtime.messages;

create policy "cc_user_receives_own_notifications"
  on realtime.messages
  for select
  to authenticated
  using ((select realtime.topic()) = 'user:' || auth.uid()::text);
