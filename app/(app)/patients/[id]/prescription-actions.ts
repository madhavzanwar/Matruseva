"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { isDuplicateRequest } from "@/lib/idempotency";
import { todayInClinicTimezone, toISODate } from "@/lib/today";
import { getDemoDoctorProfile, getDemoMedicines, getDemoPatientDetail, recordDemoPrescription } from "@/lib/demo-data";
import { prescriptionSchema, rememberMedicines, type MedicineSuggestion } from "@/lib/prescription";

const LIBRARY_LIMIT = 2000;

/** The clinic's medicines, most recently prescribed first, for the type-ahead. */
export async function loadMedicineLibrary(): Promise<{ medicines: MedicineSuggestion[]; error: string | null }> {
  const me = await getCurrentUser();
  if (me.isDemo) return { medicines: getDemoMedicines(), error: null };
  const { t } = await getT();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clinic_medicines")
    .select("name, form, dose_timing, food_timing, days")
    .eq("clinic_id", me.clinicId)
    .order("last_used_at", { ascending: false })
    .limit(LIBRARY_LIMIT);
  if (error) return { medicines: [], error: t("prescription.error.libraryUnavailable") };
  return {
    medicines: (data ?? []).map((m) => ({ name: m.name, form: m.form, timing: m.dose_timing, food: m.food_timing, days: m.days })),
    error: null,
  };
}

export async function savePrescription(patientId: string, raw: unknown): Promise<{ error: string | null; id?: string }> {
  const me = await getCurrentUser();
  const { t } = await getT();
  if (me.role !== "doctor") return { error: t("prescription.error.doctorOnly") };
  const parsed = prescriptionSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = (m: string) => parsed.error.issues.some((i) => i.message === m);
    return { error: t(issue("duplicate") ? "prescription.error.duplicateMedicine" : issue("empty") ? "prescription.error.empty" : "prescription.error.invalid") };
  }
  const rx = parsed.data;
  const prescribedOn = toISODate(todayInClinicTimezone());

  if (me.isDemo) {
    if (!getDemoPatientDetail(patientId)) return { error: t("prescription.error.saveFailed") };
    const id = recordDemoPrescription(
      patientId,
      { prescribed_by_name: getDemoDoctorProfile().fullName, items: rx.items, consultation: rx.consultation, instructions: rx.instructions, tests: rx.tests, notes: rx.notes, language: rx.language, client_request_id: rx.clientRequestId },
      prescribedOn,
      rememberMedicines(getDemoMedicines(), rx.items),
    );
    revalidatePath(`/patients/${patientId}`);
    return { error: null, id };
  }

  if (!z.uuid().safeParse(patientId).success) return { error: t("prescription.error.saveFailed") };
  const supabase = await createClient();
  const inserted = await supabase
    .from("prescriptions")
    .insert({
      clinic_id: me.clinicId,
      patient_id: patientId,
      prescribed_by: me.userId,
      prescribed_on: prescribedOn,
      items: rx.items,
      consultation: rx.consultation,
      instructions: rx.instructions,
      tests: rx.tests,
      notes: rx.notes,
      language: rx.language,
      client_request_id: rx.clientRequestId,
    })
    .select("id")
    .single();

  let id = inserted.data?.id;
  if (inserted.error) {
    if (!isDuplicateRequest(inserted.error, rx.clientRequestId)) return { error: t("prescription.error.saveFailed") };
    const existing = await supabase
      .from("prescriptions")
      .select("id")
      .eq("clinic_id", me.clinicId)
      .eq("client_request_id", rx.clientRequestId)
      .maybeSingle();
    id = existing.data?.id;
  }

  // The library only speeds up typing next time; the saved Rx stands even if this fails.
  const now = new Date().toISOString();
  if (rx.items.length) await supabase.from("clinic_medicines").upsert(
    rx.items.map((item) => ({
      clinic_id: me.clinicId,
      name: item.medicine,
      form: item.form,
      dose_timing: item.timing,
      food_timing: item.food,
      days: item.days,
      last_used_at: now,
    })),
    { onConflict: "clinic_id,name_key" },
  );

  revalidatePath(`/patients/${patientId}`);
  return { error: null, id };
}
