"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/types";
import { getCurrentUser, isDemoActive } from "@/lib/auth";
import { todayInClinicTimezone, toISODate } from "@/lib/today";
import { normalizeVisitDate } from "@/lib/visitDate";
import { formatDate, parseLocalDate } from "@/lib/format";
import { closeDemoPregnancy, getDemoPatientDetail, getDemoStore, markDemoCareEventDone, setDemoCareEventDates, undoDemoCareEvent, recordDemoVisit, updateDemoPatient } from "@/lib/demo-data";
import { isDuplicateRequest } from "@/lib/idempotency";
import { BIRTH_VACCINES, buildPostnatalVisits, gestationalWeeksAtBirth, newbornInputSchema } from "@/lib/postnatal";
import { eddFromLmp, invalidVisitDateFields, lmpField, lmpTooOld } from "@/lib/pregnancy";
import { parseQuestionnaireForm } from "@/lib/obstetricQuestionnaire";
import { getT } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/messages";
import { createListenToken, ListenLinkConfigError } from "@/lib/listenLink";
import { isPatientSharingEnabled } from "@/lib/whatsapp";
import { COUNSELING_LANGUAGES, type CounselingLanguage } from "@/lib/voiceCounselor";

export interface ActionResult {
  error: string | null;
}

/** Every page that renders per-patient schedule/visit/risk data. */
function revalidatePatientViews(patientId: string) {
  revalidatePath("/(app)", "layout");
  revalidatePath(`/patients/${patientId}`);
  revalidatePath("/patients");
  revalidatePath("/today");
  revalidatePath("/calls");
}

export async function setCareEventCompletion(
  careEventId: string, patientId: string, value: string, undo: boolean,
): Promise<ActionResult & { completionToken?: string }> {
  const { t } = await getT();
  const todayIso = toISODate(todayInClinicTimezone());
  const completedOn = undo ? value.slice(0, 10) : value;
  if (!z.iso.date().safeParse(completedOn).success || completedOn > todayIso ||
      (undo && !z.iso.datetime().safeParse(value).success)) {
    return { error: t("visits.error.invalidDate") };
  }
  // Keep the selected day in IST and give each completion its own undo token.
  const completedAt = undo ? value
    : new Date(Date.parse(`${completedOn}T00:00:00Z`) + randomInt(18 * 60 * 60 * 1000)).toISOString();
  const cookieStore = await cookies();
  if (isDemoActive(cookieStore)) {
    const detail = getDemoPatientDetail(patientId);
    const event = detail?.careEvents.find((item) => item.id === careEventId);
    if (!event || (undo ? event.completed_at !== completedAt : event.status !== "due" && event.status !== "overdue")) {
      return { error: t("patientDetail.error.markDoneFailed") };
    }
    if (undo) undoDemoCareEvent(careEventId, patientId);
    else markDemoCareEventDone(careEventId, patientId, completedAt);
    revalidatePatientViews(patientId);
    return { error: null, completionToken: undo ? undefined : completedAt };
  }

  try {
    const [supabase, me] = await Promise.all([createClient(), getCurrentUser()]);
    const update = supabase.from("care_events")
      .update({ completed_at: undo ? null : completedAt })
      .eq("id", careEventId)
      .eq("patient_id", patientId)
      .eq("clinic_id", me.clinicId)
      .is("skipped_reason", null)
      .lte("due_from", todayIso);
    const { data, error } = await (undo ? update.eq("completed_at", completedAt) : update.is("completed_at", null))
      .select("id").maybeSingle();
    if (error || !data) return { error: error?.message ?? t("patientDetail.error.markDoneFailed") };

    revalidatePatientViews(patientId);
    return { error: null, completionToken: undo ? undefined : completedAt };
  } catch {
    return { error: t("patientDetail.error.dbConnection") };
  }
}

const scheduleDatesSchema = z.object({ dueFrom: z.iso.date(), dueTo: z.iso.date() }).nullable();

/** Last day a schedule item may fall on: 45 weeks after the LMP. */
const SCHEDULE_MAX_DAYS = 315;

/**
 * A doctor moves one ANC schedule item's window for this patient, or with
 * `dates = null` puts it back on the clinic's standard window from the LMP.
 */
export async function rescheduleCareEvent(
  careEventId: string,
  patientId: string,
  dates: { dueFrom: string; dueTo: string } | null,
): Promise<ActionResult> {
  const { t } = await getT();
  const parsed = scheduleDatesSchema.safeParse(dates);
  if (!parsed.success) return { error: t("patientDetail.reschedule.error.invalid") };
  const next = parsed.data;
  if (next && next.dueTo < next.dueFrom) return { error: t("patientDetail.reschedule.error.order") };

  const me = await getCurrentUser();
  if (me.role !== "doctor") return { error: t("patientDetail.reschedule.error.doctorOnly") };

  const withinPregnancy = (lmp: string | null) => {
    if (!next || !lmp) return Boolean(lmp);
    const last = toISODate(new Date(parseLocalDate(lmp).getTime() + SCHEDULE_MAX_DAYS * 86_400_000 + 12 * 3_600_000));
    return next.dueFrom >= lmp && next.dueTo <= last;
  };

  if (isDemoActive(await cookies())) {
    const detail = getDemoPatientDetail(patientId);
    const event = detail?.careEvents.find((item) => item.id === careEventId);
    const open = event && (["due", "overdue", "upcoming"].includes(event.status) || event.skipped_reason === "late_booking");
    if (!detail || !event || !open || detail.patient.status !== "active") return { error: t("patientDetail.reschedule.error.failed") };
    if (!withinPregnancy(detail.patient.lmp ?? null)) return { error: t("patientDetail.reschedule.error.range") };
    setDemoCareEventDates(careEventId, patientId, next);
    revalidatePatientViews(patientId);
    return { error: null };
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.rpc("reschedule_care_event", {
      p_care_event_id: careEventId,
      p_due_from: next?.dueFrom ?? null,
      p_due_to: next?.dueTo ?? null,
    });
    if (error) {
      if (error.code === "42501") return { error: t("patientDetail.reschedule.error.doctorOnly") };
      if (error.message.includes("within the pregnancy")) return { error: t("patientDetail.reschedule.error.range") };
      return { error: t("patientDetail.reschedule.error.failed") };
    }
    revalidatePatientViews(patientId);
    return { error: null };
  } catch {
    return { error: t("patientDetail.error.dbConnection") };
  }
}

const visitSchema = z.object({
  visitDate: z.iso.date().optional().or(z.literal("")),
  bpSys: z.coerce.number().int().min(30).max(300).optional().or(z.literal("")),
  bpDia: z.coerce.number().int().min(10).max(200).optional().or(z.literal("")),
  weight: z.coerce.number().min(15).max(400).optional().or(z.literal("")),
  hb: z.coerce.number().min(1).max(30).optional().or(z.literal("")),
  fhr: z.coerce.number().int().min(30).max(300).optional().or(z.literal("")),
  fundalHeight: z.coerce.number().min(1).max(65).optional().or(z.literal("")),
  notes: z.string().optional(),
  nextVisitDate: z.iso.date().optional().or(z.literal("")),
  // Idempotency key from the offline queue / client (optional, backwards compatible).
  clientRequestId: z.uuid().optional().or(z.literal("")),
});

const VISIT_FIELD_LABELS: Record<string, MessageKey> = {
  bpSys: "visits.form.bpSys",
  bpDia: "visits.form.bpDia",
  weight: "visits.form.weight",
  hb: "visits.form.hb",
  fhr: "visits.form.fhr",
  fundalHeight: "visits.form.fundalHeight",
};

export async function recordVisit(
  patientId: string,
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const { t } = await getT();
  const raw = Object.fromEntries(formData.entries());
  const parsed = visitSchema.safeParse({
    ...raw,
    visitDate: normalizeVisitDate(raw.visitDate),
    nextVisitDate: normalizeVisitDate(raw.nextVisitDate),
  });
  if (!parsed.success) {
    const field = String(parsed.error.issues[0]?.path[0] ?? "");
    const label = VISIT_FIELD_LABELS[field];
    if (field === "visitDate" || field === "nextVisitDate") return { error: t("visits.error.invalidDate") };
    return { error: label ? t("visits.error.invalidNumber", { field: t(label) }) : t("visits.error.invalid") };
  }
  const v = parsed.data;
  const num = (x: number | "" | undefined) => (x === "" || x === undefined ? null : x);
  if (![v.bpSys, v.bpDia, v.weight, v.hb, v.fhr, v.fundalHeight].some((value) => num(value) !== null)
    && !v.notes?.trim() && !v.nextVisitDate) {
    return { error: t("visits.error.empty") };
  }
  const todayIso = toISODate(todayInClinicTimezone());
  if (invalidVisitDateFields({ visitDate: v.visitDate, nextVisitDate: v.nextVisitDate }, todayIso).length > 0) {
    return { error: t("visits.error.invalidDate") };
  }
  const clientRequestId = v.clientRequestId || undefined;

  const cookieStore = await cookies();
  const isDemo = isDemoActive(cookieStore);
  if (isDemo) {
    const demoPatient = getDemoStore().patients.find((p) => p.id === patientId);
    if (!demoPatient || ["delivered", "closed"].includes(demoPatient.status ?? "")) {
      return { error: t("patientDetail.error.alreadyClosed") };
    }
    recordDemoVisit(patientId, {
      visitDate: v.visitDate || toISODate(todayInClinicTimezone()),
      bpSys: num(v.bpSys),
      bpDia: num(v.bpDia),
      weight: num(v.weight),
      hb: num(v.hb),
      fhr: num(v.fhr),
      fundalHeight: num(v.fundalHeight),
      notes: v.notes || null,
      nextVisitDate: v.nextVisitDate || null,
    }, clientRequestId);
    revalidatePatientViews(patientId);
    return { error: null };
  }

  try {
    const [supabase, me] = await Promise.all([createClient(), getCurrentUser()]);

    const { data: patient } = await supabase.from("patients")
      .select("status, pregnancy_status").eq("id", patientId).maybeSingle();
    if (!patient) return { error: t("patientDetail.error.patientNotFound") };
    if (["delivered", "closed"].includes(patient.status) || ["delivered", "closed"].includes(patient.pregnancy_status ?? "")) {
      return { error: t("patientDetail.error.alreadyClosed") };
    }

    const { error } = await supabase.from("visits").insert({
      patient_id: patientId,
      clinic_id: me.clinicId,
      visit_date: v.visitDate || todayIso,
      bp_sys: num(v.bpSys),
      bp_dia: num(v.bpDia),
      weight: num(v.weight),
      hb: num(v.hb),
      fhr: num(v.fhr),
      fundal_height: num(v.fundalHeight),
      notes: v.notes || null,
      next_visit_date: v.nextVisitDate || null,
      created_by: me.userId,
      ...(clientRequestId ? { client_request_id: clientRequestId } : {}),
    });

    // A unique violation on our own idempotency key means an earlier attempt
    // already stored this visit (response was lost): treat as success.
    if (error && !isDuplicateRequest(error, clientRequestId)) return { error: error.message };

    revalidatePatientViews(patientId);
    return { error: null };
  } catch (err: unknown) {
    return { error: err instanceof Error ? err.message : t("patientDetail.error.dbConnection") };
  }
}

const closePregnancySchema = z.object({
  // Messages are mapped to the active language from the issue path/code in closePregnancy().
  deliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  deliveryMode: z.enum(["NVD", "LSCS"]),
  // Optional when `newborns` is given (baby 1's weight is then the patient's birth weight).
  birthWeightKg: z.coerce.number().min(0.5).max(6.5).optional(),
  notes: z.string().optional(),
  newborns: z.array(newbornInputSchema).min(1).max(3).optional(),
});

export type ClosePregnancyInput = z.infer<typeof closePregnancySchema>;

export async function closePregnancy(
  patientId: string,
  input: ClosePregnancyInput
): Promise<ActionResult> {
  const { t, locale } = await getT();
  const parsed = closePregnancySchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    switch (issue?.path[0]) {
      case "deliveryDate":
        return { error: t("patientDetail.error.deliveryDateRequired") };
      case "deliveryMode":
        return { error: t("patientDetail.error.deliveryModeInvalid") };
      case "birthWeightKg":
      case "newborns":
        if (issue.path[0] === "newborns" && issue.path[2] !== "birth_weight_kg") {
          return { error: t("patientDetail.error.invalidInput") };
        }
        return {
          error: t(
            issue.code === "too_small"
              ? "patientDetail.error.birthWeightMin"
              : issue.code === "too_big"
                ? "patientDetail.error.birthWeightMax"
                : "patientDetail.error.birthWeightNumber",
          ),
        };
      default:
        return { error: t("patientDetail.error.invalidInput") };
    }
  }

  const data = parsed.data;
  const today = todayInClinicTimezone();
  const todayIso = toISODate(today);

  if (data.deliveryDate > todayIso) {
    return { error: t("patientDetail.error.deliveryFuture") };
  }
  const babies = data.newborns ?? (data.birthWeightKg === undefined ? [] : [{ birth_weight_kg: data.birthWeightKg, nicu_admission: false }]);
  if (babies.length === 0) return { error: t("patientDetail.error.birthWeightNumber") };

  const [cookieStore, me] = await Promise.all([cookies(), getCurrentUser()]);
  const isDemo = isDemoActive(cookieStore);
  // Gestational age at birth is shared by all babies; the DB only accepts 20-44 weeks.
  const gaAt = (lmp: string | null | undefined) => {
    const weeks = lmp ? gestationalWeeksAtBirth(lmp, data.deliveryDate) : null;
    return weeks !== null && weeks >= 20 && weeks <= 44 ? weeks : null;
  };

  if (isDemo) {
    const demoRes = closeDemoPregnancy(
      patientId,
      { ...data, newborns: babies, gestationalAgeWeeks: gaAt(getDemoPatientDetail(patientId)?.patient.lmp) },
      me.fullName,
    );
    if (demoRes.error) return demoRes;

    revalidatePatientViews(patientId);
    return { error: null };
  }

  const supabase = await createClient();

  // Verify patient exists and is currently active
  const { data: patient, error: fetchError } = await supabase
    .from("patients")
    .select("id, status, pregnancy_status, lmp, created_at")
    .eq("id", patientId)
    .maybeSingle();

  if (fetchError) console.error("closePregnancy: patient lookup failed", fetchError);
  if (fetchError || !patient) {
    return { error: t(fetchError ? "common.error.generic" : "patientDetail.error.patientNotFound") };
  }

  // Idempotent rejection: reject if already closed
  if (
    patient.status === "delivered" ||
    patient.status === "closed" ||
    patient.pregnancy_status === "delivered" ||
    patient.pregnancy_status === "closed"
  ) {
    return { error: t("patientDetail.error.alreadyClosed") };
  }

  // Check delivery date does not precede LMP
  if (patient.lmp && data.deliveryDate < patient.lmp) {
    return { error: t("patientDetail.error.beforeLmp", { lmp: formatDate(patient.lmp, locale) }) };
  }

  const gestationalAgeWeeks = gaAt(patient.lmp);
  const newborns = babies.map((b, i) => ({
    birth_order: i + 1,
    name: b.name || null,
    sex: b.sex || null,
    birth_date: data.deliveryDate,
    birth_weight_kg: b.birth_weight_kg,
    gestational_age_weeks: gestationalAgeWeeks,
    nicu_admission: b.nicu_admission,
  }));

  // One atomic RPC: closes the pregnancy, skips open ANC care events, creates babies, visits and birth vaccines.
  const { error: rpcError } = await supabase.rpc("record_delivery", {
    p_patient_id: patientId,
    p_delivery: {
      delivery_date: data.deliveryDate,
      delivery_mode: data.deliveryMode,
      closed_by: me.userId,
      notes: data.notes ?? null,
    },
    p_newborns: newborns,
    p_visits: buildPostnatalVisits(data.deliveryDate),
    p_vaccines: newborns.flatMap((n) =>
      BIRTH_VACCINES.map((v) => ({ birth_order: n.birth_order, vaccine: v.code })),
    ),
  });
  if (rpcError) {
    console.error("closePregnancy: record_delivery failed", rpcError);
    // A concurrent close lands here; the RPC raises "pregnancy is not active".
    return { error: t(rpcError.message.includes("not active") ? "patientDetail.error.alreadyClosed" : "common.error.generic") };
  }

  revalidatePatientViews(patientId);
  return { error: null };
}

const optionalPregnancyCount = z.preprocess(
  (value) => typeof value === "string" && !value.trim() ? null : value,
  z.coerce.number().int().nonnegative().max(20).nullable().optional(),
);

const updatePatientSchema = z.object({
  name: z.string().trim().min(2),
  clinicPatientNo: z.string().trim().max(40).optional().or(z.literal("")),
  phone: z.string().optional().or(z.literal("")),
  altPhone: z.string().optional().or(z.literal("")),
  age: z.coerce.number().int().positive().max(70).optional().or(z.literal("")),
  address: z.string().optional().or(z.literal("")),
  gravida: optionalPregnancyCount,
  para: optionalPregnancyCount,
  bloodGroup: z.string().optional().or(z.literal("")),
  rhNegative: z
    .string()
    .optional()
    .transform((v) => v === "on" || v === "true"),
  edd: z.iso.date().optional().or(z.literal("")),
  eddSource: z.enum(["lmp", "scan", "manual"]).default("lmp"),
});

export async function updatePatient(
  patientId: string,
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const { t } = await getT();
  const raw = Object.fromEntries(formData.entries());
  const parsed = updatePatientSchema.extend({ lmp: lmpField(t, undefined, true) }).safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    if (issue?.path[0] === "lmp") return { error: issue.message };
    return {
      error: t(issue?.path[0] === "name" ? "patientDetail.error.nameRequired" : "patientDetail.error.invalidInput"),
    };
  }
  const input = parsed.data;
  if (input.lmp > toISODate(todayInClinicTimezone())) return { error: t("patients.error.lmpFuture") };
  // Only present when the modal's questionnaire section was opened; absent leaves the stored one untouched.
  const questionnaire = parseQuestionnaireForm(raw);
  if (questionnaire && !questionnaire.success) return { error: t("patientDetail.error.invalidInput") };

  const cookieStore = await cookies();
  const isDemo = isDemoActive(cookieStore);
  if (isDemo) {
    const lmpDate = input.lmp ? parseLocalDate(input.lmp) : null;
    let finalEdd = input.edd || null;
    if (input.eddSource === "lmp" && lmpDate) {
      finalEdd = toISODate(eddFromLmp(lmpDate));
    }
    updateDemoPatient(patientId, {
      name: input.name,
      clinicPatientNo: input.clinicPatientNo || null,
      phone: input.phone || null,
      altPhone: input.altPhone || null,
      age: typeof input.age === "number" ? input.age : null,
      address: input.address || null,
      gravida: typeof input.gravida === "number" ? input.gravida : null,
      para: typeof input.para === "number" ? input.para : null,
      bloodGroup: input.bloodGroup || null,
      rhNegative: input.rhNegative,
      lmp: input.lmp || null,
      edd: finalEdd,
      ...(questionnaire && { obstetricQuestionnaire: questionnaire.data }),
    });
    revalidatePatientViews(patientId);
    return { error: null };
  }

  // The version the editor loaded; the only client value trusted for the optimistic lock.
  const expectedUpdatedAt = typeof raw.expectedUpdatedAt === "string" ? raw.expectedUpdatedAt : "";
  if (!expectedUpdatedAt) return { error: t("patientDetail.error.invalidInput") };

  const [supabase, me] = await Promise.all([createClient(), getCurrentUser()]);

  // Fetch current patient record to check if LMP or Rh changed
  const { data: currentPatient, error: fetchErr } = await supabase
    .from("patients")
    .select("lmp")
    .eq("id", patientId)
    .eq("clinic_id", me.clinicId)
    .single();

  if (fetchErr || !currentPatient) {
    return { error: fetchErr?.message ?? t("patientDetail.error.patientNotFound") };
  }

  // Calculate final EDD
  let finalEdd = input.edd || null;
  if (!finalEdd || input.eddSource === "lmp") {
    const [y, m, d] = input.lmp.split("-").map(Number);
    const lmpDate = new Date(y, m - 1, d);
    finalEdd = toISODate(eddFromLmp(lmpDate));
  }

  // An old LMP is only a problem when it is being set, not when a closed mother's other fields are edited.
  if (input.lmp !== currentPatient.lmp && lmpTooOld(input.lmp)) return { error: t("patients.new.lmpTooOld") };

  // Dating changes and care-event regeneration are a single database transaction.
  // The optimistic version prevents a stale patient edit replacing a concurrent correction.
  const { error: updateErr } = await supabase.rpc("update_patient_and_schedule", {
    p_patient_id: patientId,
    p_expected_updated_at: expectedUpdatedAt,
    p_changes: {
      name: input.name,
      clinic_patient_no: input.clinicPatientNo || null,
      phone: input.phone || null,
      alt_phone: input.altPhone || null,
      age: input.age === "" || input.age === undefined ? null : input.age,
      address: input.address || null,
      gravida: input.gravida ?? null,
      para: input.para ?? null,
      blood_group: input.bloodGroup || null,
      rh_negative: input.rhNegative,
      lmp: input.lmp,
      edd: finalEdd,
      edd_source: input.eddSource,
      ...(questionnaire && { obstetric_questionnaire: questionnaire.data as unknown as Json }),
    } as unknown as Json,
  });
  if (updateErr) {
    return { error: updateErr.code === "23505" ? t("patients.error.duplicateCardNo") : updateErr.message };
  }

  revalidatePatientViews(patientId);
  return { error: null };
}

export interface ListenLinkResult {
  url: string | null;
  error: string | null;
}

/**
 * Builds the signed, expiring public link a mother opens from WhatsApp.
 * Staff only: the caller must be signed in and the patient must be visible to
 * them through RLS (i.e. belong to their clinic). Demo mode skips the DB check.
 */
export async function createListenLink(patientId: string, lang: CounselingLanguage): Promise<ListenLinkResult> {
  const { t } = await getT();
  if (!isPatientSharingEnabled()) return { url: null, error: t("patientDetail.listen.notConfigured") };
  if (!COUNSELING_LANGUAGES.some((l) => l.code === lang)) return { url: null, error: t("patientDetail.listen.unsupportedLanguage") };
  const me = await getCurrentUser(); // redirects to /login when signed out

  if (me.isDemo) {
    // Only sign ids that exist in the demo data.
    if (!getDemoPatientDetail(patientId)) return { url: null, error: t("patientDetail.listen.patientNotFound") };
  } else {
    if (!z.string().uuid().safeParse(patientId).success) return { url: null, error: t("patientDetail.listen.patientNotFound") };
    const supabase = await createClient();
    const { data: patient } = await supabase
      .from("patients")
      .select("id")
      .eq("id", patientId)
      .eq("clinic_id", me.clinicId)
      .maybeSingle();
    if (!patient) return { url: null, error: t("patientDetail.listen.patientNotFound") };
  }

  try {
    const token = createListenToken(patientId, lang);
    const configuredSite = process.env.NEXT_PUBLIC_SITE_URL;
    if (!configuredSite) return { url: null, error: t("patientDetail.listen.notConfigured") };
    const site = new URL(configuredSite);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(site.hostname);
    if ((site.protocol !== "https:" && !(local && site.protocol === "http:")) || site.username || site.password) {
      return { url: null, error: t("patientDetail.listen.notConfigured") };
    }
    return { url: new URL("/listen/" + token, site.origin).toString(), error: null };
  } catch (err) {
    if (err instanceof ListenLinkConfigError) return { url: null, error: t("patientDetail.listen.notConfigured") };
    return { url: null, error: t("patientDetail.listen.createFailed") };
  }
}
