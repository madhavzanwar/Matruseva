-- Doctor prescriptions (Rx) and the clinic's medicine library used for type-ahead.
--
-- A prescription stores its medicine rows as a JSON array so one insert saves the
-- whole Rx atomically. Schedules, food timing, medicine forms and instructions are
-- stored as language-neutral codes, so the same Rx prints in English, Hindi or
-- Marathi. Medicine names and custom text are kept exactly as the doctor typed.

create table public.prescriptions (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id),
  patient_id uuid not null references public.patients(id),
  prescribed_by uuid not null references public.profiles(id),
  prescribed_on date not null default (now() at time zone 'Asia/Kolkata')::date,
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 30),
  instructions text[] not null default '{}' check (cardinality(instructions) <= 30),
  tests text[] not null default '{}' check (cardinality(tests) <= 40),
  notes text check (length(notes) <= 2000),
  language text not null default 'en' check (language in ('en', 'hi', 'mr')),
  created_at timestamptz not null default now(),
  client_request_id uuid
);

alter table public.prescriptions enable row level security;

create policy prescriptions_read on public.prescriptions for select to authenticated
  using (clinic_id = (select private.current_clinic_id()));

create policy prescriptions_insert on public.prescriptions for insert to authenticated with check (
  clinic_id = (select private.current_clinic_id())
  and (select private.is_doctor())
  and prescribed_by = (select auth.uid())
  and exists (select 1 from public.patients p where p.id = patient_id and p.clinic_id = (select private.current_clinic_id()))
);

create index prescriptions_patient_history on public.prescriptions (patient_id, created_at desc);
create unique index prescriptions_client_request on public.prescriptions (clinic_id, client_request_id)
  where client_request_id is not null;

-- Supabase's default privileges grant everything; a prescription is immutable once saved.
revoke all on public.prescriptions from anon;
revoke update, delete, truncate on public.prescriptions from authenticated;
grant select, insert on public.prescriptions to authenticated;

-- One row per distinct medicine name per clinic. Remembers the last form, schedule,
-- food timing and duration so the next Rx can prefill them.
create table public.clinic_medicines (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id),
  name text not null check (length(btrim(name)) between 1 and 120),
  name_key text generated always as (lower(btrim(name))) stored,
  form text check (length(form) <= 40),
  dose_timing text check (length(dose_timing) <= 80),
  food_timing text check (length(food_timing) <= 80),
  days integer check (days between 1 and 365),
  last_used_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (clinic_id, name_key)
);

alter table public.clinic_medicines enable row level security;

create policy clinic_medicines_read on public.clinic_medicines for select to authenticated
  using (clinic_id = (select private.current_clinic_id()));

create policy clinic_medicines_insert on public.clinic_medicines for insert to authenticated
  with check (clinic_id = (select private.current_clinic_id()) and (select private.is_doctor()));

create policy clinic_medicines_update on public.clinic_medicines for update to authenticated
  using (clinic_id = (select private.current_clinic_id()) and (select private.is_doctor()))
  with check (clinic_id = (select private.current_clinic_id()));

create index clinic_medicines_recent on public.clinic_medicines (clinic_id, last_used_at desc);

revoke all on public.clinic_medicines from anon;
revoke insert, update, delete, truncate on public.clinic_medicines from authenticated;
grant select on public.clinic_medicines to authenticated;
grant insert (clinic_id, name, form, dose_timing, food_timing, days, last_used_at) on public.clinic_medicines to authenticated;
-- clinic_id is listed because an upsert sets every supplied column; the policy keeps it unchanged.
grant update (clinic_id, name, form, dose_timing, food_timing, days, last_used_at) on public.clinic_medicines to authenticated;
