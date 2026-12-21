"use client";

import * as React from "react";

export const REDUCED_MOTION_STORAGE_KEY = "ginga.reduced-motion.v1";

export type MotionPreferenceMode = "system" | "reduced";

export interface MotionPreferenceContextValue {
  /** Verdadeiro quando `prefers-reduced-motion: reduce` ou o controle local está ativo */
  reducedMotion: boolean;
  /** Preferência vinda do sistema operacional */
  systemReduced: boolean;
  /** Preferência explícita escolhida pelo usuário neste dispositivo */
  mode: MotionPreferenceMode;
  setMode: (next: MotionPreferenceMode) => void;
  toggleReducedMotion: () => void;
}

const MotionPreferenceContext = React.createContext<MotionPreferenceContextValue>({
  reducedMotion: false,
  systemReduced: false,
  mode: "system",
  setMode: () => {},
  toggleReducedMotion: () => {},
});

function readStoredMode(): MotionPreferenceMode {
  if (typeof window === "undefined") return "system";
  try {
    const raw = window.localStorage.getItem(REDUCED_MOTION_STORAGE_KEY);
    return raw === "reduced" ? "reduced" : "system";
  } catch {
    return "system";
  }
}

function writeStoredMode(mode: MotionPreferenceMode): void {
  if (typeof window === "undefined") return;
  try {
    if (mode === "reduced") {
      window.localStorage.setItem(REDUCED_MOTION_STORAGE_KEY, "reduced");
    } else {
      window.localStorage.removeItem(REDUCED_MOTION_STORAGE_KEY);
    }
  } catch {
    // Armazenamento indisponível — mantém estado apenas em memória
  }
}

/**
 * Provedor global de preferência de movimento do GINGA:
 * - Respeita `prefers-reduced-motion: reduce` desde a primeira pintura em CSS
 *   e sincroniza com React, Motion, timers e WebGL.
 * - Oferece controle local discreto (`system` ↔ `reduced`) persistido sem bloquear SSR.
 */
export function MotionPreferenceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [systemReduced, setSystemReduced] = React.useState(false);
  const [mode, setModeState] = React.useState<MotionPreferenceMode>("system");

  React.useEffect(() => {
    setModeState(readStoredMode());

    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setSystemReduced(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  const reducedMotion = systemReduced || mode === "reduced";

  React.useEffect(() => {
    if (typeof document === "undefined") return;
    if (reducedMotion) {
      document.documentElement.dataset.reducedMotion = "true";
    } else {
      delete document.documentElement.dataset.reducedMotion;
    }
  }, [reducedMotion]);

  const setMode = React.useCallback((next: MotionPreferenceMode) => {
    setModeState(next);
    writeStoredMode(next);
  }, []);

  const toggleReducedMotion = React.useCallback(() => {
    setModeState((prev) => {
      const next: MotionPreferenceMode = prev === "reduced" ? "system" : "reduced";
      writeStoredMode(next);
      return next;
    });
  }, []);

  const value = React.useMemo<MotionPreferenceContextValue>(
    () => ({
      reducedMotion,
      systemReduced,
      mode,
      setMode,
      toggleReducedMotion,
    }),
    [reducedMotion, systemReduced, mode, setMode, toggleReducedMotion]
  );

  return (
    <MotionPreferenceContext.Provider value={value}>
      {children}
    </MotionPreferenceContext.Provider>
  );
}

export function useMotionPreference(): MotionPreferenceContextValue {
  return React.useContext(MotionPreferenceContext);
}
