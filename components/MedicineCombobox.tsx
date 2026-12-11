"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useLocale, useT } from "@/lib/i18n/provider";
import { inputClass } from "@/components/ui";
import { daysLabel, filterMedicines, foodLabel, formLabel, timingPattern, type MedicineSuggestion, type RxLanguage } from "@/lib/prescription";

/** "Tab. · 1-0-1 · After food · 5 days" from a library entry, in the UI language. */
export function medicineDefaults(m: MedicineSuggestion, lang: RxLanguage): string {
  return [formLabel(m.form, lang), timingPattern(m.timing) || m.timing, foodLabel(m.food, lang), daysLabel(m.days, lang)]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Medicine name input with type-ahead over the clinic's previously prescribed
 * medicines. Suggestions appear from the first letter; picking one hands the
 * whole library entry back so the row can prefill form, schedule and days.
 */
export function MedicineCombobox({
  value,
  library,
  onChange,
  onPick,
  label,
  invalid,
  autoFocus,
}: {
  value: string;
  library: readonly MedicineSuggestion[];
  onChange: (name: string) => void;
  onPick: (medicine: MedicineSuggestion) => void;
  label: string;
  invalid?: boolean;
  autoFocus?: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  const id = useId();
  const listId = `${id}-list`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  // A passive effect runs after the dialog's showModal(), which would otherwise take focus back.
  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);
  const matches = useMemo(() => filterMedicines(library, value), [library, value]);
  const showList = open && matches.length > 0;
  const isNew = open && value.trim().length >= 2 && matches.length === 0 &&
    !library.some((m) => m.name.toLowerCase() === value.trim().toLowerCase());

  const pick = (m: MedicineSuggestion) => {
    onPick(m);
    setOpen(false);
  };

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        role="combobox"
        aria-label={label}
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList ? `${listId}-${active}` : undefined}
        aria-invalid={invalid || undefined}
        autoComplete="off"
        spellCheck={false}
        ref={inputRef}
        maxLength={120}
        placeholder={t("prescription.field.medicinePlaceholder")}
        value={value}
        className={`${inputClass} ${invalid ? "border-[var(--color-overdue)]" : ""}`}
        onChange={(e) => {
          onChange(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            if (showList) e.stopPropagation(); // close the list, not the dialog
            setOpen(false);
          } else if (!showList) {
            if (e.key === "ArrowDown") setOpen(true);
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) => (i + 1) % matches.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => (i - 1 + matches.length) % matches.length);
          } else if (e.key === "Enter") {
            e.preventDefault();
            pick(matches[Math.min(active, matches.length - 1)]);
          }
        }}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label={t("prescription.suggest.listLabel")}
        hidden={!showList}
        className="absolute left-0 right-0 z-30 mt-1 max-h-72 overflow-y-auto rounded-[var(--radius-buttons)] border border-[var(--color-border)] bg-[var(--color-background)] py-1 shadow-[0_12px_32px_-12px_rgb(62_42_92/0.35)]"
      >
        {showList &&
          matches.map((m, i) => (
            <li
              key={m.name}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              // mousedown, not click: the input's blur would close the list first.
              onMouseDown={(e) => {
                e.preventDefault();
                pick(m);
              }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer px-3 py-2 ${i === active ? "bg-[var(--color-primary-surface)]" : ""}`}
            >
              <span className="block text-[14px] font-medium text-[var(--color-foreground)]">{m.name}</span>
              {medicineDefaults(m, locale) && (
                <span className="num block text-[12px] text-[var(--color-charcoal)]">{medicineDefaults(m, locale)}</span>
              )}
            </li>
          ))}
      </ul>
      {isNew && <p className="mt-1 text-[12px] text-[var(--color-charcoal)]">{t("prescription.suggest.new")}</p>}
    </div>
  );
}
