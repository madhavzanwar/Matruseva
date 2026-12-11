import Link from "next/link";
import { Printer } from "@phosphor-icons/react/dist/ssr";
import { Empty, Panel } from "@/components/ui";
import { WritePrescriptionButton } from "@/components/PrescriptionModal";
import { formatShortDate } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { formLabel, timingPattern, timingLabel, type PrescriptionItem } from "@/lib/prescription";
import type { PrescriptionRecord } from "@/lib/prescriptionData";

const toDraftItem = (i: PrescriptionItem) => ({
  medicine: i.medicine,
  form: i.form ?? undefined,
  timing: i.timing,
  food: i.food ?? undefined,
  days: i.days,
  quantity: i.quantity ?? undefined,
});

/** Patient's prescriptions, newest first, with print and repeat. Doctors also get "Write prescription". */
export async function PrescriptionPanel({
  patientId,
  patientName,
  prescriptions,
  unavailable,
  canPrescribe,
}: {
  patientId: string;
  patientName: string;
  prescriptions: PrescriptionRecord[];
  unavailable: boolean;
  canPrescribe: boolean;
}) {
  const { t, locale } = await getT();
  return (
    <div id="prescriptions" className="scroll-mt-20">
      <Panel
        title={t("prescription.panel.title")}
        count={unavailable ? undefined : prescriptions.length}
        action={canPrescribe ? <WritePrescriptionButton patientId={patientId} patientName={patientName} /> : undefined}
      >
        {unavailable ? (
          <p role="alert" className="px-4 py-6 text-center text-[13px] text-[var(--color-overdue)]">{t("prescription.panel.unavailable")}</p>
        ) : prescriptions.length === 0 ? (
          <Empty>{t("prescription.panel.empty")}</Empty>
        ) : (
          <ul>
            {prescriptions.map((rx) => (
              <li key={rx.id} className="border-t border-[var(--color-border)]/70 px-4 py-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[13px]">
                      <time dateTime={rx.prescribedOn} className="num font-semibold">{formatShortDate(rx.prescribedOn, locale)}</time>
                      <span className="text-[var(--color-charcoal)]">
                        {" · "}
                        {t("prescription.history.medicines", { count: rx.items.length })}
                        {rx.doctorName ? ` · ${t("prescription.history.by", { doctor: rx.doctorName })}` : ""}
                      </span>
                    </p>
                    <ul className="mt-1.5 space-y-0.5 text-[13px]">
                      {rx.items.map((item) => (
                        <li key={item.medicine} className="truncate">
                          <span className="text-[var(--color-charcoal)]">{formLabel(item.form, "en")}</span>{" "}
                          <span className="font-medium">{item.medicine}</span>{" "}
                          <span className="num text-[var(--color-charcoal)]">
                            {timingPattern(item.timing) || timingLabel(item.timing, locale)}
                            {item.days ? ` × ${item.days}` : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {canPrescribe && (
                      <WritePrescriptionButton
                        patientId={patientId}
                        patientName={patientName}
                        draft={{ items: rx.items.map(toDraftItem), instructions: rx.instructions, tests: rx.tests, notes: rx.notes, language: rx.language }}
                      />
                    )}
                    <Link
                      href={`/patients/${patientId}/prescriptions/${rx.id}`}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-buttons)] border border-[var(--color-border)] px-3 text-[13px] font-medium hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
                    >
                      <Printer size={15} weight="bold" className="text-[var(--color-primary)]" aria-hidden />
                      {t("prescription.button.print")}
                    </Link>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
