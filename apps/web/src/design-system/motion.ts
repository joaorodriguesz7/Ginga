import type { Transition } from "motion/react";

/**
 * Linguagem de Movimento Oficial do GINGA:
 * - Feedback imediato: 80–120 ms
 * - Microinterações: 120–220 ms
 * - Transições de componentes: 200–350 ms
 * - Transições de contexto: 300–500 ms
 *
 * Sempre prioriza propriedades compostas em GPU (`transform`, `opacity`)
 * e respeita `prefers-reduced-motion` via `<MotionConfig reducedMotion="user">`.
 */
export const GINGA_EASE = {
  outExpo: [0.16, 1, 0.3, 1] as const,
  standard: [0.22, 1, 0.36, 1] as const,
  exit: [0.4, 0, 1, 1] as const,
};

export const GINGA_TRANSITIONS = {
  instant: {
    duration: 0.1,
    ease: GINGA_EASE.outExpo,
  } satisfies Transition,
  micro: {
    duration: 0.18,
    ease: GINGA_EASE.outExpo,
  } satisfies Transition,
  component: {
    duration: 0.26,
    ease: GINGA_EASE.standard,
  } satisfies Transition,
  context: {
    duration: 0.4,
    ease: GINGA_EASE.standard,
  } satisfies Transition,
  tacticalSpring: {
    type: "spring",
    stiffness: 320,
    damping: 30,
    mass: 0.85,
  } satisfies Transition,
  scorePop: {
    type: "spring",
    stiffness: 460,
    damping: 26,
    mass: 0.7,
  } satisfies Transition,
};

export const GINGA_VARIANTS = {
  fadeSlideUp: {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -4 },
  },
  scaleIn: {
    initial: { opacity: 0, scale: 0.96 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.97 },
  },
  sheetUp: {
    initial: { opacity: 0, y: 24 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: 20 },
  },
};
