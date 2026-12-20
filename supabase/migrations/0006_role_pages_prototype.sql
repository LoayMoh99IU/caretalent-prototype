-- Role-page prototype (/, /nurse, /recruiter): applications, status changes and
-- page approvals are saved here so the nurse and recruiter views work across devices.
-- The browser never touches these tables directly. Every read and write goes through
-- the functions below, and no function returns an applicant's email, phone or license.

create table public.proto_applications (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  name        text not null check (char_length(name) between 1 and 120),
  email       text check (email is null or char_length(email) <= 200),
  phone       text check (phone is null or char_length(phone) <= 40),
  license     text check (license is null or char_length(license) <= 60),
  resume_name text check (resume_name is null or char_length(resume_name) <= 200),
  role        text not null check (role in ('icu-night-rn', 'ed-rn', 'med-surg-night-rn')),
  source      text not null check (source in ('Indeed', 'LinkedIn', 'PracticeLink', 'Careers site', 'Unknown source')),
  fit         text not null check (fit in ('passed', 'flagged')),
  flags       text[] not null default '{}',
  status      text not null default 'received' check (status in ('received', 'qualified', 'interview', 'rejected', 'hired')),
  is_sample   boolean not null default false,
  seed_status text,
  seed_days   int
);

create table public.proto_status_events (
  id             bigint generated always as identity primary key,
  application_id uuid not null references public.proto_applications(id) on delete cascade,
  from_status    text not null,
  to_status      text not null,
  at             timestamptz not null default now()
);

create table public.proto_page_reviews (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  role       text not null check (role in ('icu-night-rn', 'ed-rn', 'med-surg-night-rn')),
  items      jsonb not null,
  note       text check (note is null or char_length(note) <= 1000)
);

alter table public.proto_applications  enable row level security;
alter table public.proto_status_events enable row level security;
alter table public.proto_page_reviews  enable row level security;
revoke all on public.proto_applications, public.proto_status_events, public.proto_page_reviews from anon, authenticated;
-- No policies: only the security definer functions below can read or write.

create or replace function public.proto_apply(
  p_name text, p_email text, p_phone text, p_license text, p_resume_name text,
  p_role text, p_source text, p_flags text[]
) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if coalesce(trim(p_name), '') = '' then raise exception 'name is required'; end if;
  if p_email is null or p_email !~ '^\S+@\S+\.\S+$' then raise exception 'a valid email is required'; end if;
  if coalesce(array_length(p_flags, 1), 0) > 6 then raise exception 'too many flags'; end if;
  if exists (select 1 from unnest(coalesce(p_flags, '{}')) f where char_length(f) > 160) then raise exception 'flag too long'; end if;
  if (select count(*) from proto_applications where not is_sample) >= 2000 then raise exception 'demo is full'; end if;
  insert into proto_applications (name, email, phone, license, resume_name, role, source, fit, flags)
  values (trim(p_name), trim(p_email), nullif(trim(p_phone), ''), nullif(trim(p_license), ''), nullif(trim(p_resume_name), ''),
          p_role, p_source, case when coalesce(array_length(p_flags, 1), 0) > 0 then 'flagged' else 'passed' end, coalesce(p_flags, '{}'))
  returning id into v_id;
  return v_id;
end $$;

-- Recruiter list: sample applicants plus the 100 newest real ones. No contact details.
create or replace function public.proto_list_applications()
returns table (id uuid, name text, role text, source text, fit text, flags text[], status text, is_sample boolean, created_at timestamptz, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  (select a.id, a.name, a.role, a.source, a.fit, a.flags, a.status, a.is_sample, a.created_at, a.updated_at
     from proto_applications a where not a.is_sample order by a.created_at desc limit 100)
  union all
  (select a.id, a.name, a.role, a.source, a.fit, a.flags, a.status, a.is_sample, a.created_at, a.updated_at
     from proto_applications a where a.is_sample order by a.seed_days, a.name)
$$;

-- Nurse status page: one application by its id (the id is the private link).
create or replace function public.proto_get_application(p_id uuid)
returns table (id uuid, name text, role text, source text, fit text, flags text[], status text, is_sample boolean, created_at timestamptz, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select a.id, a.name, a.role, a.source, a.fit, a.flags, a.status, a.is_sample, a.created_at, a.updated_at
    from proto_applications a where a.id = p_id
$$;

create or replace function public.proto_set_status(p_id uuid, p_to text)
returns text
language plpgsql security definer set search_path = public as $$
declare v_from text;
begin
  select status into v_from from proto_applications where id = p_id for update;
  if v_from is null then raise exception 'application not found'; end if;
  if v_from = p_to then return v_from; end if;
  if not (
       (v_from = 'received'  and p_to in ('qualified', 'interview', 'rejected'))
    or (v_from = 'qualified' and p_to in ('interview', 'rejected', 'hired'))
    or (v_from = 'interview' and p_to in ('hired', 'rejected'))
    -- undo of a "not moving forward" within the prototype's 10-second window
    or (v_from = 'rejected'  and p_to in ('received', 'qualified', 'interview')
        and (select max(at) from proto_status_events where application_id = p_id) > now() - interval '30 seconds')
  ) then raise exception 'cannot move from % to %', v_from, p_to; end if;
  update proto_applications set status = p_to, updated_at = now() where id = p_id;
  insert into proto_status_events (application_id, from_status, to_status) values (p_id, v_from, p_to);
  return p_to;
end $$;

create or replace function public.proto_save_review(p_role text, p_items jsonb, p_note text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 10 or pg_column_size(p_items) > 8000 then
    raise exception 'invalid items';
  end if;
  if (select count(*) from proto_page_reviews) >= 2000 then raise exception 'demo is full'; end if;
  insert into proto_page_reviews (role, items, note) values (p_role, p_items, nullif(trim(p_note), '')) returning id into v_id;
  return v_id;
end $$;

-- Dashboard: real (non-sample) applications per role and board, added to the sample month.
create or replace function public.proto_dashboard_counts()
returns table (role text, source text, applicants bigint, qualified bigint)
language sql stable security definer set search_path = public as $$
  select a.role, a.source, count(*), count(*) filter (where a.status in ('qualified', 'interview', 'hired'))
    from proto_applications a where not a.is_sample group by a.role, a.source
$$;

-- "Reset this demo": puts the sample applicants back as they started. Real applications stay.
create or replace function public.proto_reset_samples()
returns void
language sql security definer set search_path = public as $$
  update proto_applications set status = seed_status, updated_at = now() - make_interval(days => seed_days)
   where is_sample and (status is distinct from seed_status);
$$;

revoke all on function public.proto_apply(text, text, text, text, text, text, text, text[]) from public;
revoke all on function public.proto_list_applications() from public;
revoke all on function public.proto_get_application(uuid) from public;
revoke all on function public.proto_set_status(uuid, text) from public;
revoke all on function public.proto_save_review(text, jsonb, text) from public;
revoke all on function public.proto_dashboard_counts() from public;
revoke all on function public.proto_reset_samples() from public;
grant execute on function public.proto_apply(text, text, text, text, text, text, text, text[]) to anon, authenticated;
grant execute on function public.proto_list_applications() to anon, authenticated;
grant execute on function public.proto_get_application(uuid) to anon, authenticated;
grant execute on function public.proto_set_status(uuid, text) to anon, authenticated;
grant execute on function public.proto_save_review(text, jsonb, text) to anon, authenticated;
grant execute on function public.proto_dashboard_counts() to anon, authenticated;
grant execute on function public.proto_reset_samples() to anon, authenticated;

insert into public.proto_applications (name, role, source, fit, flags, status, is_sample, seed_status, seed_days, updated_at) values
  ('Jordan Ellis', 'icu-night-rn',      'PracticeLink', 'passed',  '{}',              'received',  true, 'received',  1, now() - interval '1 day'),
  ('Priya Raman',  'icu-night-rn',      'Indeed',       'flagged', '{"No ACLS yet"}', 'received',  true, 'received',  2, now() - interval '2 days'),
  ('Marcus Webb',  'icu-night-rn',      'Careers site', 'passed',  '{}',              'qualified', true, 'qualified', 0, now()),
  ('Ana Torres',   'ed-rn',             'Indeed',       'passed',  '{}',              'interview', true, 'interview', 3, now() - interval '3 days'),
  ('Sam Okafor',   'med-surg-night-rn', 'Indeed',       'flagged', '{"Days only"}',   'received',  true, 'received',  6, now() - interval '6 days');
