-- Doctors can move an ANC schedule item's due window for one patient.
-- 1) care_events records who last set the dates by hand, and when.
-- 2) care_event_status exposes dates_edited_at (appended, so the view's existing
--    columns and their order are unchanged).
-- 3) reschedule_care_event: doctor-only. Sets new dates, or with null dates
--    resets the item to the clinic's standard window from the LMP.
-- 4) update_patient_and_schedule keeps hand-set dates when the LMP or Rh
--    status changes. It still marks an item no longer applicable when the
--    schedule drops it (for example anti-D after Rh is corrected to positive).

alter table public.care_events
  add column if not exists dates_edited_at timestamptz,
  add column if not exists dates_edited_by uuid references public.profiles (id) on delete set null;

create or replace view public.care_event_status
with (security_invoker = true) as
select
  ce.id,
  ce.clinic_id,
  ce.patient_id,
  ce.template_item_id,
  ce.name,
  ce.kind,
  ce.due_from,
  ce.due_to,
  ce.completed_at,
  ce.skipped_reason,
  ce.document_id,
  ce.created_at,
  case
    when ce.completed_at is not null then 'done'
    when ce.skipped_reason is not null then 'skipped'
    when private.today_ist() > ce.due_to then 'overdue'
    when private.today_ist() >= ce.due_from then 'due'
    else 'upcoming'
  end as status,
  ce.dates_edited_at
from public.care_events ce;

-- SECURITY INVOKER: the caller's RLS applies. Only open items (not done, and not
-- skipped except for a window missed before registration) can be moved.
create or replace function public.reschedule_care_event(
  p_care_event_id uuid,
  p_due_from date,
  p_due_to date
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  c uuid := private.current_clinic_id();
  ev public.care_events%rowtype;
  pt public.patients%rowtype;
  item public.schedule_template_items%rowtype;
  date_from date;
  date_to date;
  registered_ist date;
begin
  if c is null or not private.is_doctor() then
    raise exception 'Only a doctor can change schedule dates' using errcode = '42501';
  end if;
  if (p_due_from is null) <> (p_due_to is null) then
    raise exception 'Both dates are required' using errcode = '22023';
  end if;

  select * into ev from public.care_events where id = p_care_event_id and clinic_id = c for update;
  if not found then raise exception 'Schedule item unavailable' using errcode = 'P0002'; end if;
  if ev.completed_at is not null or (ev.skipped_reason is not null and ev.skipped_reason <> 'late_booking') then
    raise exception 'Only open schedule items can be moved' using errcode = '22023';
  end if;

  select * into pt from public.patients where id = ev.patient_id and clinic_id = c;
  if not found or pt.lmp is null or pt.status <> 'active' or coalesce(pt.pregnancy_status, 'active') <> 'active' then
    raise exception 'Patient is not in an active pregnancy' using errcode = '22023';
  end if;

  if p_due_from is null then
    -- Reset to the standard window.
    if ev.template_item_id is null then raise exception 'No standard window for this item' using errcode = '22023'; end if;
    select * into item from public.schedule_template_items where id = ev.template_item_id;
    if not found then raise exception 'No standard window for this item' using errcode = '22023'; end if;
    registered_ist := (pt.created_at at time zone 'Asia/Kolkata')::date;
    date_from := pt.lmp + round(item.window_start_week * 7)::int;
    date_to := pt.lmp + round(item.window_end_week * 7)::int;
    update public.care_events
      set due_from = date_from, due_to = date_to,
          skipped_reason = case when date_to < registered_ist then 'late_booking' else null end,
          dates_edited_at = null, dates_edited_by = null
      where id = ev.id;
    return;
  end if;

  if p_due_to < p_due_from then
    raise exception 'The window must end on or after it starts' using errcode = '22023';
  end if;
  -- Between the LMP and 45 weeks after it.
  if p_due_from < pt.lmp or p_due_to > pt.lmp + 315 then
    raise exception 'Dates must fall within the pregnancy' using errcode = '22023';
  end if;

  update public.care_events
    set due_from = p_due_from, due_to = p_due_to, skipped_reason = null,
        dates_edited_at = now(), dates_edited_by = auth.uid()
    where id = ev.id;
end;
$$;

revoke all on function public.reschedule_care_event(uuid, date, date) from public, anon;
grant execute on function public.reschedule_care_event(uuid, date, date) to authenticated;

-- Same as 20261207000700, except open items with hand-set dates keep them.
create or replace function public.update_patient_and_schedule(p_patient_id uuid, p_expected_updated_at timestamptz, p_changes jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare c uuid := private.current_clinic_id(); old_patient public.patients%rowtype; new_lmp date := (p_changes->>'lmp')::date; new_rh boolean := (p_changes->>'rh_negative')::boolean; template uuid; today_ist date := (now() at time zone 'Asia/Kolkata')::date; registered_ist date; item record; date_from date; date_to date;
begin
  if c is null or new_lmp is null or new_lmp > today_ist or new_rh is null or nullif(trim(p_changes->>'name'),'') is null then raise exception 'Valid patient data required'; end if;
  select * into old_patient from public.patients where id=p_patient_id and clinic_id=c for update;
  if not found then raise exception 'Patient unavailable'; end if;
  if old_patient.updated_at is distinct from p_expected_updated_at then raise exception 'Patient changed; reload and retry'; end if;
  registered_ist := (old_patient.created_at at time zone 'Asia/Kolkata')::date;
  update public.patients set
    name=p_changes->>'name', clinic_patient_no=p_changes->>'clinic_patient_no', phone=p_changes->>'phone', alt_phone=p_changes->>'alt_phone',
    age=(p_changes->>'age')::int, address=p_changes->>'address', gravida=(p_changes->>'gravida')::int, para=(p_changes->>'para')::int,
    blood_group=p_changes->>'blood_group', rh_negative=new_rh, lmp=new_lmp, edd=(p_changes->>'edd')::date, edd_source=p_changes->>'edd_source',
    obstetric_questionnaire=case when p_changes ? 'obstetric_questionnaire' then nullif(p_changes->'obstetric_questionnaire','null'::jsonb) else old_patient.obstetric_questionnaire end,
    updated_at=now()
    where id=p_patient_id and clinic_id=c;
  if not found then raise exception 'Patient update failed'; end if;
  if old_patient.status <> 'active' or old_patient.pregnancy_status <> 'active' or (old_patient.lmp is not distinct from new_lmp and old_patient.rh_negative is not distinct from new_rh) then return; end if;
  select id into strict template from public.schedule_templates where clinic_id=c and is_default;
  if not exists(select 1 from public.schedule_template_items where template_id=template) then raise exception 'Default clinical schedule unavailable'; end if;
  for item in select * from public.schedule_template_items where template_id=template and (condition is distinct from 'rh_negative' or new_rh) loop
    date_from := new_lmp + round(item.window_start_week * 7)::int;
    date_to := new_lmp + round(item.window_end_week * 7)::int;
    if date_to < date_from then raise exception 'Invalid clinical schedule window'; end if;
    if exists(select 1 from public.care_events where patient_id=p_patient_id and clinic_id=c and template_item_id=item.id) then
      update public.care_events set due_from=date_from,due_to=date_to,skipped_reason=case when date_to < registered_ist then 'late_booking' else null end
        where patient_id=p_patient_id and clinic_id=c and template_item_id=item.id and completed_at is null and dates_edited_at is null
          and (skipped_reason is null or skipped_reason in ('late_booking','no_longer_applicable'));
      -- A hand-dated item the old schedule had dropped becomes open again.
      update public.care_events set skipped_reason=null
        where patient_id=p_patient_id and clinic_id=c and template_item_id=item.id and completed_at is null and dates_edited_at is not null
          and skipped_reason='no_longer_applicable';
    else
      insert into public.care_events(clinic_id,patient_id,template_item_id,name,kind,due_from,due_to,skipped_reason)
        values(c,p_patient_id,item.id,item.name,item.kind,date_from,date_to,case when date_to < registered_ist then 'late_booking' else null end);
    end if;
  end loop;
  update public.care_events e set skipped_reason='no_longer_applicable'
    where e.patient_id=p_patient_id and e.clinic_id=c and e.completed_at is null and e.template_item_id is not null
      and (e.skipped_reason is null or e.skipped_reason='late_booking')
      and not exists(select 1 from public.schedule_template_items i where i.id=e.template_item_id and i.template_id=template and (i.condition is distinct from 'rh_negative' or new_rh));
end $$;
revoke all on function public.update_patient_and_schedule(uuid,timestamptz,jsonb) from public,anon;
grant execute on function public.update_patient_and_schedule(uuid,timestamptz,jsonb) to authenticated;
