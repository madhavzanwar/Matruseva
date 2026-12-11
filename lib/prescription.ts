import { z } from "zod";
import type { Translator } from "@/lib/i18n/translate-client";

/**
 * Prescription (Rx) vocabulary and validation.
 *
 * Forms, schedules, food timing and instructions are stored as language-neutral
 * codes and rendered here in English, Hindi or Marathi, so the doctor can work in
 * one language and print the patient's copy in another. Anything that is not a
 * known code is custom text the doctor typed and is shown exactly as written.
 * Medicine names are never translated.
 */

export const RX_LANGUAGES = ["en", "hi", "mr"] as const;
export type RxLanguage = (typeof RX_LANGUAGES)[number];
export const RX_LANGUAGE_NAMES: Record<RxLanguage, string> = { en: "English", hi: "हिन्दी", mr: "मराठी" };
type Trilingual = Record<RxLanguage, string>;

export const MEDICINE_FORMS = {
  tab: { abbr: "Tab.", en: "Tablet", hi: "गोली", mr: "गोळी" },
  cap: { abbr: "Cap.", en: "Capsule", hi: "कैप्सूल", mr: "कॅप्सूल" },
  syr: { abbr: "Syr.", en: "Syrup", hi: "सिरप", mr: "सिरप" },
  inj: { abbr: "Inj.", en: "Injection", hi: "इंजेक्शन", mr: "इंजेक्शन" },
  drop: { abbr: "Drop", en: "Drops", hi: "ड्रॉप", mr: "थेंब" },
  oint: { abbr: "Oint.", en: "Ointment", hi: "मरहम", mr: "मलम" },
  cream: { abbr: "Cream", en: "Cream", hi: "क्रीम", mr: "क्रीम" },
  lotion: { abbr: "Lotion", en: "Lotion", hi: "लोशन", mr: "लोशन" },
  powder: { abbr: "Powder", en: "Powder", hi: "पाउडर", mr: "पावडर" },
  sachet: { abbr: "Sachet", en: "Sachet", hi: "पाउच", mr: "सॅशे" },
  churna: { abbr: "Churna", en: "Churna", hi: "चूर्ण", mr: "चूर्ण" },
  inhaler: { abbr: "Inhaler", en: "Inhaler", hi: "इनहेलर", mr: "इनहेलर" },
  rotacaps: { abbr: "Rotacaps", en: "Rotacaps", hi: "रोटाकैप्स", mr: "रोटाकॅप्स" },
  insulin: { abbr: "Insulin", en: "Insulin", hi: "इंसुलिन", mr: "इन्सुलिन" },
  strip: { abbr: "Strip", en: "Strip", hi: "स्ट्रिप", mr: "स्ट्रिप" },
} as const satisfies Record<string, Trilingual & { abbr: string }>;
export type MedicineForm = keyof typeof MEDICINE_FORMS;

/** When in the day. `pattern` is the morning-afternoon-(evening-)night count printed beside it. */
export const DOSE_TIMINGS = {
  m: { pattern: "1-0-0", perDay: 1, en: "Morning", hi: "सुबह", mr: "सकाळी" },
  a: { pattern: "0-1-0", perDay: 1, en: "Afternoon", hi: "दोपहर", mr: "दुपारी" },
  n: { pattern: "0-0-1", perDay: 1, en: "Night", hi: "रात", mr: "रात्री" },
  mn: { pattern: "1-0-1", perDay: 2, en: "Morning and night", hi: "सुबह और रात", mr: "सकाळी व रात्री" },
  an: { pattern: "0-1-1", perDay: 2, en: "Afternoon and night", hi: "दोपहर और रात", mr: "दुपारी व रात्री" },
  ma: { pattern: "1-1-0", perDay: 2, en: "Morning and afternoon", hi: "सुबह और दोपहर", mr: "सकाळी व दुपारी" },
  man: { pattern: "1-1-1", perDay: 3, en: "Morning, afternoon and night", hi: "सुबह, दोपहर और रात", mr: "सकाळी, दुपारी व रात्री" },
  maen: { pattern: "1-1-1-1", perDay: 4, en: "Morning, afternoon, evening and night", hi: "सुबह, दोपहर, शाम और रात", mr: "सकाळी, दुपारी, संध्याकाळी व रात्री" },
  sos: { pattern: "SOS", perDay: null, en: "Only when needed (pain or fever)", hi: "ज़रूरत होने पर ही (दर्द या बुखार में)", mr: "गरज असेल तेव्हाच (दुखणे किंवा ताप असल्यास)" },
  alt: { pattern: "Alt. day", perDay: 1 / 2, en: "Every other day", hi: "एक दिन छोड़कर", mr: "एक दिवस आड" },
  w2: { pattern: "2×/wk", perDay: 2 / 7, en: "Twice a week", hi: "हफ़्ते में दो बार", mr: "आठवड्यातून दोन वेळा" },
  w1: { pattern: "1×/wk", perDay: 1 / 7, en: "Once a week", hi: "हफ़्ते में एक बार", mr: "आठवड्यातून एक दिवस" },
} as const satisfies Record<string, Trilingual & { pattern: string; perDay: number | null }>;
export type DoseTiming = keyof typeof DOSE_TIMINGS;

export const FOOD_TIMINGS = {
  after_food: { en: "After food", hi: "खाने के बाद", mr: "जेवणानंतर" },
  before_food: { en: "Before food", hi: "खाने से पहले", mr: "जेवणाआधी" },
  empty_stomach: { en: "Empty stomach", hi: "खाली पेट", mr: "उपाशी पोटी" },
  with_food: { en: "With food", hi: "खाने के साथ", mr: "जेवणासोबत" },
  on_tongue: { en: "Keep on the tongue", hi: "जीभ पर रखें", mr: "जिभेवर ठेवणे" },
  after_breakfast: { en: "After breakfast", hi: "नाश्ते के बाद", mr: "नाश्त्यानंतर" },
  before_breakfast: { en: "Before breakfast", hi: "नाश्ते से पहले", mr: "नाश्त्याआधी" },
  before_breakfast_and_food: { en: "Before breakfast and before meals", hi: "नाश्ते और खाने से पहले", mr: "नाश्त्याआधी व जेवणाआधी" },
} as const satisfies Record<string, Trilingual>;
export type FoodTiming = keyof typeof FOOD_TIMINGS;

/** Advice for the patient to follow (सूचना). */
export const RX_INSTRUCTIONS = {
  danger_signs: {
    en: "Come to the hospital at once if there is bleeding, leaking of water, severe stomach pain or less baby movement",
    hi: "खून आना, पानी जाना, पेट में तेज़ दर्द या बच्चे की हलचल कम होने पर तुरंत अस्पताल आएँ",
    mr: "रक्तस्राव, पाणी जाणे, पोटात तीव्र दुखणे किंवा बाळाची हालचाल कमी झाल्यास त्वरित दवाखान्यात या",
  },
  fever_sponge: {
    en: "If the fever is high, wipe the body with lukewarm water",
    hi: "तेज़ बुखार होने पर शरीर को गुनगुने पानी से पोंछें",
    mr: "जास्त ताप आल्यास अंग कोमट पाण्याने पुसणे",
  },
  plenty_water: { en: "Drink plenty of water", hi: "भरपूर पानी पिएँ", mr: "पाणी भरपूर पिणे" },
  complete_rest: { en: "Take complete rest", hi: "पूरा आराम करें", mr: "संपूर्ण आराम करणे" },
  strict_bed_rest: { en: "Strict bed rest", hi: "सख़्त बिस्तर आराम", mr: "पूर्णपणे अंथरुणावर आराम" },
  no_travel: { en: "Do not travel", hi: "यात्रा न करें", mr: "प्रवास करू नये" },
  no_heavy_lifting: { en: "Do not lift heavy things", hi: "भारी सामान न उठाएँ", mr: "जड वस्तू उचलू नये" },
  steam: { en: "Take steam", hi: "भाप लें", mr: "वाफ घेणे" },
  next_period: { en: "Show at the next period", hi: "अगले पीरियड में दिखाएँ", mr: "पुढच्या पाळीत दाखवणे" },
  review_7_days: { en: "Come for review after 7 days", hi: "7 दिन बाद दिखाने आएँ", mr: "7 दिवसांनंतर दाखवणे" },
} as const satisfies Record<string, Trilingual>;
export type RxInstruction = keyof typeof RX_INSTRUCTIONS;

/** Investigations and procedures, written in English on Indian prescriptions in every language. */
export const RX_TESTS = [
  "CBC", "URINE R/M", "BLOOD GROUP & RH", "HIV", "HBsAg", "VDRL", "OGTT (75 g)", "TSH", "T3, T4",
  "USG OBSTETRIC", "NT SCAN", "DOUBLE MARKER", "HB ELECTROPHORESIS", "INDIRECT COOMBS TEST", "TORCH TEST",
  "PAP SMEAR", "SEMEN ANALYSIS", "CERVICAL STITCH", "PS FOR MP", "WIDAL", "DENGUE TEST", "FNAC", "HCG",
  "SGOT", "SGPT", "BLOOD UREA", "SERUM CREATININE", "CRP", "PT INR", "HSG", "ANA", "CARDIOLIPIN ANTIBODY IgG/IgM",
] as const;

const has = <T extends object>(table: T, key: string | null | undefined): key is Extract<keyof T, string> =>
  !!key && Object.prototype.hasOwnProperty.call(table, key);

export const isMedicineForm = (v: string | null | undefined): v is MedicineForm => has(MEDICINE_FORMS, v);
export const isDoseTiming = (v: string | null | undefined): v is DoseTiming => has(DOSE_TIMINGS, v);
export const isFoodTiming = (v: string | null | undefined): v is FoodTiming => has(FOOD_TIMINGS, v);
export const isRxInstruction = (v: string | null | undefined): v is RxInstruction => has(RX_INSTRUCTIONS, v);

/** Form label for the patient's copy, keeping the pharmacist's abbreviation: "गोळी (Tab.)". */
export function formLabel(form: string | null | undefined, lang: RxLanguage): string {
  if (!form) return "";
  if (!isMedicineForm(form)) return form;
  const f = MEDICINE_FORMS[form];
  return lang === "en" ? f.abbr : `${f[lang]} (${f.abbr})`;
}

export function timingLabel(timing: string | null | undefined, lang: RxLanguage): string {
  if (!timing) return "";
  return isDoseTiming(timing) ? DOSE_TIMINGS[timing][lang] : timing;
}

/** "1-0-1", "SOS", … or "" for custom schedules. */
export function timingPattern(timing: string | null | undefined): string {
  return isDoseTiming(timing) ? DOSE_TIMINGS[timing].pattern : "";
}

export function foodLabel(food: string | null | undefined, lang: RxLanguage): string {
  if (!food) return "";
  return isFoodTiming(food) ? FOOD_TIMINGS[food][lang] : food;
}

export function instructionLabel(instruction: string, lang: RxLanguage): string {
  return isRxInstruction(instruction) ? RX_INSTRUCTIONS[instruction][lang] : instruction;
}

const DAY_WORD: Record<RxLanguage, [string, string]> = { en: ["day", "days"], hi: ["दिन", "दिन"], mr: ["दिवस", "दिवस"] };
export function daysLabel(days: number | null | undefined, lang: RxLanguage): string {
  if (!days) return "";
  return `${days} ${DAY_WORD[lang][days === 1 ? 0 : 1]}`;
}

const COUNTABLE_FORMS = new Set<string>(["tab", "cap", "sachet", "rotacaps"]);
/** Units to dispense for countable forms with a fixed schedule, e.g. Tab 1-0-1 × 5 days = 10. */
export function suggestQuantity(form: string | null | undefined, timing: string | null | undefined, days: number | null | undefined): number | null {
  if (!form || !COUNTABLE_FORMS.has(form) || !isDoseTiming(timing) || !days) return null;
  const perDay = DOSE_TIMINGS[timing].perDay;
  return perDay === null ? null : Math.ceil(perDay * days);
}

// ── Validation ───────────────────────────────────────────────────────────────

const text = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) => text(max).optional().transform((v) => (v ? v : null));

export const prescriptionItemSchema = z.object({
  medicine: text(120).min(1).transform((v) => v.replace(/\s+/g, " ")),
  form: optionalText(40),
  timing: text(80).min(1),
  food: optionalText(80),
  days: z.number().int().min(1).max(365).nullable().optional().transform((v) => v ?? null),
  quantity: optionalText(20),
});
export type PrescriptionItem = z.output<typeof prescriptionItemSchema>;
export type PrescriptionItemInput = z.input<typeof prescriptionItemSchema>;

/** Consultation notes, in the order they are written and printed. */
export const CONSULTATION_FIELDS = ["complaint", "rs", "cvs", "cns", "pa", "pv", "diagnosis"] as const;
export type ConsultationField = (typeof CONSULTATION_FIELDS)[number];
export type Consultation = Partial<Record<ConsultationField, string>>;
/** Systemic examination fields, shown together in one grid. */
export const EXAM_FIELDS = ["rs", "cvs", "cns", "pa", "pv"] as const satisfies readonly ConsultationField[];

const CONSULTATION_MAX: Record<ConsultationField, number> = { complaint: 1000, rs: 300, cvs: 300, cns: 300, pa: 500, pv: 500, diagnosis: 300 };

export const consultationSchema = z
  .object(Object.fromEntries(CONSULTATION_FIELDS.map((f) => [f, text(CONSULTATION_MAX[f]).optional()])) as Record<ConsultationField, z.ZodOptional<z.ZodString>>)
  .strict()
  .default({})
  // Only filled fields are kept, so an untouched section stores {}.
  .transform((c): Consultation => Object.fromEntries(Object.entries(c).filter(([, v]) => v)) as Consultation);

export function parseStoredConsultation(raw: unknown): Consultation {
  const parsed = consultationSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : {};
}

export const prescriptionSchema = z
  .object({
    items: z.array(prescriptionItemSchema).max(30),
    consultation: consultationSchema,
    instructions: z.array(text(300).min(1)).max(30).default([]),
    tests: z.array(text(80).min(1)).max(40).default([]),
    notes: optionalText(2000),
    language: z.enum(RX_LANGUAGES),
    clientRequestId: z.uuid(),
  })
  .superRefine((rx, ctx) => {
    const seen = new Set<string>();
    rx.items.forEach((item, i) => {
      const key = medicineKey(item.medicine);
      if (seen.has(key)) ctx.addIssue({ code: "custom", path: ["items", i, "medicine"], message: "duplicate" });
      seen.add(key);
    });
    const hasConsultation = Object.values(rx.consultation).some(Boolean);
    if (!rx.items.length && !rx.instructions.length && !rx.tests.length && !rx.notes && !hasConsultation) {
      ctx.addIssue({ code: "custom", path: ["items"], message: "empty" });
    }
  })
  .transform((rx) => ({
    ...rx,
    instructions: [...new Set(rx.instructions)],
    tests: [...new Set(rx.tests)],
  }));
export type PrescriptionInput = z.input<typeof prescriptionSchema>;
export type ValidPrescription = z.output<typeof prescriptionSchema>;

/** Parses the stored `items` JSON defensively: a malformed row is dropped, not rendered half-way. */
export function parseStoredItems(raw: unknown): PrescriptionItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((row) => {
    const parsed = prescriptionItemSchema.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });
}

// ── Medicine library (type-ahead) ────────────────────────────────────────────

export interface MedicineSuggestion {
  name: string;
  form: string | null;
  timing: string | null;
  food: string | null;
  days: number | null;
}

export const medicineKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");
const searchKey = (s: string) => medicineKey(s).replace(/[.\-_/]/g, "");

/**
 * Names matching what the doctor typed: from the first letter, ranked by where the
 * match starts (whole name, then a later word, then anywhere), keeping the library's
 * most-recent-first order within each rank.
 */
export function filterMedicines(library: readonly MedicineSuggestion[], query: string, limit = 8): MedicineSuggestion[] {
  const q = searchKey(query);
  if (!q) return [];
  const ranked: MedicineSuggestion[][] = [[], [], []];
  for (const med of library) {
    const key = searchKey(med.name);
    if (key === q) continue; // already typed in full
    if (key.startsWith(q)) ranked[0].push(med);
    else if (key.split(" ").some((word) => word.startsWith(q))) ranked[1].push(med);
    else if (key.includes(q)) ranked[2].push(med);
  }
  return ranked.flat().slice(0, limit);
}

/** Adds or refreshes names in a most-recent-first library (used after saving). */
export function rememberMedicines(library: readonly MedicineSuggestion[], items: readonly PrescriptionItem[]): MedicineSuggestion[] {
  const fresh = items.map((i) => ({ name: i.medicine, form: i.form, timing: i.timing, food: i.food, days: i.days }));
  const keys = new Set(fresh.map((m) => medicineKey(m.name)));
  return [...fresh, ...library.filter((m) => !keys.has(medicineKey(m.name)))];
}

// ── WhatsApp message to the mother ───────────────────────────────────────────

/** One medicine as a line a patient can follow: "Tab. Doxinate: 0-0-1 Night, After food, 10 days". */
export function medicineLine(item: PrescriptionItem, lang: RxLanguage): string {
  const name = [formLabel(item.form, lang), item.medicine].filter(Boolean).join(" ");
  const when = [timingPattern(item.timing), timingLabel(item.timing, lang)].filter(Boolean).join(" ");
  return `${name}: ${[when, foodLabel(item.food, lang), daysLabel(item.days, lang)].filter(Boolean).join(", ")}`;
}

/**
 * The patient's copy as a WhatsApp message in her language: medicines, instructions
 * and tests only. Complaints, examination findings and diagnosis stay out of chat.
 * `t` must be the translator for `lang`.
 */
export function prescriptionWhatsAppMessage(
  rx: { items: PrescriptionItem[]; instructions: string[]; tests: string[] },
  ctx: { lang: RxLanguage; t: Translator; patientName: string; clinicName: string; doctorName: string; date: string },
): string {
  const { lang, t } = ctx;
  const lines = [t("prescription.whatsapp.greeting", { name: ctx.patientName }), t("prescription.whatsapp.intro", { clinic: ctx.clinicName, date: ctx.date })];
  if (rx.items.length) lines.push("", t("prescription.whatsapp.medicines"), ...rx.items.map((item, i) => `${i + 1}. ${medicineLine(item, lang)}`));
  if (rx.instructions.length) lines.push("", t("prescription.whatsapp.instructions"), ...rx.instructions.map((i) => `• ${instructionLabel(i, lang)}`));
  if (rx.tests.length) lines.push("", t("prescription.whatsapp.tests"), rx.tests.join(", "));
  lines.push("", t("prescription.whatsapp.closing"), ctx.doctorName);
  return lines.join("\n");
}
