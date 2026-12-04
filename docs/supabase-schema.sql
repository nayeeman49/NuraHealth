-- Nura Health database schema v1 (Supabase project: gp-screening-ai, London)
-- Run once in Supabase → SQL Editor. Replaces the hackathon v0 tables.

-- Remove the hackathon v0 schema and its open "demo" policies
drop table if exists public.gp_responses, public.appointments, public.submission_media, public.submissions, public.patients cascade;
drop policy if exists "demo read media" on storage.objects;
drop policy if exists "demo upload media" on storage.objects;

-- updated_at helper
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end; $$;

-- Patients: one row per person (id = app's patient key, e.g. "sarah-ahmed-29")
create table public.patients (
  id            text primary key,
  full_name     text,
  age           text,
  sex           text,
  dob           date,
  nhs_number    text,
  phone         text,
  email         text,
  language      text,
  location      text,
  data          jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Cases: one row per check-in with Steve (id = "FL-1234")
create table public.cases (
  id                    text primary key,
  patient_id            text references public.patients(id) on update cascade on delete set null,
  status                text,
  demo                  boolean not null default false,
  urgency               text,
  red_flag_probability  numeric,
  specialty             text,
  chief_complaint       text,
  assigned_to           text,
  data                  jsonb not null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index cases_patient_idx on public.cases(patient_id);
create index cases_status_idx on public.cases(status);
create index cases_created_idx on public.cases(created_at desc);

-- Appointments
create table public.appointments (
  id           text primary key,
  patient_id   text not null references public.patients(id) on update cascade on delete cascade,
  case_id      text,
  starts_at    timestamptz,
  mode         text,
  duration_min integer,
  reason       text,
  notes        text,
  status       text,
  booked_by    text,
  data         jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index appointments_patient_idx on public.appointments(patient_id);
create index appointments_starts_idx on public.appointments(starts_at);

-- Media: photos/videos patients send (files live in the private firstlook-media bucket)
create table public.media (
  id            text primary key,
  case_id       text not null references public.cases(id) on delete cascade,
  kind          text,
  body_part     text,
  note          text,
  local_url     text,
  storage_path  text,
  created_at    timestamptz not null default now()
);
create index media_case_idx on public.media(case_id);

-- Messages: replies from the doctor to the patient (text/audio/video)
create table public.messages (
  id          text primary key,
  case_id     text not null references public.cases(id) on delete cascade,
  kind        text,
  status      text,
  language    text,
  body        text,
  audio_url   text,
  video_url   text,
  data        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index messages_case_idx on public.messages(case_id);

-- Practice staff
create table public.staff (
  id          text primary key,
  name        text,
  role        text,
  team        text,
  active      boolean not null default true,
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

-- Settings (doctor profile etc.)
create table public.settings (
  key         text primary key,
  value       jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

create trigger patients_updated     before update on public.patients     for each row execute function public.set_updated_at();
create trigger cases_updated        before update on public.cases        for each row execute function public.set_updated_at();
create trigger appointments_updated before update on public.appointments for each row execute function public.set_updated_at();
create trigger staff_updated        before update on public.staff        for each row execute function public.set_updated_at();
create trigger settings_updated     before update on public.settings     for each row execute function public.set_updated_at();

-- Lock everything down: RLS on, no policies. Only the Nura Health server (secret key) can read patient data.
alter table public.patients     enable row level security;
alter table public.cases        enable row level security;
alter table public.appointments enable row level security;
alter table public.media        enable row level security;
alter table public.messages     enable row level security;
alter table public.staff        enable row level security;
alter table public.settings     enable row level security;
revoke all on public.patients, public.cases, public.appointments, public.media, public.messages, public.staff, public.settings from anon, authenticated;

-- Private bucket for patient photos/videos and reply media (50 MB per file)
insert into storage.buckets (id, name, public, file_size_limit)
values ('firstlook-media', 'firstlook-media', false, 52428800)
on conflict (id) do update set public = false;
