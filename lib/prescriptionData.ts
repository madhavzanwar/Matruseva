import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getDemoPrescriptions } from "@/lib/demo-data";
import { getDemoDoctorProfile } from "@/lib/demo-data";
import { parseStoredConsultation, parseStoredItems, RX_LANGUAGES, type Consultation, type PrescriptionItem, type RxLanguage } from "@/lib/prescription";

export interface PrescriptionRecord {
  id: string;
  prescribedOn: string;
  doctorName: string | null;
  doctorDegree: string | null;
  items: PrescriptionItem[];
  consultation: Consultation;
  instructions: string[];
  tests: string[];
  notes: string | null;
  language: RxLanguage;
  createdAt: string;
}

const asLanguage = (v: string): RxLanguage => ((RX_LANGUAGES as readonly string[]).includes(v) ? (v as RxLanguage) : "en");

type Row = {
  id: string;
  prescribed_on: string;
  items: unknown;
  consultation: unknown;
  instructions: string[] | null;
  tests: string[] | null;
  notes: string | null;
  language: string;
  created_at: string;
  profiles: { full_name: string; degree: string | null } | null;
};

const SELECT = "id, prescribed_on, items, consultation, instructions, tests, notes, language, created_at, profiles(full_name, degree)";

function toRecord(row: Row): PrescriptionRecord {
  return {
    id: row.id,
    prescribedOn: row.prescribed_on,
    doctorName: row.profiles?.full_name ?? null,
    doctorDegree: row.profiles?.degree ?? null,
    items: parseStoredItems(row.items),
    consultation: parseStoredConsultation(row.consultation),
    instructions: row.instructions ?? [],
    tests: row.tests ?? [],
    notes: row.notes,
    language: asLanguage(row.language),
    createdAt: row.created_at,
  };
}

/** Newest first. `error` is set when the clinic database could not be read. */
export async function getPatientPrescriptions(patientId: string, isDemo: boolean): Promise<{ prescriptions: PrescriptionRecord[]; error: boolean }> {
  if (isDemo) {
    const doctor = getDemoDoctorProfile();
    return {
      error: false,
      prescriptions: getDemoPrescriptions(patientId).map((rx) => ({
        id: rx.id,
        prescribedOn: rx.prescribed_on,
        doctorName: rx.prescribed_by_name,
        doctorDegree: doctor.degree,
        items: rx.items,
        consultation: rx.consultation ?? {},
        instructions: rx.instructions,
        tests: rx.tests,
        notes: rx.notes,
        language: rx.language,
        createdAt: rx.created_at,
      })),
    };
  }
  if (!z.uuid().safeParse(patientId).success) return { prescriptions: [], error: false };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("prescriptions")
    .select(SELECT)
    .eq("patient_id", patientId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) return { prescriptions: [], error: true };
  return { prescriptions: ((data ?? []) as unknown as Row[]).map(toRecord), error: false };
}

export async function getPrescription(patientId: string, prescriptionId: string, isDemo: boolean): Promise<PrescriptionRecord | null | "error"> {
  if (isDemo) {
    const { prescriptions } = await getPatientPrescriptions(patientId, true);
    return prescriptions.find((rx) => rx.id === prescriptionId) ?? null;
  }
  if (!z.uuid().safeParse(patientId).success || !z.uuid().safeParse(prescriptionId).success) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("prescriptions")
    .select(SELECT)
    .eq("id", prescriptionId)
    .eq("patient_id", patientId)
    .maybeSingle();
  if (error) return "error";
  return data ? toRecord(data as unknown as Row) : null;
}
