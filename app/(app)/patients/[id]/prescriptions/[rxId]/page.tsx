import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser, isDemoActive } from "@/lib/auth";
import { getDemoPatientDetail } from "@/lib/demo-data";
import { getT } from "@/lib/i18n/server";
import { makeTranslator } from "@/lib/i18n/translate";
import { formatDate, parseLocalDate } from "@/lib/format";
import { gestationalAge, formatGALocalized } from "@/lib/pregnancy";
import { getPrescription } from "@/lib/prescriptionData";
import {
  RX_LANGUAGES,
  RX_LANGUAGE_NAMES,
  daysLabel,
  foodLabel,
  formLabel,
  instructionLabel,
  timingLabel,
  timingPattern,
  type RxLanguage,
} from "@/lib/prescription";
import { PrescriptionPrintButton } from "@/components/PrescriptionPrintToolbar";

interface PrintPatient {
  name: string;
  age: number | null;
  clinicPatientNo: string | null;
  phone: string | null;
  address: string | null;
  lmp: string | null;
  closed: boolean;
}

const H2 = "mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-[var(--color-primary)]";

export default async function PrescriptionPrintPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; rxId: string }>;
  searchParams: Promise<{ lang?: string; print?: string }>;
}) {
  const [{ id, rxId }, query] = await Promise.all([params, searchParams]);
  const isDemo = isDemoActive(await cookies());
  const { t } = await getT();
  const [me, rx] = await Promise.all([getCurrentUser(), getPrescription(id, rxId, isDemo)]);

  if (rx === "error") {
    return <p role="alert" className="mx-auto max-w-3xl p-6 text-[14px] text-[var(--color-overdue)]">{t("prescription.print.unavailable")}</p>;
  }
  if (!rx) notFound();

  let patient: PrintPatient | null = null;
  let clinic: { name: string; phone: string | null; city: string | null } = { name: me.clinicName, phone: null, city: null };
  if (isDemo) {
    const demo = getDemoPatientDetail(id);
    if (demo) {
      const p = demo.patient as unknown as Record<string, unknown>;
      patient = {
        name: String(p.name ?? ""),
        age: (p.age as number | null) ?? null,
        clinicPatientNo: (p.clinic_patient_no as string | null) ?? null,
        phone: (p.phone as string | null) ?? null,
        address: (p.address as string | null) ?? null,
        lmp: (p.lmp as string | null) ?? null,
        closed: ["delivered", "closed"].includes(String(p.status ?? "")),
      };
    }
  } else {
    const supabase = await createClient();
    const [pRes, cRes] = await Promise.all([
      supabase.from("patients").select("name, age, clinic_patient_no, phone, address, lmp, status, pregnancy_status").eq("id", id).maybeSingle(),
      supabase.from("clinics").select("name, phone, city").eq("id", me.clinicId).maybeSingle(),
    ]);
    if (pRes.error) {
      return <p role="alert" className="mx-auto max-w-3xl p-6 text-[14px] text-[var(--color-overdue)]">{t("prescription.print.unavailable")}</p>;
    }
    if (pRes.data) {
      const p = pRes.data;
      patient = {
        name: p.name,
        age: p.age,
        clinicPatientNo: p.clinic_patient_no,
        phone: p.phone,
        address: p.address,
        lmp: p.lmp,
        closed: ["delivered", "closed"].includes(p.status) || ["delivered", "closed"].includes(p.pregnancy_status ?? ""),
      };
    }
    if (cRes.data) clinic = cRes.data;
  }
  if (!patient) notFound();

  const lang: RxLanguage = (RX_LANGUAGES as readonly string[]).includes(query.lang ?? "") ? (query.lang as RxLanguage) : rx.language;
  const p = makeTranslator(lang);
  const prescribedOn = parseLocalDate(rx.prescribedOn);
  const ga = patient.lmp && !patient.closed ? gestationalAge(parseLocalDate(patient.lmp), prescribedOn) : null;
  const gaLabel = ga && ga.weeks >= 0 && ga.weeks <= 44 ? formatGALocalized(ga, p) : null;
  const doctor = rx.doctorName ?? me.fullName;

  return (
    <div className="min-h-screen bg-[var(--color-surface-1)]/60 px-3 py-6 text-[var(--color-foreground)] sm:px-6 print:min-h-0 print:bg-white print:p-0">
      <div className="mx-auto mb-4 flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 py-2.5 shadow-xs print:hidden">
        <Link href={`/patients/${id}#prescriptions`} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--color-charcoal)] hover:text-[var(--color-primary)]">
          <ArrowLeft size={16} weight="bold" aria-hidden />
          <span>{t("prescription.print.back")}</span>
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[12px] font-medium text-[var(--color-charcoal)]">{t("prescription.print.language")}</span>
          <nav aria-label={t("prescription.print.language")} className="flex overflow-hidden rounded-[var(--radius-buttons)] border border-[var(--color-border)]">
            {RX_LANGUAGES.map((l) => (
              <Link
                key={l}
                href={`/patients/${id}/prescriptions/${rxId}?lang=${l}`}
                replace
                aria-current={l === lang ? "true" : undefined}
                className={`px-3 py-1.5 text-[13px] font-medium ${l === lang ? "bg-[var(--color-primary)] text-white" : "hover:text-[var(--color-primary)]"}`}
              >
                {RX_LANGUAGE_NAMES[l]}
              </Link>
            ))}
          </nav>
          <PrescriptionPrintButton autoPrint={query.print === "1"} />
        </div>
      </div>

      <article lang={lang} className="rpt-doc mx-auto max-w-3xl space-y-4 rounded-2xl border border-[var(--color-border)] bg-white p-6 shadow-md sm:p-8 print:max-w-none print:space-y-3 print:rounded-none print:border-none print:p-0 print:shadow-none">
        {isDemo && <p className="rounded-lg bg-[var(--color-due-surface)] px-3 py-1.5 text-[12px] font-semibold text-[var(--color-due)]">{p("prescription.print.demo")}</p>}
        <header className="rpt-card flex flex-wrap items-end justify-between gap-3 border-b-2 border-[var(--color-primary)] pb-3">
          <div>
            <p className="text-[20px] font-bold tracking-tight text-[var(--color-primary)]">{clinic.name}</p>
            <p className="text-[13px] font-semibold text-slate-800">
              {doctor}
              {rx.doctorDegree ? <span className="font-normal">, {rx.doctorDegree}</span> : null}
            </p>
            {(clinic.city || clinic.phone) && (
              <p className="num text-[11px] text-[var(--color-charcoal)]">{[clinic.city, clinic.phone].filter(Boolean).join(" · ")}</p>
            )}
          </div>
          <div className="text-right">
            <h1 className="text-[15px] font-semibold text-slate-800">{p("prescription.print.title")}</h1>
            <p className="num text-[12px] text-[var(--color-charcoal)]">
              {p("prescription.print.date")}: {formatDate(rx.prescribedOn, lang)}
            </p>
          </div>
        </header>

        <dl className="rpt-card grid grid-cols-2 gap-x-4 gap-y-1.5 text-[12px] sm:grid-cols-4 print:grid-cols-4">
          <div className="col-span-2">
            <dt className="text-[10px] text-slate-500">{p("prescription.print.patient")}</dt>
            <dd className="text-[14px] font-semibold">{patient.name}</dd>
            {patient.address && <dd className="text-[12px] text-[var(--color-charcoal)]">{patient.address}</dd>}
          </div>
          <div>
            <dt className="text-[10px] text-slate-500">{p("prescription.print.age")}</dt>
            <dd className="num font-semibold">{patient.age ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-[10px] text-slate-500">{p("prescription.print.regNo")}</dt>
            <dd className="num font-semibold">{patient.clinicPatientNo ?? "—"}</dd>
          </div>
          {gaLabel && (
            <div>
              <dt className="text-[10px] text-slate-500">{p("prescription.print.ga")}</dt>
              <dd className="num font-semibold">{gaLabel}</dd>
            </div>
          )}
        </dl>

        <section className="rpt-card">
          <p aria-hidden className="mb-1 font-serif text-[26px] font-bold leading-none text-[var(--color-primary)]">℞</p>
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-slate-300 text-left text-[11px] text-slate-500">
                <th className="w-6 py-1.5 pr-2 font-medium">#</th>
                <th className="py-1.5 pr-3 font-medium">{p("prescription.print.medicine")}</th>
                <th className="py-1.5 pr-3 font-medium">{p("prescription.print.when")}</th>
                <th className="py-1.5 pr-3 font-medium">{p("prescription.print.days")}</th>
                <th className="py-1.5 font-medium">{p("prescription.print.qty")}</th>
              </tr>
            </thead>
            <tbody>
              {rx.items.map((item, i) => (
                <tr key={item.medicine} className="break-inside-avoid border-b border-slate-200 align-top">
                  <td className="num py-2 pr-2 text-slate-500">{i + 1}</td>
                  <td className="py-2 pr-3">
                    {item.form && <span className="mr-1 text-[12px] text-slate-600">{formLabel(item.form, lang)}</span>}
                    <span className="font-semibold">{item.medicine}</span>
                  </td>
                  <td className="py-2 pr-3">
                    {timingPattern(item.timing) && <span className="num mr-1.5 font-semibold">{timingPattern(item.timing)}</span>}
                    <span>{timingLabel(item.timing, lang)}</span>
                    {item.food && <span className="block text-[12px] text-slate-600">{foodLabel(item.food, lang)}</span>}
                  </td>
                  <td className="num py-2 pr-3">{daysLabel(item.days, lang) || "—"}</td>
                  <td className="num py-2">{item.quantity ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {rx.instructions.length > 0 && (
          <section className="rpt-card">
            <h2 className={H2}>{p("prescription.print.instructions")}</h2>
            <ul className="list-disc space-y-0.5 pl-5 text-[13px]">
              {rx.instructions.map((ins) => (
                <li key={ins}>{instructionLabel(ins, lang)}</li>
              ))}
            </ul>
          </section>
        )}

        {rx.tests.length > 0 && (
          <section className="rpt-card">
            <h2 className={H2}>{p("prescription.print.tests")}</h2>
            <p className="text-[13px]">{rx.tests.join(" · ")}</p>
          </section>
        )}

        {rx.notes && (
          <section className="rpt-card">
            <h2 className={H2}>{p("prescription.print.notes")}</h2>
            <p className="whitespace-pre-line text-[13px]">{rx.notes}</p>
          </section>
        )}

        <footer className="rpt-card flex items-end justify-between gap-6 pt-10">
          <p className="max-w-sm text-[11px] text-[var(--color-charcoal)]">{p("prescription.print.footer")}</p>
          <div className="min-w-48 border-t border-slate-400 pt-1 text-center text-[11px] text-slate-600">
            {p("prescription.print.signature")}
            <span className="block font-semibold text-slate-800">{doctor}</span>
          </div>
        </footer>
      </article>
    </div>
  );
}
