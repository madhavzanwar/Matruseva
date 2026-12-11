import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import { getCurrentUser, isDemoActive } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { makeTranslator } from "@/lib/i18n/translate";
import type { Translator } from "@/lib/i18n/translate-client";
import { formatDate, formatGravidaPara, parseLocalDate } from "@/lib/format";
import { gestationalAge, formatGALocalized } from "@/lib/pregnancy";
import { todayInClinicTimezone, toISODate } from "@/lib/today";
import { localizeFlags, patientFlags, sortFlags, vitalsFlags } from "@/lib/clinical";
import { careEventName, careStatusLabel, followUpRiskLabel } from "@/lib/clinicalLabels";
import { getPrescription, type PrescriptionRecord } from "@/lib/prescriptionData";
import { loadPrintContext, type PrintContext } from "@/lib/prescriptionPrintData";
import {
  EXAM_FIELDS,
  RX_LANGUAGES,
  RX_LANGUAGE_NAMES,
  daysLabel,
  foodLabel,
  formLabel,
  instructionLabel,
  prescriptionWhatsAppMessage,
  timingLabel,
  timingPattern,
  type RxLanguage,
} from "@/lib/prescription";
import { PrescriptionPrintButton } from "@/components/PrescriptionPrintToolbar";
import { PrescriptionWhatsApp } from "@/components/PrescriptionWhatsApp";

const H2 = "mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-[var(--color-primary)]";
const SHEET =
  "rpt-doc mx-auto max-w-3xl space-y-3.5 rounded-2xl border border-[var(--color-border)] bg-white p-6 shadow-md sm:p-8 print:max-w-none print:space-y-2.5 print:rounded-none print:border-none print:p-0 print:shadow-none";
const DT = "text-[10px] text-slate-500";

const MAX_VISITS = 3;
const MAX_CARE = 4;
const MAX_ALERTS = 6;
const DANGER_SIGNS = ["bleeding", "water", "headache", "pain", "movement", "fits"] as const;

function Unavailable({ text }: { text: string }) {
  return <p role="alert" className="mx-auto max-w-3xl p-6 text-[14px] text-[var(--color-overdue)]">{text}</p>;
}

export default async function PrescriptionPrintPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; rxId: string }>;
  searchParams: Promise<{ lang?: string; print?: string; summary?: string }>;
}) {
  const [{ id, rxId }, query] = await Promise.all([params, searchParams]);
  const isDemo = isDemoActive(await cookies());
  const { t } = await getT();
  const me = await getCurrentUser();
  const [rx, ctx] = await Promise.all([getPrescription(id, rxId, isDemo), loadPrintContext(id, isDemo, me.clinicName, me.clinicId)]);
  if (rx === "error" || ctx === "error") return <Unavailable text={t("prescription.print.unavailable")} />;
  if (!rx || !ctx) notFound();

  const lang: RxLanguage = (RX_LANGUAGES as readonly string[]).includes(query.lang ?? "") ? (query.lang as RxLanguage) : rx.language;
  const withSummary = query.summary !== "0";
  const p = makeTranslator(lang);
  const doctor = rx.doctorName ?? me.fullName;
  const href = (next: { lang?: RxLanguage; summary?: boolean }) =>
    `/patients/${id}/prescriptions/${rxId}?lang=${next.lang ?? lang}${(next.summary ?? withSummary) ? "" : "&summary=0"}`;

  const whatsapp = prescriptionWhatsAppMessage(rx, {
    lang,
    t: p,
    patientName: ctx.patient.name,
    clinicName: ctx.clinic.name,
    doctorName: doctor,
    date: formatDate(rx.prescribedOn, lang),
  });

  const segment = (active: boolean) =>
    `px-3 py-1.5 text-[13px] font-medium ${active ? "bg-[var(--color-primary)] text-white" : "hover:text-[var(--color-primary)]"}`;

  return (
    <div className="min-h-screen bg-[var(--color-surface-1)]/60 px-3 py-6 text-[var(--color-foreground)] sm:px-6 print:min-h-0 print:bg-white print:p-0">
      <div className="mx-auto mb-4 flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 py-2.5 shadow-xs print:hidden">
        <Link href={`/patients/${id}#prescriptions`} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--color-charcoal)] hover:text-[var(--color-primary)]">
          <ArrowLeft size={16} weight="bold" aria-hidden />
          <span>{t("prescription.print.back")}</span>
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <nav aria-label={t("prescription.print.language")} className="flex overflow-hidden rounded-[var(--radius-buttons)] border border-[var(--color-border)]">
            {RX_LANGUAGES.map((l) => (
              <Link key={l} href={href({ lang: l })} replace aria-current={l === lang ? "true" : undefined} className={segment(l === lang)}>
                {RX_LANGUAGE_NAMES[l]}
              </Link>
            ))}
          </nav>
          <nav aria-label={t("prescription.print.pages")} className="flex overflow-hidden rounded-[var(--radius-buttons)] border border-[var(--color-border)]">
            <Link href={href({ summary: false })} replace aria-current={!withSummary ? "true" : undefined} className={segment(!withSummary)}>
              {t("prescription.print.rxOnly")}
            </Link>
            <Link href={href({ summary: true })} replace aria-current={withSummary ? "true" : undefined} className={segment(withSummary)}>
              {t("prescription.print.withSummary")}
            </Link>
          </nav>
          <PrescriptionWhatsApp key={lang} message={whatsapp} phone={ctx.patient.phone} />
          <PrescriptionPrintButton autoPrint={query.print === "1"} />
        </div>
      </div>

      <div lang={lang} className="space-y-6 print:space-y-0">
        <PrescriptionSheet rx={rx} ctx={ctx} p={p} lang={lang} doctor={doctor} isDemo={isDemo} />
        {withSummary && <SummarySheet rx={rx} ctx={ctx} p={p} lang={lang} />}
      </div>
    </div>
  );
}

function PrescriptionSheet({ rx, ctx, p, lang, doctor, isDemo }: { rx: PrescriptionRecord; ctx: PrintContext; p: Translator; lang: RxLanguage; doctor: string; isDemo: boolean }) {
  const { patient, clinic } = ctx;
  const prescribedOn = parseLocalDate(rx.prescribedOn);
  const ga = patient.lmp && !patient.closed ? gestationalAge(parseLocalDate(patient.lmp), prescribedOn) : null;
  const gaLabel = ga && ga.weeks >= 0 && ga.weeks <= 44 ? formatGALocalized(ga, p) : null;
  const c = rx.consultation;
  const exam = EXAM_FIELDS.filter((f) => c[f]);
  const hasConsultation = Boolean(c.complaint || c.diagnosis || exam.length);

  return (
    <article aria-label={p("prescription.print.title")} className={SHEET}>
      {isDemo && <p className="rounded-lg bg-[var(--color-due-surface)] px-3 py-1.5 text-[12px] font-semibold text-[var(--color-due)]">{p("prescription.print.demo")}</p>}
      <header className="rpt-card flex flex-wrap items-end justify-between gap-3 border-b-2 border-[var(--color-primary)] pb-3">
        <div>
          <p className="text-[20px] font-bold tracking-tight text-[var(--color-primary)]">{clinic.name}</p>
          <p className="text-[13px] font-semibold text-slate-800">
            {doctor}
            {rx.doctorDegree ? <span className="font-normal">, {rx.doctorDegree}</span> : null}
          </p>
          {(clinic.city || clinic.phone) && <p className="num text-[11px] text-[var(--color-charcoal)]">{[clinic.city, clinic.phone].filter(Boolean).join(" · ")}</p>}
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
          <dt className={DT}>{p("prescription.print.patient")}</dt>
          <dd className="text-[14px] font-semibold">{patient.name}</dd>
          {patient.address && <dd className="text-[12px] text-[var(--color-charcoal)]">{patient.address}</dd>}
        </div>
        <div>
          <dt className={DT}>{p("prescription.print.age")}</dt>
          <dd className="num font-semibold">{patient.age ?? "—"}</dd>
        </div>
        <div>
          <dt className={DT}>{p("prescription.print.regNo")}</dt>
          <dd className="num font-semibold">{patient.clinicPatientNo ?? "—"}</dd>
        </div>
        {gaLabel && (
          <div>
            <dt className={DT}>{p("prescription.print.ga")}</dt>
            <dd className="num font-semibold">{gaLabel}</dd>
          </div>
        )}
      </dl>

      {hasConsultation && (
        <section className="rpt-card space-y-1.5 rounded-xl border border-slate-200 p-3 text-[12.5px]">
          {c.complaint && (
            <p>
              <span className="font-semibold">{p("prescription.field.complaint")}: </span>
              <span className="whitespace-pre-line">{c.complaint}</span>
            </p>
          )}
          {exam.length > 0 && (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3 print:grid-cols-3">
              {exam.map((f) => (
                <div key={f}>
                  <dt className={DT}>{p(`prescription.field.${f}`)}</dt>
                  <dd>{c[f]}</dd>
                </div>
              ))}
            </dl>
          )}
          {c.diagnosis && (
            <p>
              <span className="font-semibold">{p("prescription.field.diagnosis")}: </span>
              {c.diagnosis}
            </p>
          )}
        </section>
      )}

      {rx.items.length > 0 && (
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
                  <td className="num py-1.5 pr-2 text-slate-500">{i + 1}</td>
                  <td className="py-1.5 pr-3">
                    {item.form && <span className="mr-1 text-[12px] text-slate-600">{formLabel(item.form, lang)}</span>}
                    <span className="font-semibold">{item.medicine}</span>
                  </td>
                  <td className="py-1.5 pr-3">
                    {timingPattern(item.timing) && <span className="num mr-1.5 font-semibold">{timingPattern(item.timing)}</span>}
                    <span>{timingLabel(item.timing, lang)}</span>
                    {item.food && <span className="block text-[12px] text-slate-600">{foodLabel(item.food, lang)}</span>}
                  </td>
                  <td className="num py-1.5 pr-3">{daysLabel(item.days, lang) || "—"}</td>
                  <td className="num py-1.5">{item.quantity ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {(rx.instructions.length > 0 || rx.tests.length > 0) && (
        <div className="grid gap-3 sm:grid-cols-2 print:grid-cols-2">
          {rx.instructions.length > 0 && (
            <section className="rpt-card">
              <h2 className={H2}>{p("prescription.print.instructions")}</h2>
              <ul className="list-disc space-y-0.5 pl-5 text-[12.5px]">
                {rx.instructions.map((ins) => (
                  <li key={ins}>{instructionLabel(ins, lang)}</li>
                ))}
              </ul>
            </section>
          )}
          {rx.tests.length > 0 && (
            <section className="rpt-card">
              <h2 className={H2}>{p("prescription.print.tests")}</h2>
              <p className="text-[12.5px]">{rx.tests.join(" · ")}</p>
            </section>
          )}
        </div>
      )}

      {rx.notes && (
        <section className="rpt-card">
          <h2 className={H2}>{p("prescription.print.notes")}</h2>
          <p className="whitespace-pre-line text-[12.5px]">{rx.notes}</p>
        </section>
      )}

      <footer className="rpt-card flex items-end justify-between gap-6 pt-8">
        <p className="max-w-sm text-[11px] text-[var(--color-charcoal)]">{p("prescription.print.footer")}</p>
        <div className="min-w-48 border-t border-slate-400 pt-1 text-center text-[11px] text-slate-600">
          {p("prescription.print.signature")}
          <span className="block font-semibold text-slate-800">{doctor}</span>
        </div>
      </footer>
    </article>
  );
}

/** Page 2: a one-page clinical summary, bounded so the whole print stays within two A4 pages. */
function SummarySheet({ rx, ctx, p, lang }: { rx: PrescriptionRecord; ctx: PrintContext; p: Translator; lang: RxLanguage }) {
  const { patient, clinic, visits } = ctx;
  const today = todayInClinicTimezone();
  const lmp = patient.lmp ? parseLocalDate(patient.lmp) : null;
  const ga = lmp && !patient.closed ? gestationalAge(lmp, today) : null;
  const eddIso = patient.edd ?? (lmp ? toISODate(new Date(lmp.getFullYear(), lmp.getMonth(), lmp.getDate() + 280)) : null);
  const latest = visits[0];
  const flags = localizeFlags(
    sortFlags([
      ...(latest ? vitalsFlags({ bpSys: latest.bp_sys, bpDia: latest.bp_dia, hb: latest.hb, fhr: latest.fhr }) : []),
      ...patientFlags({ age: patient.age, gravida: patient.gravida, rhNegative: patient.rhNegative, bloodGroup: patient.bloodGroup, gaWeeks: ga?.weeks ?? null, questionnaire: patient.questionnaire }),
    ]),
    p,
  );
  const open = ctx.careEvents
    .filter((e) => e.status === "overdue" || e.status === "due" || e.status === "upcoming")
    .sort((a, b) => Number(b.status === "overdue") - Number(a.status === "overdue") || Number(b.status === "due") - Number(a.status === "due") || a.dueFrom.localeCompare(b.dueFrom));
  const care = open.slice(0, MAX_CARE);
  const recent = visits.slice(0, MAX_VISITS);
  const d = (iso: string | null) => (iso ? formatDate(iso, lang) : "—");

  return (
    <article aria-label={p("prescription.summary.title")} className={`${SHEET} print:break-before-page`}>
      <header className="rpt-card flex flex-wrap items-end justify-between gap-3 border-b-2 border-[var(--color-primary)] pb-2.5">
        <div>
          <p className="text-[16px] font-bold tracking-tight text-[var(--color-primary)]">{clinic.name}</p>
          <h1 className="text-[15px] font-semibold text-slate-800">{p("prescription.summary.title")}</h1>
        </div>
        <p className="num text-right text-[12px] text-[var(--color-charcoal)]">
          <span className="block text-[13px] font-semibold text-slate-800">{patient.name}</span>
          {[patient.clinicPatientNo, formatDate(rx.prescribedOn, lang)].filter(Boolean).join(" · ")}
        </p>
      </header>

      <section className="rpt-card">
        <h2 className={H2}>{p("prescription.summary.pregnancy")}</h2>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[12.5px] sm:grid-cols-3 print:grid-cols-3">
          <div><dt className={DT}>{p("prescription.summary.lmp")}</dt><dd className="num font-semibold">{d(patient.lmp)}</dd></div>
          <div><dt className={DT}>{p("prescription.summary.edd")}</dt><dd className="num font-semibold">{d(eddIso)}</dd></div>
          <div>
            <dt className={DT}>{p("prescription.summary.ga")}</dt>
            <dd className="num font-semibold">{patient.closed ? p("prescription.summary.delivered") : ga && ga.weeks >= 0 && ga.weeks <= 44 ? formatGALocalized(ga, p) : "—"}</dd>
          </div>
          <div><dt className={DT}>{p("prescription.summary.gp")}</dt><dd className="num font-semibold">{formatGravidaPara(patient.gravida, patient.para) || "—"}</dd></div>
          <div>
            <dt className={DT}>{p("prescription.summary.bloodGroup")}</dt>
            <dd className="num font-semibold">
              {patient.bloodGroup ?? "—"}
              {patient.rhNegative && <span className="ml-1 text-[var(--color-overdue)]">· {p("prescription.summary.rhNegative")}</span>}
            </dd>
          </div>
          {ctx.risk && <div><dt className={DT}>{p("prescription.summary.followUp")}</dt><dd className="font-semibold">{followUpRiskLabel(ctx.risk, p)}</dd></div>}
        </dl>
      </section>

      <section className="rpt-card">
        <h2 className={H2}>{p("prescription.summary.alerts")}</h2>
        {flags.length ? (
          <ul className="flex flex-wrap gap-1.5 text-[12px]">
            {flags.slice(0, MAX_ALERTS).map((f) => (
              <li key={f.code} className={`rounded-full px-2.5 py-0.5 font-medium ${f.severity === "critical" ? "bg-[var(--color-overdue-surface)] text-[var(--color-overdue)]" : "bg-[var(--color-due-surface)] text-[var(--color-due)]"}`}>
                {f.label}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[12.5px] text-[var(--color-charcoal)]">{p("prescription.summary.noAlerts")}</p>
        )}
      </section>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] print:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section className="rpt-card">
          <h2 className={H2}>{p("prescription.summary.visits")}</h2>
          {recent.length ? (
            <table className="num w-full border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-slate-300 text-left text-[10.5px] text-slate-500">
                  <th className="py-1 pr-2 font-medium">{p("prescription.summary.date")}</th>
                  <th className="py-1 pr-2 font-medium">{p("prescription.summary.bp")}</th>
                  <th className="py-1 pr-2 font-medium">{p("prescription.summary.hb")}</th>
                  <th className="py-1 pr-2 font-medium">{p("prescription.summary.weight")}</th>
                  <th className="py-1 font-medium">{p("prescription.summary.fhr")}</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((v) => (
                  <tr key={v.id} className="border-b border-slate-200">
                    <td className="py-1 pr-2 whitespace-nowrap">{formatDate(v.visit_date, lang)}</td>
                    <td className="py-1 pr-2">{v.bp_sys && v.bp_dia ? `${v.bp_sys}/${v.bp_dia}` : "—"}</td>
                    <td className="py-1 pr-2">{v.hb ?? "—"}</td>
                    <td className="py-1 pr-2">{v.weight ?? "—"}</td>
                    <td className="py-1">{v.fhr ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-[12.5px] text-[var(--color-charcoal)]">{p("prescription.summary.noVisits")}</p>
          )}
        </section>

        <section className="rpt-card">
          <h2 className={H2}>{p("prescription.summary.upcoming")}</h2>
          {ctx.nextVisit && !patient.closed && <p className="num mb-1 text-[12.5px] font-semibold">{p("prescription.summary.nextVisit", { date: d(ctx.nextVisit) })}</p>}
          {care.length ? (
            <ul className="space-y-1 text-[12px]">
              {care.map((e) => (
                <li key={`${e.name}-${e.dueFrom}`}>
                  <span className="font-medium">{careEventName(e.name, p)}</span>{" "}
                  <span className={e.status === "overdue" ? "text-[var(--color-overdue)]" : "text-[var(--color-charcoal)]"}>
                    · {careStatusLabel(e.status, p)} · {p("prescription.summary.dueBy", { date: formatDate(e.dueTo, lang) })}
                  </span>
                </li>
              ))}
              {open.length > MAX_CARE && <li className="text-[var(--color-charcoal)]">{p("prescription.summary.more", { count: open.length - MAX_CARE })}</li>}
            </ul>
          ) : (
            !ctx.nextVisit && <p className="text-[12.5px] text-[var(--color-charcoal)]">{p("prescription.summary.noUpcoming")}</p>
          )}
        </section>
      </div>

      {!patient.closed && (
        <section className="rpt-card rounded-xl border-2 border-[var(--color-overdue)]/50 bg-[var(--color-overdue-surface)] p-3">
          <h2 className="mb-1 text-[13px] font-semibold text-[var(--color-overdue)]">{p("prescription.summary.dangerTitle")}</h2>
          <ul className="grid list-disc grid-cols-1 gap-x-6 gap-y-0.5 pl-5 text-[12.5px] sm:grid-cols-2 print:grid-cols-2">
            {DANGER_SIGNS.map((k) => (
              <li key={k}>{p(`prescription.summary.danger.${k}`)}</li>
            ))}
          </ul>
        </section>
      )}

      <p className="rpt-card text-[10.5px] text-[var(--color-charcoal)]">{p("prescription.summary.footer", { date: formatDate(toISODate(today), lang) })}</p>
    </article>
  );
}
