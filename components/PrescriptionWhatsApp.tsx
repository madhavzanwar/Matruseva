"use client";

import { useState } from "react";
import { WhatsappLogo, X } from "@phosphor-icons/react";
import { PatientDetailDialog } from "@/components/PatientDetailDialog";
import { buttonPrimary, buttonSecondary, inputClass, labelClass } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";
import { normalizeIndianPhone } from "@/lib/whatsapp";

/**
 * Sends the patient's medicines on WhatsApp. The doctor reviews (and may edit) the
 * message, confirms the number and consent, copies it, then opens the chat. The
 * message never goes into the link, so it is not stored in browser history or
 * sent anywhere until the doctor pastes it in the chat.
 */
export function PrescriptionWhatsApp({ message, phone }: { message: string; phone: string | null }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(message);
  const [consent, setConsent] = useState(false);
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");
  const normalized = phone ? normalizeIndianPhone(phone) : null;
  const chatUrl = normalized ? `https://wa.me/${normalized}` : null;

  const close = () => {
    setOpen(false);
    setConsent(false);
    setCopy("idle");
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setText(message);
          setOpen(true);
        }}
        className={`${buttonSecondary} min-h-9 px-3.5 text-[13px]`}
      >
        <WhatsappLogo size={16} weight="bold" className="text-[#1f9d55]" aria-hidden />
        <span>{t("prescription.whatsapp.button")}</span>
      </button>
      {open && (
        <PatientDetailDialog label={t("prescription.whatsapp.title")} onClose={close}>
          <div className="w-full max-w-lg space-y-3 rounded-[var(--radius-cards)] bg-[var(--color-background)] p-5 text-[var(--color-foreground)] shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-[17px] font-semibold">{t("prescription.whatsapp.title")}</h2>
              <button type="button" onClick={close} className={`${buttonSecondary} min-h-9 px-2.5`} aria-label={t("common.close")}>
                <X size={15} weight="bold" aria-hidden />
              </button>
            </div>
            {chatUrl ? (
              <p className="num text-[13px] font-medium">{t("prescription.whatsapp.recipient", { phone: `+${normalized}` })}</p>
            ) : (
              <p role="alert" className="text-[13px] text-[var(--color-overdue)]">{t("prescription.whatsapp.noPhone")}</p>
            )}
            <div>
              <label htmlFor="rx-wa-message" className={labelClass}>{t("prescription.whatsapp.review")}</label>
              <textarea
                id="rx-wa-message"
                rows={10}
                maxLength={4000}
                className={`${inputClass} py-2 text-[14px]`}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setCopy("idle");
                }}
              />
              <p className="mt-1 text-[12px] text-[var(--color-charcoal)]">{t("prescription.whatsapp.privacy")}</p>
            </div>
            <label className="flex cursor-pointer items-start gap-2.5 text-[13px]">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--color-primary)]" checked={consent} disabled={!chatUrl} onChange={(e) => setConsent(e.target.checked)} />
              <span>{t("prescription.whatsapp.consent")}</span>
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className={buttonSecondary}
                disabled={!consent || !text.trim()}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(text);
                    setCopy("copied");
                  } catch {
                    setCopy("failed");
                  }
                }}
              >
                {t("prescription.whatsapp.copy")}
              </button>
              {chatUrl && consent && copy === "copied" ? (
                <a href={chatUrl} target="_blank" rel="noreferrer" className={buttonPrimary}>
                  <WhatsappLogo size={16} weight="bold" aria-hidden />
                  {t("prescription.whatsapp.open")}
                </a>
              ) : (
                <button type="button" className={buttonPrimary} disabled>
                  <WhatsappLogo size={16} weight="bold" aria-hidden />
                  {t("prescription.whatsapp.open")}
                </button>
              )}
            </div>
            {copy !== "idle" && (
              <p role={copy === "failed" ? "alert" : "status"} className={`text-[13px] ${copy === "failed" ? "text-[var(--color-overdue)]" : "text-[var(--color-on-track)]"}`}>
                {t(copy === "copied" ? "prescription.whatsapp.copied" : "prescription.whatsapp.copyFailed")}
              </p>
            )}
          </div>
        </PatientDetailDialog>
      )}
    </>
  );
}
