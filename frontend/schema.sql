begin;

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  role text not null default 'member'
    check (lower(role) in ('member', 'leader', 'admin', 'founder', 'developer')),
  created_at timestamptz not null default now()
);

create table if not exists public.club_applications (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references public.profiles(id) on delete cascade,
  proposed_name text not null,
  club_purpose text not null,
  proposed_description text not null,
  proposed_leader text not null default 'none',
  status text not null default 'pending'
    check (lower(status) in ('pending', 'approved', 'rejected', 'accepted')),
  created_at timestamptz not null default now()
);

create table if not exists public.club_details (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null unique references public.club_applications(id) on delete cascade,
  category text not null default 'General',
  meeting_time text not null default 'TBD',
  location text not null default 'TBD',
  updated_at timestamptz not null default now()
);

create table if not exists public.club_members (
  club_id uuid not null references public.club_applications(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member'
    check (lower(role) in ('member', 'leader')),
  joined_at timestamptz not null default now(),
  primary key (club_id, user_id)
);

create table if not exists public.club_announcements (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.club_applications(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  content text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.club_messages (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.club_applications(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (length(trim(body)) > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.user_settings (
  id uuid primary key references public.profiles(id) on delete cascade,
  color_palette text not null default 'default',
  visual_theme text not null default 'default',
  font_scale numeric not null default 1.0
    check (font_scale between 0.6 and 1.5),
  push_enabled boolean not null default false,
  push_subscription text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_club_applications_applicant
  on public.club_applications (applicant_id);

create index if not exists idx_club_applications_status
  on public.club_applications (lower(status));

create index if not exists idx_club_applications_created_at
  on public.club_applications (created_at desc);

create index if not exists idx_club_members_user
  on public.club_members (user_id);

create index if not exists idx_club_announcements_club_created
  on public.club_announcements (club_id, created_at desc);

create index if not exists idx_club_messages_club_created
  on public.club_messages (club_id, created_at asc);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and lower(coalesce(role, 'member')) in ('admin', 'founder', 'developer')
  );
$$;

create or replace function public.is_club_approved(target_club_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.club_applications
    where id = target_club_id
      and lower(status) in ('approved', 'accepted')
  );
$$;

create or replace function public.is_club_member(target_club_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.club_members
    where club_id = target_club_id
      and user_id = auth.uid()
  );
$$;

create or replace function public.is_club_leader(target_club_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.club_members
    where club_id = target_club_id
      and user_id = auth.uid()
      and lower(role) = 'leader'
  );
$$;

create or replace function public.can_view_club(target_club_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_club_approved(target_club_id)
      or public.is_club_member(target_club_id)
      or public.is_admin()
      or exists (
        select 1
        from public.club_applications
        where id = target_club_id
          and applicant_id = auth.uid()
      );
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_club_details_updated_at on public.club_details;
create trigger set_club_details_updated_at
before update on public.club_details
for each row execute function public.set_updated_at();

drop trigger if exists set_user_settings_updated_at on public.user_settings;
create trigger set_user_settings_updated_at
before update on public.user_settings
for each row execute function public.set_updated_at();

create or replace function public.protect_membership_keys()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.club_id is distinct from old.club_id
     or new.user_id is distinct from old.user_id then
    raise exception 'club_id and user_id cannot be changed';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_club_membership_keys on public.club_members;
create trigger protect_club_membership_keys
before update on public.club_members
for each row execute function public.protect_membership_keys();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username, role)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data->>'username', ''),
      split_part(coalesce(new.email, new.id::text), '@', 1) || '_' || substr(new.id::text, 1, 6)
    ),
    'member'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.handle_application_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if lower(new.status) in ('approved', 'accepted') then
    if tg_op = 'INSERT' or lower(old.status) is distinct from lower(new.status) then
      insert into public.club_details (club_id)
      values (new.id)
      on conflict (club_id) do nothing;

      if new.proposed_leader = 'You' then
        insert into public.club_members (club_id, user_id, role)
        values (new.id, new.applicant_id, 'leader')
        on conflict (club_id, user_id) do update set role = 'leader';
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists on_application_status on public.club_applications;
create trigger on_application_status
after insert or update of status on public.club_applications
for each row execute function public.handle_application_status();

insert into public.club_details (club_id)
select id
from public.club_applications
where lower(status) in ('approved', 'accepted')
on conflict (club_id) do nothing;

insert into public.club_members (club_id, user_id, role)
select id, applicant_id, 'leader'
from public.club_applications
where lower(status) in ('approved', 'accepted')
  and proposed_leader = 'You'
on conflict (club_id, user_id) do update set role = 'leader';

alter table public.profiles enable row level security;
alter table public.club_applications enable row level security;
alter table public.club_details enable row level security;
alter table public.club_members enable row level security;
alter table public.club_announcements enable row level security;
alter table public.club_messages enable row level security;
alter table public.user_settings enable row level security;

drop policy if exists "profiles_select_all" on public.profiles;
create policy "profiles_select_all"
on public.profiles for select
using (true);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
on public.profiles for insert
with check (
  auth.uid() = id
  and lower(role) = 'member'
);

drop policy if exists "profiles_update_admin" on public.profiles;
create policy "profiles_update_admin"
on public.profiles for update
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "profiles_delete_admin" on public.profiles;
create policy "profiles_delete_admin"
on public.profiles for delete
using (public.is_admin());

drop policy if exists "applications_select" on public.club_applications;
create policy "applications_select"
on public.club_applications for select
using (
  auth.uid() = applicant_id
  or public.is_admin()
  or lower(status) in ('approved', 'accepted')
  or public.is_club_member(id)
);

drop policy if exists "applications_insert_own" on public.club_applications;
create policy "applications_insert_own"
on public.club_applications for insert
with check (
  auth.uid() = applicant_id
  and lower(status) = 'pending'
);

drop policy if exists "applications_update_admin" on public.club_applications;
create policy "applications_update_admin"
on public.club_applications for update
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "applications_delete_own" on public.club_applications;
create policy "applications_delete_own"
on public.club_applications for delete
using (auth.uid() = applicant_id or public.is_admin());

drop policy if exists "details_select" on public.club_details;
create policy "details_select"
on public.club_details for select
using (public.can_view_club(club_id));

drop policy if exists "details_insert_leader" on public.club_details;
create policy "details_insert_leader"
on public.club_details for insert
with check (public.is_club_leader(club_id) or public.is_admin());

drop policy if exists "details_update_leader" on public.club_details;
create policy "details_update_leader"
on public.club_details for update
using (public.is_club_leader(club_id) or public.is_admin())
with check (public.is_club_leader(club_id) or public.is_admin());

drop policy if exists "details_delete_admin" on public.club_details;
create policy "details_delete_admin"
on public.club_details for delete
using (public.is_admin());

drop policy if exists "members_select" on public.club_members;
create policy "members_select"
on public.club_members for select
using (public.can_view_club(club_id));

drop policy if exists "members_insert_self" on public.club_members;
create policy "members_insert_self"
on public.club_members for insert
with check (
  (
    auth.uid() = user_id
    and lower(role) = 'member'
    and public.is_club_approved(club_id)
  )
  or public.is_admin()
);

drop policy if exists "members_update_leader" on public.club_members;
create policy "members_update_leader"
on public.club_members for update
using (public.is_club_leader(club_id) or public.is_admin())
with check (public.is_club_leader(club_id) or public.is_admin());

drop policy if exists "members_delete_self_or_leader" on public.club_members;
create policy "members_delete_self_or_leader"
on public.club_members for delete
using (
  auth.uid() = user_id
  or public.is_club_leader(club_id)
  or public.is_admin()
);

drop policy if exists "announcements_select" on public.club_announcements;
create policy "announcements_select"
on public.club_announcements for select
using (public.can_view_club(club_id));

drop policy if exists "announcements_insert_leader" on public.club_announcements;
create policy "announcements_insert_leader"
on public.club_announcements for insert
with check (
  auth.uid() = author_id
  and (public.is_club_leader(club_id) or public.is_admin())
);

drop policy if exists "announcements_delete_leader_or_author" on public.club_announcements;
create policy "announcements_delete_leader_or_author"
on public.club_announcements for delete
using (
  public.is_club_leader(club_id)
  or auth.uid() = author_id
  or public.is_admin()
);

drop policy if exists "messages_select_member" on public.club_messages;
create policy "messages_select_member"
on public.club_messages for select
using (public.is_club_member(club_id) or public.is_admin());

drop policy if exists "messages_insert_member" on public.club_messages;
create policy "messages_insert_member"
on public.club_messages for insert
with check (
  auth.uid() = author_id
  and (public.is_club_member(club_id) or public.is_admin())
);

drop policy if exists "settings_select_own" on public.user_settings;
create policy "settings_select_own"
on public.user_settings for select
using (auth.uid() = id);

drop policy if exists "settings_insert_own" on public.user_settings;
create policy "settings_insert_own"
on public.user_settings for insert
with check (auth.uid() = id);

drop policy if exists "settings_update_own" on public.user_settings;
create policy "settings_update_own"
on public.user_settings for update
using (auth.uid() = id)
with check (auth.uid() = id);

drop policy if exists "settings_delete_own" on public.user_settings;
create policy "settings_delete_own"
on public.user_settings for delete
using (auth.uid() = id);

grant usage on schema public to anon, authenticated;

grant select on all tables in schema public to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;

grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_club_approved(uuid) to anon, authenticated;
grant execute on function public.is_club_member(uuid) to anon, authenticated;
grant execute on function public.is_club_leader(uuid) to anon, authenticated;
grant execute on function public.can_view_club(uuid) to anon, authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) then
    execute 'create publication supabase_realtime';
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'club_messages'
  ) then
    execute 'alter publication supabase_realtime add table public.club_messages';
  end if;
end $$;

notify pgrst, 'reload schema';

commit;
