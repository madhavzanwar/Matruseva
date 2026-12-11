-- Consultation notes on a prescription: complaints, systemic examination
-- (RS, CVS, CNS, P/A, P/V) and provisional diagnosis, as one JSON object of
-- short text fields. A visit may end with advice or tests and no medicine, so
-- the Rx may now have no medicine rows when it records something else.

alter table public.prescriptions
  add column consultation jsonb not null default '{}'::jsonb
    check (jsonb_typeof(consultation) = 'object' and octet_length(consultation::text) <= 12000);

alter table public.prescriptions drop constraint prescriptions_items_check;
alter table public.prescriptions add constraint prescriptions_items_check
  check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 30);

alter table public.prescriptions add constraint prescriptions_not_empty check (
  jsonb_array_length(items) > 0
  or cardinality(instructions) > 0
  or cardinality(tests) > 0
  or coalesce(length(notes), 0) > 0
  or consultation <> '{}'::jsonb
);
