"use client";

import { useRef, useState, useTransition } from "react";
import { CalendarDots } from "@phosphor-icons/react";
import { rescheduleCareEvent } from "@/app/(app)/patients/[id]/actions";
import { showToast } from "@/components/Toaster";
import { buttonPrimary, buttonSecondary } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";
import { parseLocalDate } from "@/lib/format";
import { toISODate } from "@/lib/today";

const DAY = 86_400_000;
const MAX_DAYS = 315;

const addDays = (iso: string, days: number) => {
  const d = parseLocalDate(iso);
  return toISODate(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days));
};
const daysBetween = (from: string, to: string) => Math.round((parseLocalDate(to).getTime() - parseLocalDate(from).getTime()) / DAY);

/** Doctor-only: move one schedule item's window for this patient, or restore the standard one. */
export function RescheduleCareEventButton({
  careEventId, patientId, itemName, dueFrom, dueTo, lmp, edited,
}: {
  careEventId: string;
  patientId: string;
  itemName: string;
  dueFrom: string;
  dueTo: string;
  lmp: string;
  edited: boolean;
}) {
  const t = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  const [from, setFrom] = useState(dueFrom);
  const [to, setTo] = useState(dueTo);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const maxDate = addDays(lmp, MAX_DAYS);
  const week = (iso: string) => (iso >= lmp ? Math.floor(daysBetween(lmp, iso) / 7) : null);

  function open() {
    setFrom(dueFrom);
    setTo(dueTo);
    setError(null);
    dialog.current?.showModal();
  }

  async function save(dates: { dueFrom: string; dueTo: string } | null) {
    setError(null);
    if (dates && dates.dueTo < dates.dueFrom) {
      setError(t("patientDetail.reschedule.error.order"));
      return;
    }
    try {
      const result = await rescheduleCareEvent(careEventId, patientId, dates);
      if (result.error) {
        setError(result.error);
        return;
      }
      dialog.current?.close();
      showToast(t(dates ? "patientDetail.reschedule.saved" : "patientDetail.reschedule.resetDone"));
    } catch {
      setError(t("patientDetail.reschedule.error.failed"));
    }
  }

  const fromWeek = week(from);
  const toWeek = week(to);

  return (
    <>
      <button
        type="button"
        onClick={open}
        className={`${buttonSecondary} min-h-11 min-w-11 px-2.5`}
        aria-label={t("patientDetail.reschedule.buttonFor", { item: itemName })}
        title={t("patientDetail.reschedule.button")}
      >
        <CalendarDots size={17} weight="bold" aria-hidden />
      </button>
      <dialog
        ref={dialog}
        aria-label={t("patientDetail.reschedule.title", { item: itemName })}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-5 text-left text-[var(--color-foreground)] shadow-xl backdrop:bg-black/60"
        onClose={() => setError(null)}
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            startTransition(() => save({ dueFrom: from, dueTo: to }));
          }}
        >
          <div>
            <h3 className="text-[15px] font-semibold">{t("patientDetail.reschedule.title", { item: itemName })}</h3>
            <p className="mt-1 text-[12.5px] text-[var(--color-charcoal)]">{t("patientDetail.reschedule.hint")}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1.5 text-[13px] font-medium">
              {t("patientDetail.reschedule.from")}
              <input
                type="date"
                name="dueFrom"
                required
                min={lmp}
                max={maxDate}
                value={from}
                onChange={(e) => {
                  const next = e.target.value;
                  // Keep the window's length when the start moves.
                  if (next && from && to) setTo(addDays(next, Math.max(0, daysBetween(from, to))));
                  setFrom(next);
                }}
                className="num min-h-11 rounded-xl border border-[var(--color-border-strong)] px-3"
              />
              {fromWeek !== null && <span className="text-[12px] font-normal text-[var(--color-charcoal)]">{t("patientDetail.reschedule.week", { week: fromWeek })}</span>}
            </label>
            <label className="grid gap-1.5 text-[13px] font-medium">
              {t("patientDetail.reschedule.to")}
              <input
                type="date"
                name="dueTo"
                required
                min={from || lmp}
                max={maxDate}
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="num min-h-11 rounded-xl border border-[var(--color-border-strong)] px-3"
              />
              {toWeek !== null && <span className="text-[12px] font-normal text-[var(--color-charcoal)]">{t("patientDetail.reschedule.week", { week: toWeek })}</span>}
            </label>
          </div>
          <p className="text-[12px] text-[var(--color-charcoal)]">{t("patientDetail.reschedule.keepNote")}</p>
          {error && <p role="alert" className="text-[13px] text-[var(--color-overdue)]">{error}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {edited ? (
              <button type="button" className={`${buttonSecondary} min-h-11`} disabled={pending} onClick={() => startTransition(() => save(null))}>
                {t("patientDetail.reschedule.reset")}
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button type="button" className={`${buttonSecondary} min-h-11`} disabled={pending} onClick={() => dialog.current?.close()}>
                {t("common.cancel")}
              </button>
              <button type="submit" className={`${buttonPrimary} min-h-11`} disabled={pending || !from || !to}>
                {pending ? t("patientDetail.reschedule.saving") : t("patientDetail.reschedule.save")}
              </button>
            </div>
          </div>
        </form>
      </dialog>
    </>
  );
}
