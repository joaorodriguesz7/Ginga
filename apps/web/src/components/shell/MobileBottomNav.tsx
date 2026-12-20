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
          className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full bg-[rgba(19,24,34,0.92)] border border-[rgba(255,255,255,0.12)] text-xs font-medium text-[var(--color-text-primary)] shadow-[var(--shadow-lg)] supports-[backdrop-filter]:backdrop-blur-[14px]"
        >
          Mostrar navegação
        </button>
      </div>
    );
  }

  return (
    <nav
      aria-label="Navegação inferior mobile"
      className="md:hidden fixed bottom-0 left-0 right-0 z-[var(--z-sticky)] px-2.5 pt-1 pb-[calc(0.5rem+var(--safe-bottom))] pointer-events-none"
    >
      <div className="pointer-events-auto mx-auto grid max-w-md grid-cols-4 items-center gap-1 rounded-[18px] bg-[rgba(15,20,29,0.92)] border border-[rgba(255,255,255,0.1)] p-1 shadow-[0_14px_36px_rgba(0,0,0,0.58),inset_0_1px_0_rgba(255,255,255,0.06)] supports-[backdrop-filter]:backdrop-blur-[16px]">
        {PRIMARY_NAV_ITEMS.map((item) => {
          const active = isNavItemActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex flex-col items-center justify-center gap-0.5 min-h-[52px] rounded-[13px] px-1 py-1.5 transition-transform duration-[var(--duration-instant)] active:scale-[0.95]",
                active
                  ? "text-[var(--color-text-primary)]"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              )}
            >
              {active && (
                <motion.span
                  layoutId="ginga-mobile-nav-pill"
                  transition={GINGA_TRANSITIONS.micro}
                  className="absolute inset-0 rounded-[13px] bg-[rgba(47,107,255,0.18)] border border-[rgba(47,107,255,0.4)]"
                />
              )}
              <Icon
                className={cn(
                  "relative z-10 h-[18px] w-[18px] shrink-0 transition-colors",
                  active
                    ? "text-[var(--color-primary-text)] stroke-[2.2]"
                    : "stroke-[1.8]"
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
