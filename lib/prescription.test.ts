import { describe, expect, it } from "vitest";
import {
  DOSE_TIMINGS,
  FOOD_TIMINGS,
  MEDICINE_FORMS,
  RX_INSTRUCTIONS,
  RX_LANGUAGES,
  daysLabel,
  filterMedicines,
  foodLabel,
  formLabel,
  instructionLabel,
  parseStoredConsultation,
  parseStoredItems,
  prescriptionWhatsAppMessage,
  medicineLine,
  prescriptionSchema,
  rememberMedicines,
  suggestQuantity,
  timingLabel,
  timingPattern,
  type MedicineSuggestion,
} from "./prescription";

const med = (name: string, extra: Partial<MedicineSuggestion> = {}): MedicineSuggestion => ({ name, form: null, timing: null, food: null, days: null, ...extra });
const baseRx = { language: "mr" as const, clientRequestId: "6f1c2a8e-3b4d-4e5f-8a9b-0c1d2e3f4a5b" };

describe("vocabulary", () => {
  it.each([
    ["MEDICINE_FORMS", MEDICINE_FORMS],
    ["DOSE_TIMINGS", DOSE_TIMINGS],
    ["FOOD_TIMINGS", FOOD_TIMINGS],
    ["RX_INSTRUCTIONS", RX_INSTRUCTIONS],
  ])("%s has non-empty text in every language, and Hindi/Marathi differ from English", (_name, table) => {
    for (const [code, entry] of Object.entries(table)) {
      for (const lang of RX_LANGUAGES) expect((entry as Record<string, string>)[lang]?.trim(), `${code}.${lang}`).toBeTruthy();
    }
    const translated = Object.values(table).filter((e) => (e as Record<string, string>).mr !== (e as Record<string, string>).en);
    expect(translated.length).toBeGreaterThan(0);
  });

  it("renders codes in the chosen language and passes custom text through", () => {
    expect(formLabel("tab", "en")).toBe("Tab.");
    expect(formLabel("tab", "mr")).toBe("गोळी (Tab.)");
    expect(formLabel("Spray", "hi")).toBe("Spray");
    expect(timingLabel("mn", "mr")).toBe("सकाळी व रात्री");
    expect(timingLabel("after lunch only", "mr")).toBe("after lunch only");
    expect(timingPattern("man")).toBe("1-1-1");
    expect(timingPattern("custom")).toBe("");
    expect(foodLabel("empty_stomach", "mr")).toBe("उपाशी पोटी");
    expect(instructionLabel("no_travel", "hi")).toBe("यात्रा न करें");
    expect(instructionLabel("गरम पाणी प्या", "en")).toBe("गरम पाणी प्या");
    expect(daysLabel(1, "en")).toBe("1 day");
    expect(daysLabel(5, "mr")).toBe("5 दिवस");
    expect(daysLabel(null, "en")).toBe("");
  });
});

describe("suggestQuantity", () => {
  it("multiplies doses per day by days for countable forms", () => {
    expect(suggestQuantity("tab", "mn", 5)).toBe(10);
    expect(suggestQuantity("cap", "maen", 3)).toBe(12);
    expect(suggestQuantity("tab", "alt", 7)).toBe(4);
    expect(suggestQuantity("tab", "w1", 28)).toBe(4);
  });
  it("gives nothing for liquids, SOS, custom schedules or missing days", () => {
    expect(suggestQuantity("syr", "mn", 5)).toBeNull();
    expect(suggestQuantity("tab", "sos", 5)).toBeNull();
    expect(suggestQuantity("tab", "after lunch", 5)).toBeNull();
    expect(suggestQuantity("tab", "mn", null)).toBeNull();
  });
});

describe("filterMedicines", () => {
  const library = [
    med("Paracetamol 500 mg"),
    med("Calcium carbonate + Vitamin D3"),
    med("Ferrous ascorbate + Folic acid"),
    med("Folic acid 5 mg"),
    med("Dolo 650"),
  ];

  it("suggests from the first letter, whole-name prefix first, then later words", () => {
    expect(filterMedicines(library, "f").map((m) => m.name)).toEqual(["Ferrous ascorbate + Folic acid", "Folic acid 5 mg"]);
    expect(filterMedicines(library, "fo").map((m) => m.name)).toEqual(["Folic acid 5 mg", "Ferrous ascorbate + Folic acid"]);
    expect(filterMedicines(library, "vit").map((m) => m.name)).toEqual(["Calcium carbonate + Vitamin D3"]);
  });

  it("is case-insensitive, ignores dots and extra spaces, and matches inside names", () => {
    expect(filterMedicines(library, "  DOLO ").map((m) => m.name)).toEqual(["Dolo 650"]);
    expect(filterMedicines(library, "650").map((m) => m.name)).toEqual(["Dolo 650"]);
    expect(filterMedicines(library, "cetam").map((m) => m.name)).toEqual(["Paracetamol 500 mg"]);
  });

  it("shows nothing for an empty query or a name already typed in full, and respects the limit", () => {
    expect(filterMedicines(library, "")).toEqual([]);
    expect(filterMedicines(library, "dolo 650")).toEqual([]);
    expect(filterMedicines(Array.from({ length: 20 }, (_, i) => med(`Tab ${i}`)), "t")).toHaveLength(8);
  });
});

describe("rememberMedicines", () => {
  it("puts this Rx's medicines first with their latest defaults, without duplicates", () => {
    const next = rememberMedicines([med("Dolo 650", { timing: "sos" }), med("Folic acid 5 mg")], [
      { medicine: "dolo 650", form: "tab", timing: "mn", food: "after_food", days: 3, quantity: null },
    ]);
    expect(next.map((m) => m.name)).toEqual(["dolo 650", "Folic acid 5 mg"]);
    expect(next[0].timing).toBe("mn");
  });
});

describe("prescriptionSchema", () => {
  it("accepts a valid Rx, trims text, collapses spaces in names and de-duplicates advice", () => {
    const parsed = prescriptionSchema.parse({
      ...baseRx,
      items: [{ medicine: "  Folic   acid 5 mg ", form: "tab", timing: "m", food: "", days: 30 }],
      instructions: ["plenty_water", "plenty_water", "गरम पाणी प्या"],
      tests: ["CBC", "CBC"],
      notes: "  ",
    });
    expect(parsed.items[0]).toEqual({ medicine: "Folic acid 5 mg", form: "tab", timing: "m", food: null, days: 30, quantity: null });
    expect(parsed.instructions).toEqual(["plenty_water", "गरम पाणी प्या"]);
    expect(parsed.tests).toEqual(["CBC"]);
    expect(parsed.notes).toBeNull();
  });

  it("needs something to save, and each medicine needs a name and when to take it", () => {
    const empty = prescriptionSchema.safeParse({ ...baseRx, items: [], consultation: { complaint: "  " } });
    expect(empty.success).toBe(false);
    expect(empty.error?.issues[0].message).toBe("empty");
    expect(prescriptionSchema.safeParse({ ...baseRx, items: [{ medicine: "", timing: "m" }] }).success).toBe(false);
    expect(prescriptionSchema.safeParse({ ...baseRx, items: [{ medicine: "Dolo", timing: " " }] }).success).toBe(false);
  });

  it("rejects the same medicine twice, out-of-range days, bad language and bad request ids", () => {
    const dup = prescriptionSchema.safeParse({ ...baseRx, items: [{ medicine: "Dolo 650", timing: "m" }, { medicine: "dolo  650", timing: "n" }] });
    expect(dup.success).toBe(false);
    expect(dup.error?.issues[0].message).toBe("duplicate");
    expect(prescriptionSchema.safeParse({ ...baseRx, items: [{ medicine: "Dolo", timing: "m", days: 0 }] }).success).toBe(false);
    expect(prescriptionSchema.safeParse({ ...baseRx, items: [{ medicine: "Dolo", timing: "m", days: 2.5 }] }).success).toBe(false);
    expect(prescriptionSchema.safeParse({ ...baseRx, language: "gu", items: [{ medicine: "Dolo", timing: "m" }] }).success).toBe(false);
    expect(prescriptionSchema.safeParse({ ...baseRx, clientRequestId: "x", items: [{ medicine: "Dolo", timing: "m" }] }).success).toBe(false);
  });
});

describe("parseStoredItems", () => {
  it("keeps valid rows and drops malformed ones", () => {
    expect(parseStoredItems([{ medicine: "Dolo", timing: "sos" }, { medicine: "" }, "junk"])).toEqual([
      { medicine: "Dolo", form: null, timing: "sos", food: null, days: null, quantity: null },
    ]);
    expect(parseStoredItems(null)).toEqual([]);
  });
});

describe("consultation", () => {
  it("keeps only filled fields and allows a visit with advice but no medicine", () => {
    const parsed = prescriptionSchema.parse({
      ...baseRx,
      items: [],
      consultation: { complaint: " Vomiting since 2 days ", rs: "", pa: "Uterus 24 wk size", diagnosis: "Hyperemesis" },
      tests: ["CBC"],
    });
    expect(parsed.consultation).toEqual({ complaint: "Vomiting since 2 days", pa: "Uterus 24 wk size", diagnosis: "Hyperemesis" });
    expect(parsed.items).toEqual([]);
  });

  it("rejects unknown fields and over-long text, and reads stored JSON defensively", () => {
    expect(prescriptionSchema.safeParse({ ...baseRx, items: [], consultation: { bp: "120/80" } }).success).toBe(false);
    expect(prescriptionSchema.safeParse({ ...baseRx, items: [], consultation: { rs: "x".repeat(301) } }).success).toBe(false);
    expect(parseStoredConsultation({ cvs: "S1 S2 normal" })).toEqual({ cvs: "S1 S2 normal" });
    expect(parseStoredConsultation("junk")).toEqual({});
    expect(parseStoredConsultation(null)).toEqual({});
  });
});

describe("WhatsApp message", () => {
  const items = [{ medicine: "Doxinate", form: "tab", timing: "n", food: "after_food", days: 10, quantity: "10" }];
  const t = ((key: string, params?: Record<string, unknown>) => `${key}${params ? JSON.stringify(params) : ""}`) as never;

  it("writes each medicine as one line in the chosen language", () => {
    expect(medicineLine(items[0], "mr")).toBe("गोळी (Tab.) Doxinate: 0-0-1 रात्री, जेवणानंतर, 10 दिवस");
    expect(medicineLine({ ...items[0], form: null, food: null, days: null, timing: "after lunch" }, "en")).toBe("Doxinate: after lunch");
  });

  it("includes medicines, instructions and tests, and never the consultation", () => {
    const message = prescriptionWhatsAppMessage(
      { items, instructions: ["plenty_water"], tests: ["CBC", "TSH"] },
      { lang: "mr", t, patientName: "Pooja", clinicName: "Clinic", doctorName: "Dr. A", date: "11 डिसें. 2026" },
    );
    expect(message).toContain("1. गोळी (Tab.) Doxinate: 0-0-1 रात्री, जेवणानंतर, 10 दिवस");
    expect(message).toContain("• पाणी भरपूर पिणे");
    expect(message).toContain("CBC, TSH");
    expect(message).toContain('prescription.whatsapp.greeting{"name":"Pooja"}');
    expect(message.endsWith("Dr. A")).toBe(true);
  });
});
