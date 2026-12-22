"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/cn";
import { GINGA_TRANSITIONS, GINGA_VARIANTS } from "../../motion";
import { IconButton } from "./Button";

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function useModalFocusTrap(
  open: boolean,
  panelRef: React.RefObject<HTMLDivElement | null>,
  onClose: () => void
) {
  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;

  React.useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;

    const rafId = window.requestAnimationFrame(() => {
      const focusables = panel?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      if (focusables && focusables.length > 0) {
        focusables[0]?.focus();
      } else {
        panel?.focus();
      }
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !panel) return;
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      );
      if (focusables.length === 0) {
        e.preventDefault();
        panel.focus();
        return;
      }
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKey);
      if (previousFocus && document.contains(previousFocus)) {
        previousFocus.focus();
      }
    };
  }, [open, panelRef]);
}

/* --- Dialog --- */
export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
}: DialogProps) {
  const titleId = React.useId();
  const descId = React.useId();
  const panelRef = React.useRef<HTMLDivElement | null>(null);

  useModalFocusTrap(open, panelRef, onClose);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={description ? descId : undefined}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={GINGA_TRANSITIONS.micro}
            className="fixed inset-0 bg-[var(--color-bg-overlay)] backdrop-blur-[var(--blur-sm)]"
            onClick={onClose}
          />
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            variants={GINGA_VARIANTS.scaleIn}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={GINGA_TRANSITIONS.component}
            className="relative z-10 w-full max-w-md rounded-[var(--radius-xl)] bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] shadow-[var(--shadow-lg)] p-5 sm:p-6 outline-none"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id={titleId}
                  className="text-lg font-semibold text-[var(--color-text-primary)]"
                >
                  {title}
                </h2>
                {description && (
                  <p
                    id={descId}
                    className="mt-1 text-xs text-[var(--color-text-secondary)]"
                  >
                    {description}
                  </p>
                )}
              </div>
              <IconButton
                variant="ghost"
                size="sm"
                label="Fechar janela"
                icon={<X className="h-4 w-4" />}
                onClick={onClose}
              />
            </div>
            <div className="mt-4">{children}</div>
            {footer && (
              <div className="mt-5 flex items-center justify-end gap-2">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* --- BottomSheet (prioridade mobile-first para Competições à beira do campo) --- */
export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

export function BottomSheet({ open, onClose, title, children }: BottomSheetProps) {
  const titleId = React.useId();
  const panelRef = React.useRef<HTMLDivElement | null>(null);

  useModalFocusTrap(open, panelRef, onClose);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[var(--z-modal)] flex items-end justify-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={GINGA_TRANSITIONS.micro}
            className="fixed inset-0 bg-[var(--color-bg-overlay)] backdrop-blur-[var(--blur-sm)]"
            onClick={onClose}
          />
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            variants={GINGA_VARIANTS.sheetUp}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={GINGA_TRANSITIONS.component}
            className="relative z-10 w-full max-w-lg rounded-t-[var(--radius-xl)] bg-[var(--color-bg-surface)] border-t border-x border-[var(--color-border-default)] shadow-[var(--shadow-lg)] px-5 pt-3 pb-[calc(1.25rem+var(--safe-bottom))] outline-none"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--color-border-strong)]" />
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2
                id={titleId}
                className="text-base font-semibold text-[var(--color-text-primary)]"
              >
                {title}
              </h2>
              <IconButton
                variant="ghost"
                size="sm"
                label="Fechar painel inferior"
                icon={<X className="h-4 w-4" />}
                onClick={onClose}
              />
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* --- DropdownMenu --- */
export interface DropdownItem {
  id: string;
  label: string;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
}

export interface DropdownMenuProps {
  triggerLabel: string;
  items: DropdownItem[];
  align?: "left" | "right";
  className?: string;
}

export function DropdownMenu({
  triggerLabel,
  items,
  align = "left",
  className,
}: DropdownMenuProps) {
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const triggerRef = React.useRef<HTMLButtonElement | null>(null);
  const itemRefs = React.useRef<Array<HTMLButtonElement | null>>([]);

  React.useEffect(() => {
    if (!open) return;
    const rafId = window.requestAnimationFrame(() => {
      const firstEnabled = items.findIndex((i) => !i.disabled);
      if (firstEnabled >= 0) itemRefs.current[firstEnabled]?.focus();
    });
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [open, items]);

  const handleItemKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    const enabled = items
      .map((item, i) => (item.disabled ? -1 : i))
      .filter((i) => i >= 0);
    if (enabled.length === 0) return;
    const pos = enabled.indexOf(idx);
    let nextIdx: number | null = null;
    if (e.key === "ArrowDown") {
      nextIdx = enabled[(pos + 1) % enabled.length] ?? null;
    } else if (e.key === "ArrowUp") {
      nextIdx = enabled[(pos - 1 + enabled.length) % enabled.length] ?? null;
    } else if (e.key === "Home") {
      nextIdx = enabled[0] ?? null;
    } else if (e.key === "End") {
      nextIdx = enabled[enabled.length - 1] ?? null;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      itemRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div ref={containerRef} className={cn("relative inline-block", className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className="inline-flex items-center justify-center min-h-[44px] sm:min-h-[40px] px-3.5 rounded-[var(--radius-md)] bg-[var(--color-bg-surface-elevated)] border border-[var(--color-border-default)] text-sm font-medium text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)] cursor-pointer"
      >
        {triggerLabel}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={GINGA_TRANSITIONS.micro}
            className={cn(
              "absolute mt-1.5 min-w-[200px] z-[var(--z-dropdown)] rounded-[var(--radius-md)] bg-[var(--color-bg-surface-elevated)] border border-[var(--color-border-default)] shadow-[var(--shadow-lg)] p-1",
              align === "right" ? "right-0" : "left-0"
            )}
          >
            {items.map((item, idx) => (
              <button
                key={item.id}
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                role="menuitem"
                type="button"
                disabled={item.disabled}
                onClick={() => {
                  item.onSelect();
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
                onKeyDown={(e) => handleItemKeyDown(e, idx)}
                className={cn(
                  "flex w-full items-center rounded-[var(--radius-sm)] px-3 py-2 text-left text-sm cursor-pointer",
                  "transition-colors duration-[var(--duration-instant)] disabled:opacity-[var(--opacity-disabled)] disabled:pointer-events-none",
                  item.danger
                    ? "text-[var(--color-error)] hover:bg-[var(--color-error-soft)]"
                    : "text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface-hover)]"
                )}
              >
                {item.label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* --- Toast + ToastProvider --- */
export type ToastTone = "info" | "success" | "error";

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone?: ToastTone;
}

interface ToastContextValue {
  pushToast: (toast: Omit<ToastMessage, "id">) => void;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    return { pushToast: () => {} };
  }
  return ctx;
}

export function Toast({
  toast,
  onDismiss,
}: {
  toast: ToastMessage;
  onDismiss: (id: string) => void;
}) {
  const tone = toast.tone ?? "info";
  const Icon =
    tone === "success" ? CheckCircle2 : tone === "error" ? AlertCircle : Info;
  const accent =
    tone === "success"
      ? "text-[var(--color-success)] border-[var(--color-success-border)]"
      : tone === "error"
        ? "text-[var(--color-error)] border-[var(--color-error-border)]"
        : "text-[var(--color-primary)] border-[var(--color-primary-border)]";

  return (
    <motion.div
      role="status"
      aria-live="polite"
      initial={{ opacity: 0, y: 12, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.98 }}
      transition={GINGA_TRANSITIONS.component}
      className={cn(
        "pointer-events-auto flex items-start gap-3 w-full max-w-sm rounded-[var(--radius-lg)] bg-[var(--color-bg-surface-elevated)] border p-3.5 shadow-[var(--shadow-lg)]",
        accent
      )}
    >
      <Icon className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-[var(--color-text-primary)]">
          {toast.title}
        </p>
        {toast.description && (
          <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
            {toast.description}
          </p>
        )}
      </div>
      <button
        type="button"
        aria-label="Dispensar notificação"
        onClick={() => onDismiss(toast.id)}
        className="text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer p-0.5"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </motion.div>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastMessage[]>([]);

  const dismiss = React.useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = React.useCallback(
    (toast: Omit<ToastMessage, "id">) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
      window.setTimeout(() => dismiss(id), 4000);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 left-4 sm:left-auto z-[var(--z-toast)] flex flex-col items-end gap-2 pb-[var(--safe-bottom)]">
        <AnimatePresence>
          {toasts.map((t) => (
            <Toast key={t.id} toast={t} onDismiss={dismiss} />
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
