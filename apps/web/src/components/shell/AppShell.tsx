"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { AppHeader } from "./AppHeader";
import { MobileBottomNav } from "./MobileBottomNav";
import { RouteTransition } from "./RouteTransition";

export interface AppShellProps {
  showDesignLabLink?: boolean;
  children: React.ReactNode;
}

export function AppShell({ showDesignLabLink = false, children }: AppShellProps) {
  const pathname = usePathname() || "/";
  const isDesignLab = pathname.startsWith("/dev/design-system");
  const isHome = pathname === "/";

  // O Design Lab mantém seu próprio cabeçalho isolado fora da navegação pública
  if (isDesignLab) {
    return <>{children}</>;
  }

  // A Home (`/`) possui barra editorial própria como navegação única (sem AppHeader/BottomNav duplicados)
  if (isHome) {
    return (
      <div className="relative flex min-h-dvh flex-col bg-[var(--color-bg-canvas)] text-[var(--color-text-primary)]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[var(--z-tooltip)] focus:rounded-[var(--radius-md)] focus:bg-[var(--color-primary)] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-[var(--shadow-lg)]"
        >
          Ir para o conteúdo principal
        </a>
        {children}
      </div>
    );
  }

  return (
    <div className="relative flex min-h-dvh flex-col bg-[var(--color-bg-canvas)] text-[var(--color-text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[var(--z-tooltip)] focus:rounded-[var(--radius-md)] focus:bg-[var(--color-primary)] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-[var(--shadow-lg)]"
      >
        Ir para o conteúdo principal
      </a>

      <AppHeader showDesignLabLink={showDesignLabLink} />

      <main
        id="main-content"
        tabIndex={-1}
        className="relative z-10 flex flex-1 flex-col pb-[calc(4.5rem+var(--safe-bottom))] md:pb-8 outline-none"
      >
        <RouteTransition>{children}</RouteTransition>
      </main>

      <MobileBottomNav />
    </div>
  );
}
