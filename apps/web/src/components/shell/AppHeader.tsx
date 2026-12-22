"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FlaskConical } from "lucide-react";
import { motion } from "motion/react";
import { GingaLogo, GINGA_TRANSITIONS } from "@/design-system";
import { ThemeToggle } from "./ThemeToggle";
import { cn } from "@/lib/cn";
import { isNavItemActive, PRIMARY_NAV_ITEMS } from "./navigation";

export interface AppHeaderProps {
  showDesignLabLink?: boolean;
}

export function AppHeader({ showDesignLabLink = false }: AppHeaderProps) {
  const pathname = usePathname() || "/";
  const [scrolled, setScrolled] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-[var(--z-sticky)] w-full transition-[background-color,border-color,box-shadow] duration-[var(--duration-micro)]",
        "ginga-header border-b border-[var(--color-border-subtle)]",
        scrolled && "shadow-[var(--shadow-sm)]"
      )}
    >
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-12">
        {/* Esquerda: Símbolo oficial 03 — Tactical Field + Assinatura GINGA */}
        <Link
          href="/"
          aria-label="GINGA — Ir para o Início"
          className="inline-flex items-center rounded-[var(--radius-sm)] py-1 pr-2 transition-opacity duration-[var(--duration-instant)] hover:opacity-90"
        >
          <GingaLogo size="sm" />
        </Link>

        {/* Centro: Quatro destinos principais em Desktop/Tablet */}
        <nav
          aria-label="Navegação principal"
          className="hidden md:flex items-center gap-1"
        >
          {PRIMARY_NAV_ITEMS.map((item) => {
            const active = isNavItemActive(pathname, item.href);
            return (
              <Link
                key={item.id}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative inline-flex items-center justify-center min-h-[44px] px-3 lg:px-4 text-sm transition-colors duration-[var(--duration-micro)]",
                  active
                    ? "font-semibold text-[var(--color-primary-text)]"
                    : "font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="ginga-desktop-nav-pill"
                    transition={GINGA_TRANSITIONS.micro}
                    className="absolute inset-x-3 bottom-0 h-0.5 bg-[var(--color-primary-text)]"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  <span>{item.label}</span>
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Direita: Ação contextual real (apenas quando aplicável, sem ruído visual) */}
        <div className="flex items-center justify-end gap-2 min-w-[40px] md:min-w-[118px]">
          <ThemeToggle />
          {showDesignLabLink && (
            <Link
              href="/dev/design-system"
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] text-xs font-mono text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)] transition-colors duration-[var(--duration-instant)]"
            >
              <FlaskConical className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
              <span className="hidden lg:inline">Design Lab</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
