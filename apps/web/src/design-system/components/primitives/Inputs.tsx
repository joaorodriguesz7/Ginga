"use client";

import * as React from "react";
import { ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/lib/cn";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  leftSlot?: React.ReactNode;
  rightSlot?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  function Input(
    {
      id,
      label,
      hint,
      error,
      leftSlot,
      rightSlot,
      className,
      disabled,
      ...props
    },
    ref
  ) {
    const autoId = React.useId();
    const inputId = id ?? autoId;
    const describedById = error || hint ? `${inputId}-desc` : undefined;

    return (
      <div className="flex flex-col gap-1.5 w-full min-w-0">
        {label && (
          <label
            htmlFor={inputId}
            className="text-xs font-medium text-[var(--color-text-secondary)]"
          >
            {label}
          </label>
        )}
        <div
          className={cn(
            "relative flex items-center min-h-[44px] sm:min-h-[40px] w-full rounded-[var(--radius-md)]",
            "bg-[var(--color-bg-canvas)] border transition-[border-color,box-shadow] duration-[var(--duration-instant)]",
            error
              ? "border-[var(--color-error)] focus-within:shadow-[0_0_0_3px_var(--color-error-soft)]"
              : "border-[var(--color-border-default)] hover:border-[var(--color-border-strong)] focus-within:border-[var(--color-primary)] focus-within:shadow-[0_0_0_3px_var(--color-focus-ring-outer)]",
            disabled && "opacity-[var(--opacity-disabled)] pointer-events-none"
          )}
        >
          {leftSlot && (
            <span className="pl-3 text-[var(--color-text-muted)] shrink-0">
              {leftSlot}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedById}
            className={cn(
              "w-full min-w-0 bg-transparent px-3 py-2 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)]",
              "focus:outline-none",
              Boolean(leftSlot) && "pl-2",
              Boolean(rightSlot) && "pr-2",
              className
            )}
            {...props}
          />
          {rightSlot && (
            <span className="pr-2.5 text-[var(--color-text-muted)] shrink-0">
              {rightSlot}
            </span>
          )}
        </div>
        {(error || hint) && (
          <p
            id={describedById}
            className={cn(
              "text-xs",
              error
                ? "text-[var(--color-error)]"
                : "text-[var(--color-text-muted)]"
            )}
          >
            {error ?? hint}
          </p>
        )}
      </div>
    );
  }
);

export interface SearchInputProps
  extends Omit<InputProps, "leftSlot" | "rightSlot" | "type"> {
  onClear?: () => void;
}

export const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  function SearchInput({ value, onClear, placeholder = "Buscar...", ...props }, ref) {
    const hasValue = typeof value === "string" ? value.length > 0 : Boolean(value);
    return (
      <Input
        ref={ref}
        type="search"
        value={value}
        placeholder={placeholder}
        leftSlot={<Search className="h-4 w-4" aria-hidden="true" />}
        rightSlot={
          hasValue && onClear ? (
            <button
              type="button"
              onClick={onClear}
              aria-label="Limpar busca"
              className="p-1 rounded hover:bg-[var(--color-bg-surface-hover)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null
        }
        {...props}
      />
    );
  }
);

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps
  extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "children"> {
  label?: string;
  hint?: string;
  error?: string;
  options: SelectOption[];
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  function Select({ id, label, hint, error, options, className, disabled, ...props }, ref) {
    const autoId = React.useId();
    const selectId = id ?? autoId;
    const describedById = error || hint ? `${selectId}-desc` : undefined;

    return (
      <div className="flex flex-col gap-1.5 w-full min-w-0">
        {label && (
          <label
            htmlFor={selectId}
            className="text-xs font-medium text-[var(--color-text-secondary)]"
          >
            {label}
          </label>
        )}
        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedById}
            className={cn(
              "w-full appearance-none min-h-[44px] sm:min-h-[40px] rounded-[var(--radius-md)]",
              "bg-[var(--color-bg-canvas)] border px-3 pr-9 text-sm text-[var(--color-text-primary)] cursor-pointer",
              "transition-[border-color,box-shadow] duration-[var(--duration-instant)]",
              error
                ? "border-[var(--color-error)]"
                : "border-[var(--color-border-default)] hover:border-[var(--color-border-strong)] focus:border-[var(--color-primary)]",
              "disabled:opacity-[var(--opacity-disabled)] disabled:pointer-events-none",
              className
            )}
            {...props}
          >
            {options.map((opt) => (
              <option
                key={opt.value}
                value={opt.value}
                disabled={opt.disabled}
                className="bg-[var(--color-bg-surface)] text-[var(--color-text-primary)]"
              >
                {opt.label}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--color-text-muted)]"
            aria-hidden="true"
          />
        </div>
        {(error || hint) && (
          <p
            id={describedById}
            className={cn(
              "text-xs",
              error ? "text-[var(--color-error)]" : "text-[var(--color-text-muted)]"
            )}
          >
            {error ?? hint}
          </p>
        )}
      </div>
    );
  }
);
