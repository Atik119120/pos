"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  leadingIcon?: React.ReactNode;
  className?: string;
  size?: "sm" | "md";
  align?: "left" | "right";
}

export function Select({
  value,
  onChange,
  options,
  placeholder = "Select...",
  ariaLabel,
  leadingIcon,
  className = "",
  size = "md",
  align = "left",
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const heightCls = size === "sm" ? "h-9 text-xs" : "h-10 text-xs sm:text-sm";

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full items-center justify-between gap-2 rounded-lg border bg-[var(--bg-surface)] px-3 font-medium text-[var(--text-primary)] transition-colors ${heightCls} ${
          open
            ? "border-[var(--pos-primary)] ring-2 ring-[var(--pos-primary-soft)]"
            : "border-[var(--border-subtle)] hover:border-[var(--border-strong)]"
        }`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {leadingIcon && <span className="shrink-0 text-[var(--text-muted)]">{leadingIcon}</span>}
          <span className="truncate">
            {selected ? selected.label : <span className="text-[var(--text-muted)]">{placeholder}</span>}
          </span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform ${
            open ? "rotate-180 text-[var(--pos-primary)]" : ""
          }`}
        />
      </button>

      {open && (
        <div
          id={listId}
          role="listbox"
          className={`absolute z-50 mt-1.5 max-h-60 min-w-full w-max max-w-[280px] overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 shadow-lg ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          {options.length === 0 ? (
            <div className="px-3 py-2 text-xs text-[var(--text-muted)]">No options</div>
          ) : (
            options.map((opt) => {
              const active = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2.5 rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                    active
                      ? "bg-[var(--pos-primary-soft)] font-semibold text-[var(--pos-primary)]"
                      : "text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate">{opt.label}</div>
                    {opt.sublabel && (
                      <div className="truncate text-[10px] font-normal text-[var(--text-muted)]">
                        {opt.sublabel}
                      </div>
                    )}
                  </div>
                  {active && <Check className="h-3.5 w-3.5 shrink-0 text-[var(--pos-primary)]" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
