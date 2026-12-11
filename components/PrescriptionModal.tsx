"use client";

import dynamic from "next/dynamic";
import { ArrowsClockwise, Prescription } from "@phosphor-icons/react";
import { buttonPrimary, buttonSecondary } from "@/components/ui";
import { LazyModalButton } from "@/components/LazyModalButton";
import { useT } from "@/lib/i18n/provider";
import type { PrescriptionItemInput, RxLanguage } from "@/lib/prescription";

/** Items and advice to start the form with (used by "Repeat"). */
export interface PrescriptionDraft {
  items: PrescriptionItemInput[];
  instructions: string[];
  tests: string[];
  notes: string | null;
  language: RxLanguage;
}

// The form is loaded on demand (first hover / focus / click) to keep it out of the page's initial JS.
const loadModal = () => import("@/components/PrescriptionModalBody");
const PrescriptionModal = dynamic(() => loadModal().then((m) => m.PrescriptionModal), { ssr: false });

export function WritePrescriptionButton({
  patientId,
  patientName,
  draft,
  primary = false,
}: {
  patientId: string;
  patientName: string;
  /** When given, the button repeats this earlier prescription. */
  draft?: PrescriptionDraft;
  primary?: boolean;
}) {
  const t = useT();
  const repeat = Boolean(draft);
  return (
    <LazyModalButton
      preload={loadModal}
      Modal={PrescriptionModal}
      modalProps={{ patientId, patientName, draft }}
      icon={
        repeat ? (
          <ArrowsClockwise size={15} weight="bold" className="text-[var(--color-primary)]" aria-hidden />
        ) : (
          <Prescription size={16} weight="bold" className={primary ? "" : "text-[var(--color-primary)]"} aria-hidden />
        )
      }
      label={t(repeat ? "prescription.button.repeat" : "prescription.button.new")}
      title={t(repeat ? "prescription.button.repeatTitle" : "prescription.button.newTitle")}
      className={repeat ? `${buttonSecondary} min-h-9 px-3 text-[13px]` : `${primary ? buttonPrimary : buttonSecondary} gap-1.5`}
    />
  );
}
