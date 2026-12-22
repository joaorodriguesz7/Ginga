"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { GINGA_TRANSITIONS } from "@/design-system";
import { cn } from "@/lib/cn";
import { isNavItemActive, PRIMARY_NAV_ITEMS } from "./navigation";

export interface MobileBottomNavProps {
  /** Preparado para recolhimento contextual em telas imersivas futuras (Fases 5-6) */
  collapsed?: boolean;
  onExpand?: () => void;
}

export function MobileBottomNav({
  collapsed = false,
  onExpand,
}: MobileBottomNavProps) {
  const pathname = usePathname() || "/";

  if (collapsed) {
    return (
      <div className="md:hidden fixed bottom-3 left-1/2 -translate-x-1/2 z-[var(--z-sticky)] pb-[var(--safe-bottom)]">
        <button
          type="button"
          onClick={onExpand}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] text-xs font-medium text-[var(--color-text-primary)] shadow-[var(--shadow-lg)] supports-[backdrop-filter]:backdrop-blur-[14px]"
        >
          Mostrar navegação
        </button>
      </div>
    );
  }

  return (
    <nav
      aria-label="Navegação inferior mobile"
      className="md:hidden fixed bottom-0 left-0 right-0 z-[var(--z-sticky)] border-t border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)]/95 pb-[var(--safe-bottom)] supports-[backdrop-filter]:backdrop-blur-[10px]"
    >
      <div className="mx-auto grid max-w-lg grid-cols-4 items-stretch">
        {PRIMARY_NAV_ITEMS.map((item) => {
          const active = isNavItemActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex flex-col items-center justify-center gap-1 min-h-[54px] px-1 py-2 transition-colors duration-[var(--duration-instant)] active:opacity-80",
                active
                  ? "text-[var(--color-primary-text)]"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              )}
            >
              {active && (
                <motion.span
                  layoutId="ginga-mobile-nav-pill"
                  transition={GINGA_TRANSITIONS.micro}
                  className="absolute inset-x-4 top-0 h-[2.5px] bg-[var(--color-primary-text)]"
                />
              )}
              <Icon
                className={cn(
                  "relative z-10 h-[18px] w-[18px] shrink-0 transition-colors",
                  active ? "stroke-[2.2]" : "stroke-[1.7]"
                )}
                aria-hidden="true"
              />
              <span
                className={cn(
                  "relative z-10 text-[10px] leading-tight tracking-tight truncate max-w-full",
                  active ? "font-semibold" : "font-medium"
                )}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
