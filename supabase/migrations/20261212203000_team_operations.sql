create extension if not exists btree_gist with schema extensions;

create or replace function private.create_profile_for_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email, phone, role, is_active)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(lower(new.email), ''),
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    'team_leader'::public.user_role,
    false
  )
  on conflict (id) do nothing;
  return new;
end
$$;

create or replace function private.guard_profile_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.role()) = 'authenticated'
     and not (select private.is_super_admin())
     and (
       new.id is distinct from old.id
       or new.email is distinct from old.email
       or new.role is distinct from old.role
       or (
         new.is_active is distinct from old.is_active
         and not (
           (select private.is_admin())
           and old.role = 'team_leader'::public.user_role
           and new.role = 'team_leader'::public.user_role
         )
       )
     ) then
    raise exception 'Only administrators can change team leader activation';
  end if;

  if new.role = 'team_leader'::public.user_role
     and new.is_active
     and not exists (
       select 1
       from public.teams as t
       where t.leader_id = new.id
         and t.is_active
     ) then
    raise exception 'An active team leader must be assigned to an active team';
  end if;

  return new;
end
$$;

create policy "Admins can activate team leader profiles"
on public.profiles for update to authenticated
using ((select private.is_admin()) and role = 'team_leader'::public.user_role)
with check ((select private.is_admin()) and role = 'team_leader'::public.user_role);

create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  full_name text not null,
  student_id text not null,
  email text,
  phone text,
  team_role text not null default '',
  is_active boolean not null default true,
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint team_members_name_not_blank check (length(trim(full_name)) > 0),
  constraint team_members_student_id_not_blank check (length(trim(student_id)) > 0),
  constraint team_members_unique_student_per_team unique (team_id, student_id)
);

create table public.room_resources (
  id uuid primary key default gen_random_uuid(),
  name_ar text not null,
  name_en text not null,
  location text not null default '',
  capacity integer,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint room_resources_name_ar_not_blank check (length(trim(name_ar)) > 0),
  constraint room_resources_name_en_not_blank check (length(trim(name_en)) > 0),
  constraint room_resources_capacity_positive check (capacity is null or capacity > 0),
  constraint room_resources_name_ar_unique unique (name_ar),
  constraint room_resources_name_en_unique unique (name_en)
);

create table public.room_bookings (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete restrict,
  room_id uuid not null references public.room_resources (id) on delete restrict,
  activity_id uuid references public.activities (id) on delete set null,
  requested_by uuid not null references public.profiles (id) on delete restrict,
  purpose text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  participants_count integer not null default 0,
  status text not null default 'pending'
    check (status in ('pending', 'under_review', 'approved', 'rejected', 'requires_modification', 'cancelled')),
  admin_comment text not null default '',
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint room_bookings_purpose_not_blank check (length(trim(purpose)) > 0),
  constraint room_bookings_end_after_start check (ends_at > starts_at),
  constraint room_bookings_participants_nonnegative check (participants_count >= 0),
  constraint room_bookings_no_conflicting_reservations
    exclude using gist (
      room_id with =,
      tstzrange(starts_at, ends_at, '[)') with &&
    )
    where (status in ('pending', 'under_review', 'approved'))
);

create or replace function private.validate_room_booking_capacity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  room_capacity integer;
begin
  select r.capacity
  into room_capacity
  from public.room_resources as r
  where r.id = new.room_id;

  if room_capacity is not null and new.participants_count > room_capacity then
    raise exception 'Expected attendance exceeds the room capacity'
      using errcode = '23514';
  end if;
  return new;
end
$$;

revoke all on function private.validate_room_booking_capacity() from public;

create table public.permit_requests (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete restrict,
  activity_id uuid references public.activities (id) on delete set null,
  requested_by uuid not null references public.profiles (id) on delete restrict,
  permit_type text not null,
  purpose text not null,
  needed_by date not null,
  attachment_path text unique,
  status text not null default 'pending'
    check (status in ('pending', 'under_review', 'approved', 'rejected', 'requires_modification', 'cancelled')),
  admin_comment text not null default '',
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint permit_requests_type_not_blank check (length(trim(permit_type)) > 0),
  constraint permit_requests_purpose_not_blank check (length(trim(purpose)) > 0)
);

create table public.monthly_report_submissions (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete restrict,
  report_month date not null,
  file_name text not null,
  file_path text not null unique,
  file_type text not null,
  file_size bigint not null,
  submitted_by uuid not null references public.profiles (id) on delete restrict,
  status text not null default 'pending'
    check (status in ('pending', 'under_review', 'approved', 'rejected', 'requires_modification')),
  admin_comment text not null default '',
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  submitted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint monthly_report_submissions_month_start check (extract(day from report_month) = 1),
  constraint monthly_report_submissions_file_size check (file_size between 1 and 26214400),
  constraint monthly_report_submissions_file_type check (
    file_type in (
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    )
  ),
  constraint monthly_report_submissions_team_month_unique unique (team_id, report_month)
);

create index team_members_team_active_idx on public.team_members (team_id, is_active, full_name);
create index room_bookings_team_start_idx on public.room_bookings (team_id, starts_at desc);
create index room_bookings_status_start_idx on public.room_bookings (status, starts_at);
create index permit_requests_team_created_idx on public.permit_requests (team_id, created_at desc);
create index permit_requests_status_needed_idx on public.permit_requests (status, needed_by);
create index monthly_report_submissions_team_month_idx on public.monthly_report_submissions (team_id, report_month desc);
create index monthly_report_submissions_status_month_idx on public.monthly_report_submissions (status, report_month desc);

create trigger team_members_set_updated_at before update on public.team_members
for each row execute function public.set_updated_at();
create trigger room_resources_set_updated_at before update on public.room_resources
for each row execute function public.set_updated_at();
create trigger room_bookings_set_updated_at before update on public.room_bookings
for each row execute function public.set_updated_at();
create trigger room_bookings_check_capacity
before insert or update of room_id, participants_count on public.room_bookings
for each row execute function private.validate_room_booking_capacity();
create trigger permit_requests_set_updated_at before update on public.permit_requests
for each row execute function public.set_updated_at();
create trigger monthly_report_submissions_set_updated_at before update on public.monthly_report_submissions
for each row execute function public.set_updated_at();

create trigger team_members_audit_log after insert or update or delete on public.team_members
for each row execute function private.log_activity_change();
create trigger room_resources_audit_log after insert or update or delete on public.room_resources
for each row execute function private.log_activity_change();
create trigger room_bookings_audit_log after insert or update or delete on public.room_bookings
for each row execute function private.log_activity_change();
create trigger permit_requests_audit_log after insert or update or delete on public.permit_requests
for each row execute function private.log_activity_change();
create trigger monthly_report_submissions_audit_log after insert or update or delete on public.monthly_report_submissions
for each row execute function private.log_activity_change();

alter table public.team_members enable row level security;
alter table public.room_resources enable row level security;
alter table public.room_bookings enable row level security;
alter table public.permit_requests enable row level security;
alter table public.monthly_report_submissions enable row level security;

create policy "Team members visible to assigned team and admins"
on public.team_members for select to authenticated
using ((select private.is_admin()) or (select private.is_team_leader_of(team_id)));
create policy "Team leaders manage their own roster"
on public.team_members for all to authenticated
using ((select private.is_team_leader_of(team_id)))
with check (
  (select private.is_team_leader_of(team_id))
  and created_by = (select auth.uid())
);
create policy "Admins manage team rosters"
on public.team_members for all to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));
grant select, insert, update, delete on public.team_members to authenticated;

create policy "Active rooms visible to authenticated users"
on public.room_resources for select to authenticated
using (is_active or (select private.is_admin()));
create policy "Admins manage room resources"
on public.room_resources for all to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));
grant select, insert, update, delete on public.room_resources to authenticated;

create policy "Bookings visible to assigned teams and admins"
on public.room_bookings for select to authenticated
using ((select private.is_admin()) or (select private.is_team_leader_of(team_id)));
create policy "Team leaders create booking requests"
on public.room_bookings for insert to authenticated
with check (
  requested_by = (select auth.uid())
  and status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
  and (select private.is_team_leader_of(team_id))
  and (
    activity_id is null
    or exists (
      select 1 from public.activities as a
      where a.id = activity_id and a.team_id = team_id
    )
  )
);
create policy "Team leaders edit unreviewed booking requests"
on public.room_bookings for update to authenticated
using (
  requested_by = (select auth.uid())
  and status in ('pending', 'requires_modification')
  and (select private.is_team_leader_of(team_id))
)
with check (
  requested_by = (select auth.uid())
  and status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
  and (select private.is_team_leader_of(team_id))
);
create policy "Admins manage booking requests"
on public.room_bookings for all to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));
grant select, insert, update, delete on public.room_bookings to authenticated;

create policy "Permits visible to assigned teams and admins"
on public.permit_requests for select to authenticated
using ((select private.is_admin()) or (select private.is_team_leader_of(team_id)));
create policy "Team leaders create permit requests"
on public.permit_requests for insert to authenticated
with check (
  requested_by = (select auth.uid())
  and status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
  and (select private.is_team_leader_of(team_id))
  and (
    activity_id is null
    or exists (
      select 1 from public.activities as a
      where a.id = activity_id and a.team_id = team_id
    )
  )
);
create policy "Admins manage permit requests"
on public.permit_requests for all to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));
grant select, insert, update, delete on public.permit_requests to authenticated;

create policy "Monthly submissions visible to assigned teams and admins"
on public.monthly_report_submissions for select to authenticated
using ((select private.is_admin()) or (select private.is_team_leader_of(team_id)));
create policy "Team leaders submit monthly reports"
on public.monthly_report_submissions for insert to authenticated
with check (
  submitted_by = (select auth.uid())
  and status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
  and (select private.is_team_leader_of(team_id))
);
create policy "Team leaders resubmit reports requiring changes"
on public.monthly_report_submissions for update to authenticated
using (
  submitted_by = (select auth.uid())
  and status = 'requires_modification'
  and (select private.is_team_leader_of(team_id))
)
with check (
  submitted_by = (select auth.uid())
  and status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
  and (select private.is_team_leader_of(team_id))
);
create policy "Admins manage monthly submissions"
on public.monthly_report_submissions for all to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));
grant select, insert, update, delete on public.monthly_report_submissions to authenticated;

create or replace function public.assign_team_leader(target_team_id uuid, target_profile_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  previous_leader_id uuid;
begin
  if not (select private.is_admin()) then
    raise exception 'Only administrators can assign team leaders';
  end if;

  select t.leader_id
  into previous_leader_id
  from public.teams as t
  where t.id = target_team_id
  for update;

  if not found then
    raise exception 'Team not found';
  end if;

  if target_profile_id is not null then
    if not exists (
      select 1 from public.profiles as p
      where p.id = target_profile_id
        and p.role = 'team_leader'::public.user_role
    ) then
      raise exception 'Selected profile is not a team leader';
    end if;

    if exists (
      select 1 from public.teams as t
      where t.leader_id = target_profile_id
        and t.id <> target_team_id
    ) then
      raise exception 'This team leader is already assigned to another team';
    end if;
  end if;

  update public.teams
  set leader_id = target_profile_id
  where id = target_team_id;

  if previous_leader_id is not null and previous_leader_id is distinct from target_profile_id then
    update public.profiles
    set is_active = false
    where id = previous_leader_id
      and role = 'team_leader'::public.user_role;
  end if;

  if target_profile_id is not null then
    update public.profiles
    set is_active = true
    where id = target_profile_id
      and role = 'team_leader'::public.user_role;
  end if;
end
$$;

revoke all on function public.assign_team_leader(uuid, uuid) from public;
grant execute on function public.assign_team_leader(uuid, uuid) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('monthly-submissions', 'monthly-submissions', false, 26214400, array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]),
  ('permit-documents', 'permit-documents', false, 10485760, array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Team leaders manage files for their own monthly reports"
on storage.objects for all to authenticated
using (
  bucket_id = 'monthly-submissions'
  and (storage.foldername(name))[2] = (select auth.uid())::text
  and exists (
    select 1 from public.teams as t
    where t.id::text = (storage.foldername(name))[1]
      and t.leader_id = (select auth.uid())
      and (select private.is_team_leader_of(t.id))
  )
)
with check (
  bucket_id = 'monthly-submissions'
  and (storage.foldername(name))[2] = (select auth.uid())::text
  and exists (
    select 1 from public.teams as t
    where t.id::text = (storage.foldername(name))[1]
      and t.leader_id = (select auth.uid())
      and (select private.is_team_leader_of(t.id))
  )
);
create policy "Admins manage monthly report submission files"
on storage.objects for all to authenticated
using (bucket_id = 'monthly-submissions' and (select private.is_admin()))
with check (bucket_id = 'monthly-submissions' and (select private.is_admin()));

create policy "Team leaders manage files for their own permit requests"
on storage.objects for all to authenticated
using (
  bucket_id = 'permit-documents'
  and (storage.foldername(name))[2] = (select auth.uid())::text
  and exists (
    select 1 from public.teams as t
    where t.id::text = (storage.foldername(name))[1]
      and t.leader_id = (select auth.uid())
      and (select private.is_team_leader_of(t.id))
  )
)
with check (
  bucket_id = 'permit-documents'
  and (storage.foldername(name))[2] = (select auth.uid())::text
  and exists (
    select 1 from public.teams as t
    where t.id::text = (storage.foldername(name))[1]
      and t.leader_id = (select auth.uid())
      and (select private.is_team_leader_of(t.id))
  )
);
create policy "Admins manage permit request files"
on storage.objects for all to authenticated
using (bucket_id = 'permit-documents' and (select private.is_admin()))
with check (bucket_id = 'permit-documents' and (select private.is_admin()));

alter publication supabase_realtime add table public.team_members;
alter publication supabase_realtime add table public.room_bookings;
alter publication supabase_realtime add table public.permit_requests;
alter publication supabase_realtime add table public.monthly_report_submissions;
