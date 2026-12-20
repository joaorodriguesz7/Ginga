"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { GINGA_TRANSITIONS } from "@/design-system";

/**
 * Transição discreta e não-bloqueante entre rotas:
 * - Nunca produz tela preta nem atrasa cliques rápidos repetidos.
 * - Respeita `prefers-reduced-motion` automaticamente.
 */
export function RouteTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const reducedMotion = useReducedMotion();

  if (reducedMotion) {
    return <div className="min-w-0 flex-1">{children}</div>;
  }

  return (
    <motion.div
      key={pathname}
      initial={{ opacity: 0.72, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={GINGA_TRANSITIONS.component}
      className="min-w-0 flex-1"
    >
      {children}
    </motion.div>
  );
}
