"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/lib/cn";
import { GINGA_TRANSITIONS } from "../../motion";

export interface CheckboxProps {
  id?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  className?: string;
}

export function Checkbox({
  id,
  checked,
  onChange,
  label,
  description,
  disabled = false,
  className,
}: CheckboxProps) {
  const autoId = React.useId();
  const checkboxId = id ?? autoId;

  return (
    <label
      htmlFor={checkboxId}
      className={cn(
        "inline-flex items-start gap-3 select-none cursor-pointer min-h-[44px] sm:min-h-[32px] py-1",
        disabled && "opacity-[var(--opacity-disabled)] pointer-events-none",
        className
      )}
    >
      <span className="relative mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
        <input
          id={checkboxId}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className={cn(
            "flex h-5 w-5 items-center justify-center rounded-[5px] border transition-[background-color,border-color,transform] duration-[var(--duration-micro)] ease-[var(--ease-out-expo)]",
            "peer-focus-visible:shadow-[var(--shadow-focus)]",
            checked
              ? "bg-[var(--color-primary)] border-[var(--color-primary)] text-white"
              : "bg-[var(--color-bg-canvas)] border-[var(--color-border-strong)] hover:border-[var(--color-text-secondary)]"
          )}
        >
          {checked && <Check className="h-3.5 w-3.5 stroke-[2.8]" />}
        </span>
      </span>
      <span className="flex flex-col">
        <span className="text-sm font-medium text-[var(--color-text-primary)] leading-snug">
          {label}
        </span>
        {description && (
          <span className="text-xs text-[var(--color-text-secondary)] mt-0.5">
            {description}
          </span>
        )}
      </span>
    </label>
  );
}

export interface SwitchProps {
  id?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  className?: string;
}

export function Switch({
  id,
  checked,
  onChange,
  label,
  description,
  disabled = false,
  className,
}: SwitchProps) {
  const autoId = React.useId();
  const switchId = id ?? autoId;

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-4 min-h-[44px] sm:min-h-[36px]",
        disabled && "opacity-[var(--opacity-disabled)] pointer-events-none",
        className
      )}
    >
      <label htmlFor={switchId} className="flex flex-col cursor-pointer">
        <span className="text-sm font-medium text-[var(--color-text-primary)]">
          {label}
        </span>
        {description && (
          <span className="text-xs text-[var(--color-text-secondary)]">
            {description}
          </span>
        )}
      </label>
      <button
        id={switchId}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 cursor-pointer",
          "transition-[background-color,border-color] duration-[var(--duration-micro)] ease-[var(--ease-out-expo)]",
          checked
            ? "bg-[var(--color-primary)] border-[var(--color-primary)]"
            : "bg-[var(--color-bg-canvas)] border-[var(--color-border-strong)]"
        )}
      >
        <motion.span
          layout
          transition={GINGA_TRANSITIONS.micro}
          className={cn(
            "block h-4.5 w-4.5 rounded-full bg-white shadow-sm",
            checked ? "translate-x-5" : "translate-x-0"
          )}
        />
      </button>
    </div>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: SegmentedOption<T>[];
  ariaLabel: string;
  fullWidth?: boolean;
  className?: string;
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  fullWidth = false,
  className,
}: SegmentedControlProps<T>) {
  const layoutGroupId = React.useId();
  const btnRefs = React.useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const enabledIndices = options
      .map((opt, i) => (opt.disabled ? -1 : i))
      .filter((i) => i >= 0);
    if (enabledIndices.length === 0) return;

    const currentPos = enabledIndices.indexOf(idx);
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextIdx = enabledIndices[(currentPos + 1) % enabledIndices.length] ?? null;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextIdx =
        enabledIndices[
          (currentPos - 1 + enabledIndices.length) % enabledIndices.length
        ] ?? null;
    } else if (e.key === "Home") {
      nextIdx = enabledIndices[0] ?? null;
    } else if (e.key === "End") {
      nextIdx = enabledIndices[enabledIndices.length - 1] ?? null;
    }

    if (nextIdx !== null) {
      e.preventDefault();
      const target = options[nextIdx];
      if (target) {
        onChange(target.value);
        btnRefs.current[nextIdx]?.focus();
      }
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex items-center p-1 rounded-[var(--radius-md)] bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] gap-0.5 max-w-full overflow-x-auto",
        fullWidth && "w-full",
        className
      )}
    >
      {options.map((opt, idx) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              btnRefs.current[idx] = el;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            disabled={opt.disabled}
            onClick={() => onChange(opt.value)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={cn(
              "relative inline-flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-[34px] px-3 text-xs font-medium rounded-[var(--radius-sm)] cursor-pointer whitespace-nowrap",
              "transition-colors duration-[var(--duration-micro)]",
              "disabled:opacity-[var(--opacity-disabled)] disabled:pointer-events-none",
              fullWidth && "flex-1",
              active
                ? "text-[var(--color-text-primary)]"
                : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${layoutGroupId}`}
                transition={GINGA_TRANSITIONS.micro}
                className="absolute inset-0 rounded-[var(--radius-sm)] bg-[var(--color-bg-surface-elevated)] border border-[var(--color-border-default)] shadow-[var(--shadow-sm)]"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {opt.icon}
              <span>{opt.label}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export interface TabItem {
  id: string;
  label: string;
  badge?: string;
  content: React.ReactNode;
}

export interface TabsProps {
  items: TabItem[];
  defaultTabId?: string;
  value?: string;
  onChange?: (id: string) => void;
  ariaLabel?: string;
  className?: string;
}

export function Tabs({
  items,
  defaultTabId,
  value,
  onChange,
  ariaLabel = "Seções",
  className,
}: TabsProps) {
  const [internalId, setInternalId] = React.useState(
    defaultTabId ?? items[0]?.id ?? ""
  );
  const activeId = value ?? internalId;
  const tabGroupId = React.useId();
  const tabRefs = React.useRef<Array<HTMLButtonElement | null>>([]);

  const selectTab = (id: string) => {
    setInternalId(id);
    onChange?.(id);
  };

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    if (items.length === 0) return;
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight") {
      nextIdx = (idx + 1) % items.length;
    } else if (e.key === "ArrowLeft") {
      nextIdx = (idx - 1 + items.length) % items.length;
    } else if (e.key === "Home") {
      nextIdx = 0;
    } else if (e.key === "End") {
      nextIdx = items.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      const target = items[nextIdx];
      if (target) {
        selectTab(target.id);
        tabRefs.current[nextIdx]?.focus();
      }
    }
  };

  const activeItem = items.find((i) => i.id === activeId) ?? items[0];

  return (
    <div className={cn("w-full min-w-0", className)}>
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="flex items-center gap-1 border-b border-[var(--color-border-subtle)] overflow-x-auto pb-px"
      >
        {items.map((item, idx) => {
          const isActive = item.id === activeItem?.id;
          return (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              role="tab"
              type="button"
              id={`tab-${tabGroupId}-${item.id}`}
              aria-selected={isActive}
              aria-controls={`panel-${tabGroupId}-${item.id}`}
              tabIndex={isActive ? 0 : -1}
              onClick={() => selectTab(item.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={cn(
                "relative inline-flex items-center gap-2 min-h-[44px] sm:min-h-[40px] px-3.5 text-sm font-medium whitespace-nowrap cursor-pointer",
                "transition-colors duration-[var(--duration-micro)]",
                isActive
                  ? "text-[var(--color-text-primary)]"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              )}
            >
              <span>{item.label}</span>
              {item.badge && (
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[var(--color-bg-surface-elevated)] text-[var(--color-text-secondary)]">
                  {item.badge}
                </span>
              )}
              {isActive && (
                <motion.span
                  layoutId={`tab-underline-${tabGroupId}`}
                  transition={GINGA_TRANSITIONS.micro}
                  className="absolute left-0 right-0 bottom-0 h-0.5 bg-[var(--color-primary)] rounded-full"
                />
              )}
            </button>
          );
        })}
      </div>

      {activeItem && (
        <div
          role="tabpanel"
          id={`panel-${tabGroupId}-${activeItem.id}`}
          aria-labelledby={`tab-${tabGroupId}-${activeItem.id}`}
          className="pt-4"
        >
          {activeItem.content}
        </div>
      )}
    </div>
  );
}
