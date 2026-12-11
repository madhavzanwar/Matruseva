import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getDemoPatientDetail } from "@/lib/demo-data";
import { demoVisitsToRecords } from "@/lib/obstetricReportData";
import { readPatientHistory } from "@/lib/patientHistory";
import type { ObstetricQuestionnaireData } from "@/lib/obstetricQuestionnaire";
import type { Database } from "@/lib/supabase/types";
import type { CareEventStatus, FollowUpRisk } from "@/lib/supabase/enums";

type PatientRow = Database["public"]["Tables"]["patients"]["Row"];
export type PrintVisit = Database["public"]["Tables"]["visits"]["Row"];

export interface PrintCareEvent {
  name: string;
  status: CareEventStatus;
  dueFrom: string;
  dueTo: string;
}

export interface PrintContext {
  patient: {
    name: string;
    age: number | null;
    clinicPatientNo: string | null;
    phone: string | null;
    address: string | null;
    lmp: string | null;
    edd: string | null;
    gravida: number | null;
    para: number | null;
    bloodGroup: string | null;
    rhNegative: boolean;
    closed: boolean;
    questionnaire: ObstetricQuestionnaireData | null;
  };
  clinic: { name: string; phone: string | null; city: string | null };
  /** Newest first. */
  visits: PrintVisit[];
  careEvents: PrintCareEvent[];
  risk: FollowUpRisk | null;
  nextVisit: string | null;
}

function toPatient(p: PatientRow, questionnaire: unknown): PrintContext["patient"] {
  return {
    name: p.name,
    age: p.age,
    clinicPatientNo: p.clinic_patient_no,
    phone: p.phone,
    address: p.address,
    lmp: p.lmp,
    edd: p.edd,
    gravida: p.gravida,
    para: p.para,
    bloodGroup: p.blood_group,
    rhNegative: Boolean(p.rh_negative),
    closed: ["delivered", "closed"].includes(p.status) || ["delivered", "closed"].includes(p.pregnancy_status ?? ""),
    questionnaire: (questionnaire ?? null) as ObstetricQuestionnaireData | null,
  };
}

type CareRow = { name: string | null; status: string | null; due_from: string | null; due_to: string | null };
const toCareEvents = (rows: CareRow[]): PrintCareEvent[] =>
  rows.flatMap((e) => (e.name && e.status && e.due_from && e.due_to ? [{ name: e.name, status: e.status as CareEventStatus, dueFrom: e.due_from, dueTo: e.due_to }] : []));

/** Everything the prescription and its patient summary print. `null`: no such patient; "error": read failed. */
export async function loadPrintContext(patientId: string, isDemo: boolean, fallbackClinic: string, clinicId: string): Promise<PrintContext | null | "error"> {
  if (isDemo) {
    const demo = getDemoPatientDetail(patientId);
    if (!demo) return null;
    const p = demo.patient as unknown as PatientRow & { obstetricQuestionnaire?: unknown };
    return {
      patient: toPatient(p, p.obstetricQuestionnaire),
      clinic: { name: fallbackClinic, phone: null, city: null },
      visits: demoVisitsToRecords(demo.visits),
      careEvents: toCareEvents(demo.careEvents as CareRow[]),
      risk: (demo.risk?.risk as FollowUpRisk | undefined) ?? null,
      nextVisit: (demo.risk as { next_visit_date?: string | null } | null)?.next_visit_date ?? null,
    };
  }
  if (!z.uuid().safeParse(patientId).success) return null;
  const supabase = await createClient();
  const [pRes, history, rRes, cRes] = await Promise.all([
    supabase.from("patients").select("*").eq("id", patientId).maybeSingle(),
    readPatientHistory(supabase, patientId),
    supabase.from("patient_followup_risk").select("risk, next_visit_date").eq("patient_id", patientId).maybeSingle(),
    supabase.from("clinics").select("name, phone, city").eq("id", clinicId).maybeSingle(),
  ]);
  if (pRes.error || !history.data || rRes.error) return "error";
  if (!pRes.data) return null;
  return {
    patient: toPatient(pRes.data, pRes.data.obstetric_questionnaire),
    clinic: cRes.data ?? { name: fallbackClinic, phone: null, city: null },
    visits: history.data.visits,
    careEvents: toCareEvents(history.data.careEvents as CareRow[]),
    risk: (rRes.data?.risk as FollowUpRisk | undefined) ?? null,
    nextVisit: rRes.data?.next_visit_date ?? null,
  };
}
