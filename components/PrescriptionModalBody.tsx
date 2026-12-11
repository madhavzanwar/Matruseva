"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash, X } from "@phosphor-icons/react";
import { PatientDetailDialog } from "@/components/PatientDetailDialog";
import { showToast } from "@/components/Toaster";
import { MedicineCombobox } from "@/components/MedicineCombobox";
import { buttonPrimary, buttonSecondary, inputClass, labelClass } from "@/components/ui";
import { useLocale, useT } from "@/lib/i18n/provider";
import { createUuid } from "@/lib/uuid";
import { loadMedicineLibrary, savePrescription } from "@/app/(app)/patients/[id]/prescription-actions";
import {
  DOSE_TIMINGS,
  FOOD_TIMINGS,
  MEDICINE_FORMS,
  RX_INSTRUCTIONS,
  RX_LANGUAGES,
  RX_LANGUAGE_NAMES,
  RX_TESTS,
  EXAM_FIELDS,
  type Consultation,
  type ConsultationField,
  isRxInstruction,
  medicineKey,
  suggestQuantity,
  type MedicineSuggestion,
  type PrescriptionItemInput,
  type RxLanguage,
} from "@/lib/prescription";
import type { PrescriptionDraft } from "@/components/PrescriptionModal";


interface Row {
  key: string;
  medicine: string;
  form: string;
  timing: string;
  food: string;
  days: string;
  quantity: string;
  /** False while the quantity still follows the suggestion from schedule × days. */
  quantityEdited: boolean;
}

const emptyRow = (): Row => ({ key: createUuid(), medicine: "", form: "", timing: "", food: "", days: "", quantity: "", quantityEdited: false });

function rowFromItem(item: PrescriptionItemInput): Row {
  return {
    key: createUuid(),
    medicine: item.medicine,
    form: item.form ?? "",
    timing: item.timing,
    food: item.food ?? "",
    days: item.days ? String(item.days) : "",
    quantity: item.quantity ?? "",
    quantityEdited: Boolean(item.quantity),
  };
}

const parseDays = (s: string) => (/^\d{1,3}$/.test(s.trim()) && Number(s) >= 1 && Number(s) <= 365 ? Number(s) : null);

/** Follow the suggested quantity until the doctor types their own. */
function withSuggestedQuantity(row: Row): Row {
  if (row.quantityEdited) return row;
  const q = suggestQuantity(row.form, row.timing, parseDays(row.days));
  return { ...row, quantity: q === null ? "" : String(q) };
}

/** A select over known codes with an "Other" choice that reveals a free-text input. */
function CodeSelect({
  value,
  options,
  onChange,
  label,
  invalid,
}: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  label: string;
  invalid?: boolean;
}) {
  const t = useT();
  const known = value === "" || options.some((o) => o.value === value);
  const [other, setOther] = useState(!known);
  const showOther = other || !known;
  return (
    <div className="space-y-1.5">
      <select
        aria-label={label}
        aria-invalid={invalid || undefined}
        className={`${inputClass} ${invalid ? "border-[var(--color-overdue)]" : ""}`}
        value={showOther ? "__other" : value}
        onChange={(e) => {
          if (e.target.value === "__other") {
            setOther(true);
            onChange("");
          } else {
            setOther(false);
            onChange(e.target.value);
          }
        }}
      >
        <option value="">{t("prescription.field.choose")}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
        <option value="__other">{t("prescription.field.other")}</option>
      </select>
      {showOther && (
        <input
          type="text"
          aria-label={`${label}: ${t("prescription.field.otherPlaceholder")}`}
          placeholder={t("prescription.field.otherPlaceholder")}
          maxLength={80}
          className={inputClass}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}

function ChipInput({ placeholder, addLabel, onAdd }: { placeholder: string; addLabel: string; onAdd: (value: string) => void }) {
  const [value, setValue] = useState("");
  const add = () => {
    if (value.trim()) onAdd(value.trim());
    setValue("");
  };
  return (
    <div className="flex gap-2">
      <input
        type="text"
        aria-label={placeholder}
        placeholder={placeholder}
        maxLength={300}
        className={inputClass}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add();
          }
        }}
      />
      <button type="button" className={buttonSecondary} onClick={add} disabled={!value.trim()}>
        <Plus size={14} weight="bold" aria-hidden /> {addLabel}
      </button>
    </div>
  );
}

const checkboxRow =
  "flex min-h-10 cursor-pointer items-start gap-2.5 rounded-[var(--radius-buttons)] px-2 py-2 text-[14px] hover:bg-[var(--color-surface-1)]";
const sectionCard = "space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-4";

function SectionHeading({ id, n, children }: { id: string; n: number; children: React.ReactNode }) {
  return (
    <h3 id={id} className="flex items-center gap-2 text-[15px] font-semibold text-[var(--color-foreground)]">
      <span aria-hidden className="num flex h-6 w-6 items-center justify-center rounded-full bg-[var(--color-primary-surface)] text-[12px] font-semibold text-[var(--color-primary)]">{n}</span>
      {children}
    </h3>
  );
}

export function PrescriptionModal({
  patientId,
  patientName,
  draft,
  onClose,
}: {
  patientId: string;
  patientName: string;
  draft: PrescriptionDraft | undefined;
  onClose: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(() => (draft?.items.length ? draft.items.map(rowFromItem) : [emptyRow()]));
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [instructions, setInstructions] = useState<string[]>(draft?.instructions ?? []);
  const [tests, setTests] = useState<string[]>(draft?.tests ?? []);
  const [notes, setNotes] = useState(draft?.notes ?? "");
  // A repeat copies medicines and advice, never the earlier visit's findings.
  const [consultation, setConsultation] = useState<Consultation>({});
  const complaintRef = useRef<HTMLTextAreaElement>(null);
  const [language, setLanguage] = useState<RxLanguage>(draft?.language ?? locale);
  const [library, setLibrary] = useState<MedicineSuggestion[]>([]);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "ok"; text: string } | null>(null);
  // One id per form: a retried save after a lost response cannot create a second Rx.
  const requestId = useRef(createUuid());

  useEffect(() => {
    let cancelled = false;
    loadMedicineLibrary()
      .then((r) => {
        if (cancelled) return;
        setLibrary(r.medicines);
        setLibraryError(r.error);
      })
      .catch(() => !cancelled && setLibraryError(t("prescription.error.libraryUnavailable")));
    return () => {
      cancelled = true;
    };
  }, [t]);

  const formOptions = useMemo(
    () => Object.entries(MEDICINE_FORMS).map(([value, f]) => ({ value, label: locale === "en" ? (f.abbr.replace(".", "") === f.en ? f.abbr : `${f.abbr} (${f.en})`) : `${f[locale]} (${f.abbr})` })),
    [locale],
  );
  const timingOptions = useMemo(
    () => Object.entries(DOSE_TIMINGS).map(([value, d]) => ({ value, label: `${d.pattern} · ${d[locale]}` })),
    [locale],
  );
  const foodOptions = useMemo(() => Object.entries(FOOD_TIMINGS).map(([value, f]) => ({ value, label: f[locale] })), [locale]);
  const customInstructions = instructions.filter((i) => !isRxInstruction(i));
  const customTests = tests.filter((x) => !(RX_TESTS as readonly string[]).includes(x));

  const filled = rows.filter((r) => r.medicine.trim() || r.timing || r.form || r.days.trim());
  const duplicateKeys = (() => {
    const counts = new Map<string, number>();
    for (const r of filled) if (r.medicine.trim()) counts.set(medicineKey(r.medicine), (counts.get(medicineKey(r.medicine)) ?? 0) + 1);
    return new Set([...counts].filter(([, n]) => n > 1).map(([k]) => k));
  })();
  const rowProblems = (r: Row) => ({
    medicine: !r.medicine.trim() || duplicateKeys.has(medicineKey(r.medicine)),
    timing: !r.timing.trim(),
    days: r.days.trim() !== "" && parseDays(r.days) === null,
  });
  const isFilled = (r: Row) => filled.includes(r);
  const hasOtherContent = Object.values(consultation).some((v) => v?.trim()) || instructions.length > 0 || tests.length > 0 || notes.trim() !== "";
  const isEmpty = filled.length === 0 && !hasOtherContent;
  const valid = !isEmpty && filled.every((r) => !Object.values(rowProblems(r)).some(Boolean));
  const setField = (field: ConsultationField, value: string) => setConsultation((c) => ({ ...c, [field]: value }));

  // Runs after the dialog's showModal(), which would otherwise take focus back.
  useEffect(() => {
    if (!draft) complaintRef.current?.focus();
  }, [draft]);

  const update = (key: string, patch: Partial<Row>) =>
    setRows((current) => current.map((r) => (r.key === key ? withSuggestedQuantity({ ...r, ...patch }) : r)));

  const pickMedicine = (key: string, m: MedicineSuggestion) =>
    setRows((current) =>
      current.map((r) =>
        r.key === key
          ? withSuggestedQuantity({
              ...r,
              medicine: m.name,
              form: r.form || m.form || "",
              timing: r.timing || m.timing || "",
              food: r.food || m.food || "",
              days: r.days || (m.days ? String(m.days) : ""),
            })
          : r,
      ),
    );

  const addRow = () => {
    const row = emptyRow();
    setFocusKey(row.key);
    setRows((current) => [...current, row]);
  };

  const removeRow = (key: string) =>
    setRows((current) => {
      const next = current.filter((r) => r.key !== key);
      return next.length ? next : [emptyRow()];
    });

  const toggle = (list: string[], set: (v: string[]) => void, value: string) =>
    set(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  async function submit(print: boolean) {
    setShowErrors(true);
    setMessage(null);
    if (!valid) {
      setMessage({ tone: "error", text: t(duplicateKeys.size ? "prescription.error.duplicateMedicine" : isEmpty ? "prescription.error.empty" : "prescription.error.invalid") });
      return;
    }
    setBusy(true);
    try {
      const result = await savePrescription(patientId, {
        items: filled.map((r) => ({
          medicine: r.medicine,
          form: r.form || undefined,
          timing: r.timing,
          food: r.food || undefined,
          days: parseDays(r.days),
          quantity: r.quantity.trim() || undefined,
        })),
        consultation: Object.fromEntries(Object.entries(consultation).map(([k, v]) => [k, v?.trim()]).filter(([, v]) => v)),
        instructions,
        tests,
        notes: notes.trim() || undefined,
        language,
        clientRequestId: requestId.current,
      });
      if (result.error || !result.id) {
        setMessage({ tone: "error", text: result.error ?? t("prescription.error.saveFailed") });
        return;
      }
      if (print) {
        router.push(`/patients/${patientId}/prescriptions/${result.id}?lang=${language}&print=1`);
      } else {
        showToast(t("prescription.saved"));
        router.refresh();
        onClose();
      }
    } catch {
      setMessage({ tone: "error", text: t("prescription.error.saveFailed") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <PatientDetailDialog label={t("prescription.modal.aria")} onClose={onClose}>
      <div className="flex max-h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-[var(--radius-cards)] bg-[var(--color-background)] text-[var(--color-foreground)] shadow-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] bg-[linear-gradient(135deg,color-mix(in_srgb,var(--color-pc-lilac)_70%,transparent)_0%,transparent_55%)] px-5 py-4">
          <div>
            <h2 className="text-[20px] font-semibold tracking-[-0.01em]">
              <span aria-hidden className="mr-2 font-serif text-[var(--color-primary)]">℞</span>
              {t("prescription.modal.title")}
            </h2>
            <p className="text-[13px] text-[var(--color-charcoal)]">{t("prescription.modal.for", { name: patientName })}</p>
          </div>
          <button type="button" onClick={onClose} className={`${buttonSecondary} min-h-10 px-3`} aria-label={t("common.close")}>
            <X size={16} weight="bold" aria-hidden />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto bg-[var(--color-surface-1)]/50 px-5 py-5">
          <section aria-labelledby="rx-consultation" className={sectionCard}>
            <SectionHeading id="rx-consultation" n={1}>{t("prescription.section.consultation")}</SectionHeading>
            <div>
              <label htmlFor="rx-complaint" className={labelClass}>{t("prescription.field.complaint")}</label>
              <textarea
                id="rx-complaint"
                ref={complaintRef}
                rows={2}
                maxLength={1000}
                placeholder={t("prescription.field.complaintPlaceholder")}
                className={`${inputClass} py-2`}
                value={consultation.complaint ?? ""}
                onChange={(e) => setField("complaint", e.target.value)}
              />
            </div>
            <fieldset>
              <legend className={labelClass}>{t("prescription.section.examination")}</legend>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {EXAM_FIELDS.map((field) => (
                  <label key={field} className="block">
                    <span className="mb-1 block text-[12px] font-medium text-[var(--color-charcoal)]">{t(`prescription.field.${field}`)}</span>
                    <input
                      type="text"
                      maxLength={field === "pa" || field === "pv" ? 500 : 300}
                      className={inputClass}
                      value={consultation[field] ?? ""}
                      onChange={(e) => setField(field, e.target.value)}
                    />
                  </label>
                ))}
              </div>
            </fieldset>
            <div>
              <label htmlFor="rx-diagnosis" className={labelClass}>{t("prescription.field.diagnosis")}</label>
              <input
                id="rx-diagnosis"
                type="text"
                maxLength={300}
                className={inputClass}
                value={consultation.diagnosis ?? ""}
                onChange={(e) => setField("diagnosis", e.target.value)}
              />
            </div>
          </section>

          <section aria-labelledby="rx-medicines" className={sectionCard}>
            <SectionHeading id="rx-medicines" n={2}>{t("prescription.section.medicines")}</SectionHeading>
            {libraryError && <p className="text-[12px] text-[var(--color-charcoal)]">{libraryError}</p>}
            <div className="hidden gap-2 px-1 text-[12px] font-medium text-[var(--color-charcoal)] lg:grid lg:grid-cols-[1.5rem_minmax(0,2.6fr)_minmax(0,1.2fr)_minmax(0,1.7fr)_minmax(0,1.3fr)_4.5rem_4.5rem_2.5rem]">
              <span>#</span>
              <span>{t("prescription.field.medicine")}</span>
              <span>{t("prescription.field.form")}</span>
              <span>{t("prescription.field.timing")}</span>
              <span>{t("prescription.field.food")}</span>
              <span>{t("prescription.field.days")}</span>
              <span>{t("prescription.field.quantity")}</span>
              <span />
            </div>
            <ol className="space-y-3 lg:space-y-2">
              {rows.map((r, i) => {
                const problems = showErrors && isFilled(r) ? rowProblems(r) : { medicine: false, timing: false, days: false };
                return (
                  <li
                    key={r.key}
                    aria-label={t("prescription.item.number", { n: i + 1 })}
                    className={`grid grid-cols-2 gap-2 rounded-xl border border-[var(--color-border)] p-3 sm:grid-cols-4 lg:grid-cols-[1.5rem_minmax(0,2.6fr)_minmax(0,1.2fr)_minmax(0,1.7fr)_minmax(0,1.3fr)_4.5rem_4.5rem_2.5rem] lg:items-start lg:border-0 lg:p-0`}
                  >
                    <span className="num col-span-2 pt-2.5 text-[13px] font-semibold text-[var(--color-charcoal)] sm:col-span-4 lg:col-span-1">{i + 1}</span>
                    <div className="col-span-2 sm:col-span-4 lg:col-span-1">
                      <span className={`${labelClass} lg:sr-only`} aria-hidden>{t("prescription.field.medicine")}</span>
                      <MedicineCombobox
                        value={r.medicine}
                        library={library}
                        label={`${t("prescription.field.medicine")} ${i + 1}`}
                        invalid={problems.medicine}
                        autoFocus={r.key === focusKey}
                        onChange={(medicine) => update(r.key, { medicine })}
                        onPick={(m) => pickMedicine(r.key, m)}
                      />
                    </div>
                    <div className="col-span-1 sm:col-span-2 lg:col-span-1">
                      <span className={`${labelClass} lg:sr-only`} aria-hidden>{t("prescription.field.form")}</span>
                      <CodeSelect key={`${r.key}-form`} label={`${t("prescription.field.form")} ${i + 1}`} value={r.form} options={formOptions} onChange={(form) => update(r.key, { form })} />
                    </div>
                    <div className="col-span-1 sm:col-span-2 lg:col-span-1">
                      <span className={`${labelClass} lg:sr-only`} aria-hidden>{t("prescription.field.timing")}</span>
                      <CodeSelect key={`${r.key}-timing`} label={`${t("prescription.field.timing")} ${i + 1}`} value={r.timing} options={timingOptions} invalid={problems.timing} onChange={(timing) => update(r.key, { timing })} />
                      {problems.timing && <p className="mt-1 text-[12px] text-[var(--color-overdue)]">{t("prescription.field.timingRequired")}</p>}
                    </div>
                    <div className="col-span-2 sm:col-span-2 lg:col-span-1">
                      <span className={`${labelClass} lg:sr-only`} aria-hidden>{t("prescription.field.food")}</span>
                      <CodeSelect key={`${r.key}-food`} label={`${t("prescription.field.food")} ${i + 1}`} value={r.food} options={foodOptions} onChange={(food) => update(r.key, { food })} />
                    </div>
                    <div>
                      <span className={`${labelClass} lg:sr-only`} aria-hidden>{t("prescription.field.days")}</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        aria-label={`${t("prescription.field.days")} ${i + 1}`}
                        aria-invalid={problems.days || undefined}
                        maxLength={3}
                        className={`${inputClass} num ${problems.days ? "border-[var(--color-overdue)]" : ""}`}
                        value={r.days}
                        onChange={(e) => update(r.key, { days: e.target.value.replace(/\D/g, "") })}
                      />
                    </div>
                    <div>
                      <span className={`${labelClass} lg:sr-only`} aria-hidden>{t("prescription.field.quantity")}</span>
                      <input
                        type="text"
                        aria-label={`${t("prescription.field.quantity")} ${i + 1}`}
                        maxLength={20}
                        className={`${inputClass} num`}
                        value={r.quantity}
                        onChange={(e) => update(r.key, { quantity: e.target.value, quantityEdited: e.target.value.trim() !== "" })}
                      />
                    </div>
                    <div className="col-span-2 flex justify-end sm:col-span-4 lg:col-span-1">
                      {(rows.length > 1 || isFilled(r)) && (
                        <button
                          type="button"
                          onClick={() => removeRow(r.key)}
                          aria-label={t("prescription.item.remove", { n: i + 1 })}
                          title={t("prescription.item.remove", { n: i + 1 })}
                          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-buttons)] text-[var(--color-charcoal)] hover:bg-[var(--color-overdue-surface)] hover:text-[var(--color-overdue)]"
                        >
                          <Trash size={17} aria-hidden />
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
            <button type="button" className={buttonSecondary} onClick={addRow}>
              <Plus size={14} weight="bold" aria-hidden /> {t("prescription.item.add")}
            </button>
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <section aria-labelledby="rx-instructions" className={sectionCard}>
              <SectionHeading id="rx-instructions" n={3}>{t("prescription.section.instructions")}</SectionHeading>
              <div className="grid gap-0.5">
                {Object.entries(RX_INSTRUCTIONS).map(([code, label]) => (
                  <label key={code} className={checkboxRow}>
                    <input type="checkbox" className="mt-1 h-4 w-4 accent-[var(--color-primary)]" checked={instructions.includes(code)} onChange={() => toggle(instructions, setInstructions, code)} />
                    <span>{label[locale]}</span>
                  </label>
                ))}
                {customInstructions.map((text) => (
                  <label key={text} className={checkboxRow}>
                    <input type="checkbox" className="mt-1 h-4 w-4 accent-[var(--color-primary)]" checked onChange={() => toggle(instructions, setInstructions, text)} />
                    <span>{text}</span>
                  </label>
                ))}
              </div>
              <ChipInput
                placeholder={t("prescription.instructions.placeholder")}
                addLabel={t("prescription.instructions.add")}
                onAdd={(v) => !instructions.includes(v) && setInstructions([...instructions, v])}
              />
            </section>

            <section aria-labelledby="rx-tests" className={sectionCard}>
              <SectionHeading id="rx-tests" n={4}>{t("prescription.section.tests")}</SectionHeading>
              <div className="grid max-h-80 grid-cols-1 gap-0.5 overflow-y-auto rounded-xl border border-[var(--color-border)] p-1.5 sm:grid-cols-2">
                {[...RX_TESTS, ...customTests].map((test) => (
                  <label key={test} className={`${checkboxRow} text-[13px]`}>
                    <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--color-primary)]" checked={tests.includes(test)} onChange={() => toggle(tests, setTests, test)} />
                    <span>{test}</span>
                  </label>
                ))}
              </div>
              <ChipInput
                placeholder={t("prescription.tests.placeholder")}
                addLabel={t("prescription.tests.add")}
                onAdd={(v) => !tests.includes(v) && setTests([...tests, v.slice(0, 80)])}
              />
            </section>
          </div>

          <section aria-labelledby="rx-notes" className={sectionCard}>
            <SectionHeading id="rx-notes" n={5}>{t("prescription.section.notes")}</SectionHeading>
            <textarea
              aria-labelledby="rx-notes"
              rows={3}
              maxLength={2000}
              placeholder={t("prescription.notes.placeholder")}
              className={`${inputClass} py-2`}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </section>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] bg-[var(--color-surface-1)] px-5 py-3">
          <label className="flex items-center gap-2 text-[13px] font-medium text-[var(--color-charcoal)]">
            {t("prescription.language.label")}
            <select className={`${inputClass} w-auto`} value={language} onChange={(e) => setLanguage(e.target.value as RxLanguage)}>
              {RX_LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {RX_LANGUAGE_NAMES[l]}
                </option>
              ))}
            </select>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {message && (
              <p role={message.tone === "error" ? "alert" : "status"} className={`text-[13px] ${message.tone === "error" ? "text-[var(--color-overdue)]" : "text-[var(--color-on-track)]"}`}>
                {message.text}
              </p>
            )}
            <button type="button" className={buttonSecondary} onClick={onClose} disabled={busy}>
              {t("common.cancel")}
            </button>
            <button type="button" className={buttonSecondary} onClick={() => submit(false)} disabled={busy}>
              {busy ? t("prescription.saving") : t("prescription.save")}
            </button>
            <button type="button" className={buttonPrimary} onClick={() => submit(true)} disabled={busy}>
              {t("prescription.saveAndPrint")}
            </button>
          </div>
        </footer>
      </div>
    </PatientDetailDialog>
  );
}
