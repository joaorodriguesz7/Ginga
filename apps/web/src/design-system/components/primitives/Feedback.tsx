"use client";

import * as React from "react";
import { AlertTriangle, Inbox, Loader2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/cn";
import { GINGA_TRANSITIONS } from "../../motion";
import { Button } from "./Button";

/* --- Surface --- */
export interface SurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  elevation?: "base" | "surface" | "elevated";
  padding?: "none" | "sm" | "md" | "lg";
  interactive?: boolean;
}

const ELEVATION_CLASSES = {
  base: "bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)]",
  surface:
    "bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] shadow-[var(--shadow-sm)]",
  elevated:
    "bg-[var(--color-bg-surface-elevated)] border border-[var(--color-border-default)] shadow-[var(--shadow-md)]",
} as const;

const PADDING_CLASSES = {
  none: "",
  sm: "p-3 sm:p-4",
  md: "p-4 sm:p-5",
  lg: "p-5 sm:p-7",
} as const;

export function Surface({
  elevation = "surface",
  padding = "md",
  interactive = false,
  className,
  ...props
}: SurfaceProps) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius-lg)] min-w-0",
        ELEVATION_CLASSES[elevation],
        PADDING_CLASSES[padding],
        interactive &&
          "transition-[border-color,background-color] duration-[var(--duration-micro)] hover:border-[var(--color-border-strong)]",
        className
      )}
      {...props}
    />
  );
}

/* --- Divider --- */
export interface DividerProps {
  label?: string;
  className?: string;
}

export function Divider({ label, className }: DividerProps) {
  if (!label) {
    return (
      <hr
        className={cn(
          "border-0 h-px bg-[var(--color-border-subtle)] my-4",
          className
        )}
      />
    );
  }
  return (
    <div className={cn("flex items-center gap-3 my-4", className)}>
      <span className="h-px flex-1 bg-[var(--color-border-subtle)]" />
      <span className="font-mono text-[11px] uppercase tracking-[var(--tracking-widest)] text-[var(--color-text-muted)]">
        {label}
      </span>
      <span className="h-px flex-1 bg-[var(--color-border-subtle)]" />
    </div>
  );
}

/* --- Badge --- */
export type BadgeTone =
  | "neutral"
  | "primary"
  | "accent"
  | "success"
  | "warning"
  | "error";

const BADGE_CLASSES: Record<BadgeTone, string> = {
  neutral:
    "bg-[var(--color-bg-surface-elevated)] text-[var(--color-text-secondary)] border-[var(--color-border-default)]",
  primary:
    "bg-[var(--color-primary-soft)] text-[var(--color-primary-text)] border-[var(--color-primary-border)]",
  accent:
    "bg-[var(--color-accent-soft)] text-[var(--color-accent)] border-[var(--color-accent-border)]",
  success:
    "bg-[var(--color-success-soft)] text-[var(--color-success)] border-[var(--color-success-border)]",
  warning:
    "bg-[var(--color-warning-soft)] text-[var(--color-warning)] border-[var(--color-warning-border)]",
  error:
    "bg-[var(--color-error-soft)] text-[var(--color-error)] border-[var(--color-error-border)]",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  dot?: boolean;
}

export function Badge({
  tone = "neutral",
  dot = false,
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-medium font-mono tracking-wide whitespace-nowrap",
        BADGE_CLASSES[tone],
        className
      )}
      {...props}
    >
      {dot && (
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-current shrink-0"
        />
      )}
      {children}
    </span>
  );
}

/* --- Tooltip --- */
export interface TooltipProps {
  content: string;
  children: React.ReactElement;
  className?: string;
}

export function Tooltip({ content, children, className }: TooltipProps) {
  const [open, setOpen] = React.useState(false);
  const tooltipId = React.useId();

  const trigger = React.isValidElement<{ "aria-describedby"?: string }>(children)
    ? React.cloneElement(children, {
        "aria-describedby": open ? tooltipId : undefined,
      })
    : children;

  return (
    <span
      className={cn("relative inline-flex", className)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      {trigger}
      <AnimatePresence>
        {open && (
          <motion.span
            id={tooltipId}
            role="tooltip"
            initial={{ opacity: 0, y: 4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 2, scale: 0.98 }}
            transition={GINGA_TRANSITIONS.instant}
            className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-[var(--z-tooltip)] whitespace-nowrap rounded-[var(--radius-sm)] bg-[var(--color-bg-surface-elevated)] border border-[var(--color-border-strong)] px-2.5 py-1 text-xs text-[var(--color-text-primary)] shadow-[var(--shadow-md)]"
          >
            {content}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

/* --- Skeleton --- */
export interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse motion-reduce:animate-none rounded-[var(--radius-sm)] bg-[var(--color-bg-surface-elevated)]",
        className
      )}
    />
  );
}

/* --- Progress --- */
export interface ProgressProps {
  value: number;
  max?: number;
  label?: string;
  tone?: "primary" | "success" | "warning" | "error";
  showValue?: boolean;
  className?: string;
}

const PROGRESS_TONES = {
  primary: "bg-[var(--color-primary)]",
  success: "bg-[var(--color-success)]",
  warning: "bg-[var(--color-warning)]",
  error: "bg-[var(--color-error)]",
} as const;

export function Progress({
  value,
  max = 100,
  label,
  tone = "primary",
  showValue = true,
  className,
}: ProgressProps) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div className={cn("flex flex-col gap-1.5 w-full", className)}>
      {(label || showValue) && (
        <div className="flex items-center justify-between text-xs">
          <span className="text-[var(--color-text-secondary)]">{label}</span>
          {showValue && (
            <span className="font-mono tabular-nums text-[var(--color-text-primary)]">
              {Math.round(pct)}%
            </span>
          )}
        </div>
      )}
      <div
        role="progressbar"
        aria-label={label ?? "Progresso"}
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)]"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-[var(--duration-component)] ease-[var(--ease-out-expo)]",
            PROGRESS_TONES[tone]
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

/* --- Avatar --- */
export interface AvatarProps {
  name: string;
  size?: "sm" | "md" | "lg";
  accentColor?: string;
  className?: string;
}

const AVATAR_SIZES = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-12 w-12 text-base",
} as const;

export function Avatar({ name, size = "md", accentColor, className }: AvatarProps) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <span
      role="img"
      aria-label={name}
      style={accentColor ? { borderColor: accentColor } : undefined}
      className={cn(
        "inline-flex items-center justify-center rounded-full shrink-0 font-display font-semibold",
        "bg-[var(--color-bg-surface-elevated)] text-[var(--color-text-primary)] border border-[var(--color-border-default)]",
        AVATAR_SIZES[size],
        className
      )}
    >
      {initials || "?"}
    </span>
  );
}

/* --- NumberDisplay --- */
export interface NumberDisplayProps {
  value: number | string;
  label?: string;
  unit?: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  valueClassName?: string;
}

const NUMBER_SIZES = {
  sm: "text-base",
  md: "text-xl sm:text-2xl",
  lg: "text-2xl sm:text-3xl",
  xl: "text-4xl sm:text-5xl",
} as const;

export function NumberDisplay({
  value,
  label,
  unit,
  size = "md",
  className,
  valueClassName,
}: NumberDisplayProps) {
  const formatted = String(value);
  const numeric = typeof value === "number" ? value : Number(value);
  const prevNumericRef = React.useRef<number>(
    Number.isFinite(numeric) ? numeric : 0
  );
  const directionRef = React.useRef<1 | -1>(1);

  if (Number.isFinite(numeric) && numeric !== prevNumericRef.current) {
    directionRef.current = numeric > prevNumericRef.current ? 1 : -1;
    prevNumericRef.current = numeric;
  }

  const direction = directionRef.current;
  const chars = Array.from(formatted);

  return (
    <div className={cn("inline-flex flex-col", className)}>
      {label && (
        <span className="text-[11px] font-mono uppercase tracking-[var(--tracking-wide)] text-[var(--color-text-secondary)]">
          {label}
        </span>
      )}
      <div className="inline-flex items-baseline gap-1">
        <span
          data-number-value={formatted}
          className={cn(
            "inline-flex items-center font-mono font-semibold tabular-nums tracking-tight text-[var(--color-text-primary)] leading-none",
            NUMBER_SIZES[size],
            valueClassName
          )}
        >
          {chars.map((char, idx) => {
            // Alinha casas da direita para esquerda (unidade, dezena, centena)
            // para animar exclusivamente o dígito alterado sob máscara vertical,
            // preservando o texto nativo acessível (WCAG 1.3.1 / 4.1.2) sem duplicar nós.
            const placeFromRight = chars.length - 1 - idx;
            const isDigit = /\d/.test(char);
            if (!isDigit) {
              return <span key={`sep-${placeFromRight}`}>{char}</span>;
            }
            return (
              <span
                key={`pos-${placeFromRight}`}
                className="relative inline-flex h-[1.06em] min-w-[0.52em] items-center justify-center overflow-hidden"
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={char}
                    initial={{ y: direction > 0 ? "88%" : "-88%", opacity: 0.2 }}
                    animate={{ y: "0%", opacity: 1 }}
                    exit={{ y: direction > 0 ? "-88%" : "88%", opacity: 0 }}
                    transition={{
                      duration: 0.16,
                      ease: [0.19, 0.93, 0.24, 1],
                    }}
                    className="inline-block"
                  >
                    {char}
                  </motion.span>
                </AnimatePresence>
              </span>
            );
          })}
        </span>
        {unit && (
          <span className="font-mono text-xs text-[var(--color-text-secondary)]">
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}

/* --- EmptyState --- */
export interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center p-6 rounded-[var(--radius-lg)] border border-dashed border-[var(--color-border-default)] bg-[var(--color-bg-canvas)]",
        className
      )}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-bg-surface-elevated)] text-[var(--color-text-secondary)] mb-3">
        {icon ?? <Inbox className="h-5 w-5" aria-hidden="true" />}
      </div>
      <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
        {title}
      </h3>
      <p className="mt-1 max-w-sm text-xs text-[var(--color-text-secondary)] leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <Button variant="primary" size="sm" onClick={onAction} className="mt-4">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

/* --- ErrorState --- */
export interface ErrorStateProps {
  title: string;
  description: string;
  retryLabel?: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({
  title,
  description,
  retryLabel = "Tentar novamente",
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-[var(--radius-lg)] border border-[var(--color-error-border)] bg-[var(--color-error-soft)]",
        className
      )}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="h-5 w-5 text-[var(--color-error)] shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <div>
          <h3 className="text-sm font-semibold text-[var(--color-error)]">{title}</h3>
          <p className="mt-0.5 text-xs text-[var(--color-error)]/90 leading-relaxed">
            {description}
          </p>
        </div>
      </div>
      {onRetry && (
        <Button variant="danger" size="sm" onClick={onRetry} className="shrink-0">
          {retryLabel}
        </Button>
      )}
    </div>
  );
}

/* --- LoadingState --- */
export interface LoadingStateProps {
  label?: string;
  className?: string;
}

export function LoadingState({
  label = "Carregando dados táticos...",
  className,
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex items-center justify-center gap-2.5 p-6 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] text-sm text-[var(--color-text-secondary)]",
        className
      )}
    >
      <Loader2
        className="h-4 w-4 animate-spin motion-reduce:animate-none text-[var(--color-primary)] shrink-0"
        aria-hidden="true"
      />
      <span>{label}</span>
    </div>
  );
}
