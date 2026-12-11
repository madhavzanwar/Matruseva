"use client";

import { useEffect } from "react";
import { Printer } from "@phosphor-icons/react";
import { useT } from "@/lib/i18n/provider";
import { buttonPrimary } from "@/components/ui";

/** Print button; with `autoPrint` (after "Save and print") the print dialog opens once on arrival. */
export function PrescriptionPrintButton({ autoPrint }: { autoPrint: boolean }) {
  const t = useT();
  useEffect(() => {
    if (!autoPrint) return;
    // Drop ?print=1 so a refresh or Back does not print again.
    const url = new URL(window.location.href);
    url.searchParams.delete("print");
    window.history.replaceState(window.history.state, "", url);
    const timer = setTimeout(() => window.print(), 300);
    return () => clearTimeout(timer);
  }, [autoPrint]);
  return (
    <button type="button" onClick={() => window.print()} className={`${buttonPrimary} min-h-9 px-3.5 text-[13px]`}>
      <Printer size={15} weight="bold" aria-hidden />
      <span>{t("prescription.print.printButton")}</span>
    </button>
  );
}
