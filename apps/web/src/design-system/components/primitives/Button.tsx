"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "danger"
  | "subtle";

export type ButtonSize = "sm" | "md" | "lg";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--color-primary)] text-[var(--color-primary-foreground)] border border-transparent hover:bg-[var(--color-primary-hover)] active:bg-[var(--color-primary-pressed)] shadow-[0_1px_0_rgba(255,255,255,0.16)_inset,0_6px_18px_rgba(47,107,255,0.28)]",
  secondary:
    "bg-[var(--color-bg-surface-elevated)] text-[var(--color-text-primary)] border border-[var(--color-border-default)] hover:bg-[var(--color-bg-surface-hover)] hover:border-[var(--color-border-strong)] active:bg-[var(--color-bg-surface-active)]",
  subtle:
    "bg-[var(--color-primary-soft)] text-[var(--color-text-primary)] border border-[var(--color-primary-border)] hover:bg-[var(--color-primary-soft-hover)]",
  ghost:
    "bg-transparent text-[var(--color-text-secondary)] border border-transparent hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] active:bg-[var(--color-bg-surface-elevated)]",
  danger:
    "bg-[var(--color-error-soft)] text-[#FCA5A5] border border-[var(--color-error-border)] hover:bg-[rgba(239,68,68,0.22)] hover:text-white active:bg-[rgba(239,68,68,0.3)]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-[38px] sm:min-h-[34px] px-3 text-xs gap-1.5 rounded-[var(--radius-sm)]",
  md: "min-h-[44px] sm:min-h-[40px] px-4 text-sm gap-2 rounded-[var(--radius-md)]",
  lg: "min-h-[48px] px-5 text-sm font-semibold gap-2.5 rounded-[var(--radius-md)]",
};

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      className,
      variant = "secondary",
      size = "md",
      loading = false,
      disabled,
      leftIcon,
      rightIcon,
      fullWidth = false,
      type = "button",
      children,
      ...props
    },
    ref
  ) {
    const isDisabled = disabled || loading;
    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={cn(
          "inline-flex items-center justify-center font-medium select-none cursor-pointer",
          "transition-[transform,background-color,border-color,color,box-shadow] duration-[var(--duration-instant)] ease-[var(--ease-out-expo)]",
          "active:scale-[0.98] disabled:opacity-[var(--opacity-disabled)] disabled:pointer-events-none",
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          fullWidth && "w-full",
          className
        )}
        {...props}
      >
        {loading ? (
          <Loader2
            className="h-4 w-4 animate-spin motion-reduce:animate-none shrink-0"
            aria-hidden="true"
          />
        ) : (
          leftIcon && <span className="shrink-0">{leftIcon}</span>
        )}
        <span>{children}</span>
        {!loading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
      </button>
    );
  }
);

export interface IconButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  icon: React.ReactNode;
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const ICON_SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-9 w-9 sm:h-8 sm:w-8 rounded-[var(--radius-sm)]",
  md: "h-11 w-11 sm:h-10 sm:w-10 rounded-[var(--radius-md)]",
  lg: "h-12 w-12 rounded-[var(--radius-md)]",
};

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  function IconButton(
    {
      icon,
      label,
      variant = "secondary",
      size = "md",
      className,
      type = "button",
      ...props
    },
    ref
  ) {
    return (
      <button
        ref={ref}
        type={type}
        aria-label={label}
        title={label}
        className={cn(
          "inline-flex items-center justify-center shrink-0 cursor-pointer",
          "transition-[transform,background-color,border-color,color] duration-[var(--duration-instant)] ease-[var(--ease-out-expo)]",
          "active:scale-[0.96] disabled:opacity-[var(--opacity-disabled)] disabled:pointer-events-none",
          VARIANT_CLASSES[variant],
          ICON_SIZE_CLASSES[size],
          className
        )}
        {...props}
      >
        {icon}
      </button>
    );
  }
);
