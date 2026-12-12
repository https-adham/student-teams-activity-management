create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create type public.user_role as enum ('super_admin', 'admin', 'team_leader');
create type public.activity_status as enum (
  'draft',
  'pending_review',
  'under_review',
  'approved',
  'rejected',
  'requires_modification'
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text not null,
  phone text,
  role public.user_role not null default 'team_leader',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_email_lowercase check (email = lower(email))
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name_ar text not null,
  name_en text not null,
  description text,
  logo_path text,
  category text,
  leader_id uuid unique references public.profiles (id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint teams_name_ar_not_blank check (length(trim(name_ar)) > 0),
  constraint teams_name_en_not_blank check (length(trim(name_en)) > 0)
);

create table public.activity_categories (
  id uuid primary key default gen_random_uuid(),
  name_ar text not null,
  name_en text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint activity_categories_name_ar_not_blank check (length(trim(name_ar)) > 0),
  constraint activity_categories_name_en_not_blank check (length(trim(name_en)) > 0),
  constraint activity_categories_name_ar_unique unique (name_ar),
  constraint activity_categories_name_en_unique unique (name_en)
);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete restrict,
  category_id uuid not null references public.activity_categories (id) on delete restrict,
  title text not null,
  description text not null,
  objectives text not null,
  activity_date date not null,
  location text not null,
  start_time time not null,
  end_time time not null,
  participants_count integer not null default 0,
  target_audience text not null,
  organizers text not null,
  outcomes text not null,
  achievements text not null default '',
  challenges text not null default '',
  recommendations text not null default '',
  additional_notes text not null default '',
  status public.activity_status not null default 'draft',
  submitted_by uuid not null references public.profiles (id) on delete restrict,
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint activities_title_not_blank check (length(trim(title)) > 0),
  constraint activities_location_not_blank check (length(trim(location)) > 0),
  constraint activities_participants_nonnegative check (participants_count >= 0),
  constraint activities_end_after_start check (end_time > start_time)
);

create table public.activity_attachments (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities (id) on delete cascade,
  file_name text not null,
  file_path text not null unique,
  file_type text not null,
  file_size bigint not null,
  uploaded_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint activity_attachments_size_limit check (file_size between 1 and 10485760),
  constraint activity_attachments_type_allowed check (
    file_type in (
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    )
  )
);

create table public.activity_reviews (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities (id) on delete cascade,
  reviewer_id uuid not null references public.profiles (id) on delete restrict,
  previous_status public.activity_status,
  new_status public.activity_status not null,
  comment text not null default '',
  created_at timestamptz not null default now()
);

create table public.activity_comments (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete restrict,
  comment text not null,
  is_administrative boolean not null default false,
  created_at timestamptz not null default now(),
  constraint activity_comments_not_blank check (length(trim(comment)) > 0)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  message text not null,
  type text not null,
  related_activity_id uuid references public.activities (id) on delete set null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.monthly_reports (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  report_type text not null check (report_type in ('monthly', 'annual', 'team', 'custom')),
  team_id uuid references public.teams (id) on delete set null,
  period_start date not null,
  period_end date not null,
  file_path text not null,
  generated_by uuid references public.profiles (id) on delete set null,
  generated_at timestamptz not null default now(),
  constraint monthly_reports_period_valid check (period_end >= period_start)
);

create table public.team_evaluations (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  evaluator_id uuid not null references public.profiles (id) on delete restrict,
  evaluation_period date not null,
  score numeric(5, 2) not null check (score between 0 and 100),
  criteria_scores jsonb not null default '{}'::jsonb,
  comments text not null default '',
  created_at timestamptz not null default now(),
  constraint team_evaluations_period_unique unique (team_id, evaluation_period)
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.system_settings (
  id uuid primary key default gen_random_uuid(),
  setting_key text not null unique,
  setting_value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table public.performance_criteria (
  id uuid primary key default gen_random_uuid(),
  name_ar text not null,
  name_en text not null,
  description text not null default '',
  weight numeric(5, 2) not null check (weight between 0 and 100),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index profiles_role_active_idx on public.profiles (role, is_active);
create index teams_active_name_idx on public.teams (is_active, name_ar);
create index activities_team_date_idx on public.activities (team_id, activity_date desc);
create index activities_status_date_idx on public.activities (status, submitted_at desc);
create index activities_category_date_idx on public.activities (category_id, activity_date desc);
create index activities_submitted_by_idx on public.activities (submitted_by);
create index activity_attachments_activity_idx on public.activity_attachments (activity_id);
create index activity_reviews_activity_created_idx on public.activity_reviews (activity_id, created_at desc);
create index activity_comments_activity_created_idx on public.activity_comments (activity_id, created_at desc);
create index notifications_user_read_created_idx on public.notifications (user_id, is_read, created_at desc);
create index monthly_reports_period_idx on public.monthly_reports (period_start, period_end);
create index team_evaluations_team_period_idx on public.team_evaluations (team_id, evaluation_period desc);
create index audit_logs_entity_created_idx on public.audit_logs (entity_type, entity_id, created_at desc);

create or replace function private.current_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles as p
  where p.id = (select auth.uid())
    and p.is_active
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.current_role() in ('admin'::public.user_role, 'super_admin'::public.user_role), false)
$$;

create or replace function private.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.current_role() = 'super_admin'::public.user_role, false)
$$;

create or replace function private.is_team_leader_of(target_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.teams as t
    join public.profiles as p on p.id = t.leader_id
    where t.id = target_team_id
      and t.is_active
      and p.id = (select auth.uid())
      and p.role = 'team_leader'::public.user_role
      and p.is_active
  )
$$;

grant execute on function private.current_role() to authenticated;
grant execute on function private.is_admin() to authenticated;
grant execute on function private.is_super_admin() to authenticated;
grant execute on function private.is_team_leader_of(uuid) to authenticated;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end
$$;

create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();
create trigger teams_set_updated_at before update on public.teams
for each row execute function public.set_updated_at();
create trigger activities_set_updated_at before update on public.activities
for each row execute function public.set_updated_at();
create trigger performance_criteria_set_updated_at before update on public.performance_criteria
for each row execute function public.set_updated_at();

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
       or new.is_active is distinct from old.is_active
     ) then
    raise exception 'Only a super administrator can change profile access or identity';
  end if;
  return new;
end
$$;

create trigger profiles_guard_update
before update on public.profiles
for each row execute function private.guard_profile_update();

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

create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.create_profile_for_auth_user();

create or replace function private.guard_activity_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.is_admin() then
    return new;
  end if;

  if not private.is_team_leader_of(old.team_id)
     or old.submitted_by is distinct from (select auth.uid()) then
    raise exception 'You may only update activities submitted by your team';
  end if;

  if old.status not in ('draft'::public.activity_status, 'requires_modification'::public.activity_status) then
    raise exception 'This activity is locked for editing';
  end if;

  if new.team_id is distinct from old.team_id
     or new.submitted_by is distinct from old.submitted_by
     or new.status not in ('draft'::public.activity_status, 'pending_review'::public.activity_status) then
    raise exception 'Invalid activity update';
  end if;

  return new;
end
$$;

create trigger activities_guard_update
before update on public.activities
for each row execute function private.guard_activity_update();

create or replace function private.create_activity_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  team_name text;
  notification_title text;
  notification_message text;
begin
  if tg_op = 'INSERT' then
    if new.status in ('pending_review'::public.activity_status, 'under_review'::public.activity_status) then
      insert into public.notifications (user_id, title, message, type, related_activity_id)
      select p.id, 'نشاط جديد للمراجعة', 'تم إرسال نشاط جديد من أحد الفرق الطلابية.', 'activity_submitted', new.id
      from public.profiles as p
      where p.role in ('admin'::public.user_role, 'super_admin'::public.user_role)
        and p.is_active;
    end if;
    return new;
  end if;

  if new.status is distinct from old.status then
    select t.name_ar into team_name from public.teams as t where t.id = new.team_id;
    notification_title := case new.status
      when 'approved'::public.activity_status then 'تم اعتماد النشاط'
      when 'rejected'::public.activity_status then 'تم رفض النشاط'
      when 'requires_modification'::public.activity_status then 'النشاط يحتاج إلى تعديل'
      when 'under_review'::public.activity_status then 'النشاط قيد المراجعة'
      else 'تم تحديث حالة النشاط'
    end;
    notification_message := 'تم تحديث حالة النشاط: ' || new.title;

    insert into public.notifications (user_id, title, message, type, related_activity_id)
    select t.leader_id, notification_title, notification_message, 'activity_status_changed', new.id
    from public.teams as t
    join public.profiles as p on p.id = t.leader_id
    where t.id = new.team_id
      and p.is_active;

    if new.status = 'pending_review'::public.activity_status then
      insert into public.notifications (user_id, title, message, type, related_activity_id)
      select p.id, 'إعادة إرسال نشاط للمراجعة', 'أعاد فريق ' || coalesce(team_name, 'طلابياً') || ' إرسال نشاط بعد التعديل: ' || new.title, 'activity_resubmitted', new.id
      from public.profiles as p
      where p.role in ('admin'::public.user_role, 'super_admin'::public.user_role)
        and p.is_active;
    end if;
  end if;

  return new;
end
$$;

create trigger activities_notify_after_insert
after insert on public.activities
for each row execute function private.create_activity_notifications();
create trigger activities_notify_after_status_update
after update of status on public.activities
for each row execute function private.create_activity_notifications();

create or replace function private.notify_activity_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_administrative then
    insert into public.notifications (user_id, title, message, type, related_activity_id)
    select t.leader_id, 'تعليق من إدارة الكلية', 'أضافت الإدارة تعليقاً على نشاطك: ' || a.title, 'activity_comment', a.id
    from public.activities as a
    join public.teams as t on t.id = a.team_id
    join public.profiles as p on p.id = t.leader_id
    where a.id = new.activity_id
      and p.is_active;
  else
    insert into public.notifications (user_id, title, message, type, related_activity_id)
    select p.id, 'تعليق جديد على نشاط', 'أضاف فريق طلابي تعليقاً على نشاط.', 'activity_comment', new.activity_id
    from public.profiles as p
    where p.role in ('admin'::public.user_role, 'super_admin'::public.user_role)
      and p.is_active;
  end if;
  return new;
end
$$;

create trigger activity_comments_notify
after insert on public.activity_comments
for each row execute function private.notify_activity_comment();

create or replace function public.review_activity(
  target_activity_id uuid,
  new_status public.activity_status,
  review_comment text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_status public.activity_status;
begin
  if not (select private.is_admin()) then
    raise exception 'Only faculty administrators can review activities';
  end if;
  if new_status = 'draft'::public.activity_status then
    raise exception 'An administrator cannot return an activity to draft';
  end if;
  if new_status in ('rejected'::public.activity_status, 'requires_modification'::public.activity_status)
     and length(trim(coalesce(review_comment, ''))) = 0 then
    raise exception 'A review comment is required for this decision';
  end if;

  select a.status into old_status
  from public.activities as a
  where a.id = target_activity_id
  for update;

  if not found then
    raise exception 'Activity not found';
  end if;

  update public.activities
  set status = new_status
  where id = target_activity_id;

  insert into public.activity_reviews (
    activity_id, reviewer_id, previous_status, new_status, comment
  )
  values (
    target_activity_id, (select auth.uid()), old_status, new_status, coalesce(review_comment, '')
  );
end
$$;

revoke all on function public.review_activity(uuid, public.activity_status, text) from public;
grant execute on function public.review_activity(uuid, public.activity_status, text) to authenticated;

create or replace function private.log_activity_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  row_data jsonb;
  entity_id_value uuid;
begin
  if tg_op = 'DELETE' then
    row_data := to_jsonb(old);
    entity_id_value := old.id;
  else
    row_data := to_jsonb(new);
    entity_id_value := new.id;
  end if;

  insert into public.audit_logs (user_id, action, entity_type, entity_id, details)
  values (
    (select auth.uid()),
    lower(tg_op),
    tg_table_name,
    entity_id_value,
    jsonb_build_object('record', row_data)
  );
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end
$$;

create trigger activities_audit_log
after insert or update or delete on public.activities
for each row execute function private.log_activity_change();
create trigger teams_audit_log
after insert or update or delete on public.teams
for each row execute function private.log_activity_change();

alter table public.profiles enable row level security;
alter table public.teams enable row level security;
alter table public.activity_categories enable row level security;
alter table public.activities enable row level security;
alter table public.activity_attachments enable row level security;
alter table public.activity_reviews enable row level security;
alter table public.activity_comments enable row level security;
alter table public.notifications enable row level security;
alter table public.monthly_reports enable row level security;
alter table public.team_evaluations enable row level security;
alter table public.audit_logs enable row level security;
alter table public.system_settings enable row level security;
alter table public.performance_criteria enable row level security;

create policy "Profiles readable by self and admins"
on public.profiles for select to authenticated
using (id = (select auth.uid()) or (select private.is_admin()));

create policy "Profiles manageable by super admins"
on public.profiles for all to authenticated
using ((select private.is_super_admin()))
with check ((select private.is_super_admin()));
create policy "Profiles editable by owner and super admins"
on public.profiles for update to authenticated
using (id = (select auth.uid()) or (select private.is_super_admin()))
with check (id = (select auth.uid()) or (select private.is_super_admin()));

revoke insert, update, delete on public.profiles from authenticated;
grant update on public.profiles to authenticated;

create policy "Teams readable by admins and assigned leaders"
on public.teams for select to authenticated
using ((select private.is_admin()) or leader_id = (select auth.uid()));
create policy "Teams managed by admins"
on public.teams for all to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));

create policy "Active categories readable by authenticated users"
on public.activity_categories for select to authenticated
using (is_active or (select private.is_admin()));
create policy "Categories managed by admins"
on public.activity_categories for all to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));

create policy "Activities readable by admins and owning team"
on public.activities for select to authenticated
using ((select private.is_admin()) or (select private.is_team_leader_of(team_id)));
create policy "Activities submitted by owning leaders"
on public.activities for insert to authenticated
with check (
  (
    (select private.is_team_leader_of(team_id))
    and submitted_by = (select auth.uid())
    and status in ('draft'::public.activity_status, 'pending_review'::public.activity_status)
  )
  or (select private.is_admin())
);
create policy "Activities editable by admins or leaders with unlocked submissions"
on public.activities for update to authenticated
using (
  (select private.is_admin())
  or (
    (select private.is_team_leader_of(team_id))
    and submitted_by = (select auth.uid())
    and status in ('draft'::public.activity_status, 'requires_modification'::public.activity_status)
  )
)
with check (
  (select private.is_admin())
  or (
    (select private.is_team_leader_of(team_id))
    and submitted_by = (select auth.uid())
    and status in ('draft'::public.activity_status, 'pending_review'::public.activity_status)
  )
);
create policy "Activities deleted by admins"
on public.activities for delete to authenticated
using ((select private.is_admin()));

create policy "Attachments readable by authorized teams"
on public.activity_attachments for select to authenticated
using (
  (select private.is_admin())
  or exists (
    select 1
    from public.activities as a
    where a.id = activity_id
      and (select private.is_team_leader_of(a.team_id))
  )
);
create policy "Attachments uploaded by owning teams"
on public.activity_attachments for insert to authenticated
with check (
  uploaded_by = (select auth.uid())
  and exists (
    select 1
    from public.activities as a
    where a.id = activity_id
      and (select private.is_team_leader_of(a.team_id))
      and a.submitted_by = (select auth.uid())
  )
);
create policy "Attachments managed by admins"
on public.activity_attachments for all to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));
create policy "Attachments removed by owning team before review"
on public.activity_attachments for delete to authenticated
using (
  exists (
    select 1
    from public.activities as a
    where a.id = activity_id
      and (select private.is_team_leader_of(a.team_id))
      and a.submitted_by = (select auth.uid())
      and a.status in ('draft'::public.activity_status, 'requires_modification'::public.activity_status)
  )
);
create policy "Attachments replaced by owning team before review"
on public.activity_attachments for update to authenticated
using (
  exists (
    select 1
    from public.activities as a
    where a.id = activity_id
      and (select private.is_team_leader_of(a.team_id))
      and a.submitted_by = (select auth.uid())
      and a.status in ('draft'::public.activity_status, 'requires_modification'::public.activity_status)
  )
)
with check (
  uploaded_by = (select auth.uid())
  and exists (
    select 1
    from public.activities as a
    where a.id = activity_id
      and (select private.is_team_leader_of(a.team_id))
      and a.submitted_by = (select auth.uid())
      and a.status in ('draft'::public.activity_status, 'requires_modification'::public.activity_status)
  )
);

create policy "Activity reviews readable by admins and owning teams"
on public.activity_reviews for select to authenticated
using (
  (select private.is_admin())
  or exists (
    select 1
    from public.activities as a
    where a.id = activity_id
      and (select private.is_team_leader_of(a.team_id))
  )
);
create policy "Reviews recorded by admins"
on public.activity_reviews for insert to authenticated
with check (
  (select private.is_admin())
  and reviewer_id = (select auth.uid())
);

create policy "Activity comments readable by admins and owning teams"
on public.activity_comments for select to authenticated
using (
  (select private.is_admin())
  or exists (
    select 1
    from public.activities as a
    where a.id = activity_id
      and (select private.is_team_leader_of(a.team_id))
  )
);
create policy "Admins can add administrative comments"
on public.activity_comments for insert to authenticated
with check (
  (select private.is_admin())
  and user_id = (select auth.uid())
  and is_administrative
);
create policy "Leaders can add comments to own activities"
on public.activity_comments for insert to authenticated
with check (
  user_id = (select auth.uid())
  and not is_administrative
  and exists (
    select 1
    from public.activities as a
    where a.id = activity_id
      and (select private.is_team_leader_of(a.team_id))
      and a.submitted_by = (select auth.uid())
  )
);

create policy "Notifications readable by recipient"
on public.notifications for select to authenticated
using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy "Notifications marked read by recipient"
on public.notifications for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));
revoke update on public.notifications from authenticated;
grant update (is_read) on public.notifications to authenticated;

create policy "Reports readable by admins and owning teams"
on public.monthly_reports for select to authenticated
using (
  (select private.is_admin())
  or (team_id is not null and (select private.is_team_leader_of(team_id)))
);
create policy "Reports managed by admins"
on public.monthly_reports for all to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));

create policy "Evaluations readable by admins and owning teams"
on public.team_evaluations for select to authenticated
using ((select private.is_admin()) or (select private.is_team_leader_of(team_id)));
create policy "Evaluations managed by admins"
on public.team_evaluations for all to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));

create policy "Audit logs readable by admins"
on public.audit_logs for select to authenticated
using ((select private.is_admin()));

create policy "System settings readable by admins"
on public.system_settings for select to authenticated
using ((select private.is_admin()));
create policy "System settings managed by super admins"
on public.system_settings for all to authenticated
using ((select private.is_super_admin()))
with check ((select private.is_super_admin()));

create policy "Performance criteria readable by authenticated users"
on public.performance_criteria for select to authenticated
using (is_active or (select private.is_admin()));
create policy "Performance criteria managed by admins"
on public.performance_criteria for all to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));

grant select on public.profiles, public.teams, public.activity_categories,
  public.activities, public.activity_attachments, public.activity_reviews,
  public.activity_comments, public.notifications, public.monthly_reports,
  public.team_evaluations, public.audit_logs, public.system_settings,
  public.performance_criteria to authenticated;
grant insert, update, delete on public.teams, public.activity_categories to authenticated;
grant insert, update, delete on public.activities to authenticated;
grant insert, delete on public.activity_attachments to authenticated;
grant insert on public.activity_comments to authenticated;
grant update (is_read) on public.notifications to authenticated;
grant insert, update, delete on public.monthly_reports, public.team_evaluations,
  public.system_settings, public.performance_criteria to authenticated;

insert into public.activity_categories (name_ar, name_en) values
  ('ورش العمل', 'Workshops'),
  ('الدورات التدريبية', 'Training sessions'),
  ('المسابقات', 'Competitions'),
  ('المؤتمرات', 'Conferences'),
  ('الفعاليات', 'Events'),
  ('الأنشطة التطوعية', 'Volunteering'),
  ('خدمة المجتمع', 'Community service'),
  ('الأنشطة العلمية', 'Scientific activities'),
  ('المشروعات التقنية', 'Technical projects'),
  ('حملات التوعية', 'Awareness campaigns'),
  ('أخرى', 'Other')
on conflict do nothing;

insert into public.performance_criteria (name_ar, name_en, description, weight) values
  ('جودة الأنشطة', 'Activity quality', 'جودة التخطيط والتنفيذ والتوثيق', 25),
  ('مشاركة الطلاب', 'Student participation', 'حجم المشاركة ومدى تنوعها', 20),
  ('الإنجاز والأثر', 'Achievement and impact', 'الأثر التعليمي والمجتمعي للأنشطة', 25),
  ('الاستمرارية', 'Consistency', 'الاستمرارية والالتزام بالخطة', 15),
  ('الابتكار', 'Innovation', 'الإبداع وتجربة أفكار جديدة', 15);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('activity-images', 'activity-images', false, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('activity-documents', 'activity-documents', false, 10485760, array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]),
  ('team-logos', 'team-logos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('report-files', 'report-files', false, 52428800, array['application/pdf', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Activity files readable by authorized team"
on storage.objects for select to authenticated
using (
  bucket_id in ('activity-images', 'activity-documents')
  and (
    (select private.is_admin())
    or (
      (storage.foldername(name))[1] is not null
      and (storage.foldername(name))[2] is not null
      and exists (
        select 1
        from public.activities as a
        where a.id::text = (storage.foldername(name))[2]
          and a.team_id::text = (storage.foldername(name))[1]
          and (select private.is_team_leader_of(a.team_id))
      )
    )
  )
);

create policy "Team leaders upload files only to own activity folder"
on storage.objects for insert to authenticated
with check (
  bucket_id in ('activity-images', 'activity-documents')
  and (storage.foldername(name))[1] is not null
  and (storage.foldername(name))[2] is not null
  and exists (
    select 1
    from public.activities as a
    where a.id::text = (storage.foldername(name))[2]
      and a.team_id::text = (storage.foldername(name))[1]
      and a.submitted_by = (select auth.uid())
      and (select private.is_team_leader_of(a.team_id))
  )
);
create policy "Leaders manage files for unlocked activities"
on storage.objects for update to authenticated
using (
  bucket_id in ('activity-images', 'activity-documents')
  and (storage.foldername(name))[1] is not null
  and (storage.foldername(name))[2] is not null
  and exists (
    select 1
    from public.activities as a
    where a.id::text = (storage.foldername(name))[2]
      and a.team_id::text = (storage.foldername(name))[1]
      and a.submitted_by = (select auth.uid())
      and a.status in ('draft'::public.activity_status, 'requires_modification'::public.activity_status)
      and (select private.is_team_leader_of(a.team_id))
  )
)
with check (
  bucket_id in ('activity-images', 'activity-documents')
  and (storage.foldername(name))[1] is not null
  and (storage.foldername(name))[2] is not null
  and exists (
    select 1
    from public.activities as a
    where a.id::text = (storage.foldername(name))[2]
      and a.team_id::text = (storage.foldername(name))[1]
      and a.submitted_by = (select auth.uid())
      and a.status in ('draft'::public.activity_status, 'requires_modification'::public.activity_status)
      and (select private.is_team_leader_of(a.team_id))
  )
);
create policy "Leaders delete files for unlocked activities"
on storage.objects for delete to authenticated
using (
  bucket_id in ('activity-images', 'activity-documents')
  and (storage.foldername(name))[1] is not null
  and (storage.foldername(name))[2] is not null
  and exists (
    select 1
    from public.activities as a
    where a.id::text = (storage.foldername(name))[2]
      and a.team_id::text = (storage.foldername(name))[1]
      and a.submitted_by = (select auth.uid())
      and a.status in ('draft'::public.activity_status, 'requires_modification'::public.activity_status)
      and (select private.is_team_leader_of(a.team_id))
  )
);

create policy "Admins manage activity files"
on storage.objects for all to authenticated
using (
  bucket_id in ('activity-images', 'activity-documents')
  and (select private.is_admin())
)
with check (
  bucket_id in ('activity-images', 'activity-documents')
  and (select private.is_admin())
);

create policy "Team logos readable by assigned team and admins"
on storage.objects for select to authenticated
using (
  bucket_id = 'team-logos'
  and (
    (select private.is_admin())
    or exists (
      select 1
      from public.teams as t
      where t.id::text = (storage.foldername(name))[1]
        and t.leader_id = (select auth.uid())
    )
  )
);
create policy "Admins manage team logos"
on storage.objects for all to authenticated
using (bucket_id = 'team-logos' and (select private.is_admin()))
with check (bucket_id = 'team-logos' and (select private.is_admin()));

create policy "Reports readable by admins"
on storage.objects for select to authenticated
using (
  bucket_id = 'report-files'
  and (
    (select private.is_admin())
    or exists (
      select 1
      from public.monthly_reports as r
      where r.file_path = name
        and r.team_id is not null
        and (select private.is_team_leader_of(r.team_id))
    )
  )
);
create policy "Admins manage report files"
on storage.objects for all to authenticated
using (bucket_id = 'report-files' and (select private.is_admin()))
with check (bucket_id = 'report-files' and (select private.is_admin()));

alter publication supabase_realtime add table public.notifications;
alter publication supabase_realtime add table public.activities;
