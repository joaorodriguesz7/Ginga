"use client";

import * as React from "react";

export interface PerfDegradationOptions {
  /** Só monitora enquanto houver interação/animação ativa (nunca roda RAF em repouso) */
  active: boolean;
  /** Intervalo considerado quadro lento (ms). Padrão: 33 ms (~30 fps) */
  slowFrameThresholdMs?: number;
  /** Fração de quadros lentos numa janela para degradar. Padrão: 0.28 (28%) */
  degradeSlowRatio?: number;
  /** Janelas consecutivas lentas antes de ativar degradação (histerese de entrada) */
  degradeWindowsRequired?: number;
  /** Janelas consecutivas saudáveis antes de recuperar (histerese de saída) */
  recoverWindowsRequired?: number;
  /** Número de quadros por janela de medição */
  windowFrames?: number;
}

/**
 * Monitor leve de orçamento de renderização com histerese:
 * - Zero trabalho em repouso (`active = false`) e pausa automática com aba oculta.
 * - Evita oscilação entre estados exigindo múltiplas janelas consecutivas para
 *   degradar ou recuperar qualidade visual (ex.: remover movimento periférico ou reduzir DPR 3D 1,5→1).
 */
export function useSustainedPerfDegradation({
  active,
  slowFrameThresholdMs = 33,
  degradeSlowRatio = 0.28,
  degradeWindowsRequired = 2,
  recoverWindowsRequired = 3,
  windowFrames = 24,
}: PerfDegradationOptions): boolean {
  const [degraded, setDegraded] = React.useState(false);

  const degradedRef = React.useRef(false);
  const badWindowsRef = React.useRef(0);
  const goodWindowsRef = React.useRef(0);

  React.useEffect(() => {
    if (!active || typeof window === "undefined") return;

    let rafId = 0;
    let lastTs = 0;
    let samples: number[] = [];

    const tick = (now: number) => {
      if (document.hidden) {
        lastTs = 0;
        samples = [];
        return;
      }

      if (lastTs > 0) {
        const dt = now - lastTs;
        // Ignora pausas artificiais (> 250 ms) de troca de aba ou GC de carregamento
        if (dt > 0 && dt < 250) {
          samples.push(dt);
        }
      }
      lastTs = now;

      if (samples.length >= windowFrames) {
        const slowCount = samples.filter((d) => d > slowFrameThresholdMs).length;
        const slowRatio = slowCount / samples.length;
        samples = [];

        if (!degradedRef.current) {
          if (slowRatio >= degradeSlowRatio) {
            badWindowsRef.current += 1;
            if (badWindowsRef.current >= degradeWindowsRequired) {
              degradedRef.current = true;
              badWindowsRef.current = 0;
              goodWindowsRef.current = 0;
              setDegraded(true);
            }
          } else {
            badWindowsRef.current = 0;
          }
        } else {
          if (slowRatio <= 0.08) {
            goodWindowsRef.current += 1;
            if (goodWindowsRef.current >= recoverWindowsRequired) {
              degradedRef.current = false;
              goodWindowsRef.current = 0;
              badWindowsRef.current = 0;
              setDegraded(false);
            }
          } else {
            goodWindowsRef.current = 0;
          }
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      if (document.hidden) {
        window.cancelAnimationFrame(rafId);
        lastTs = 0;
        samples = [];
      } else {
        window.cancelAnimationFrame(rafId);
        lastTs = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [
    active,
    slowFrameThresholdMs,
    degradeSlowRatio,
    degradeWindowsRequired,
    recoverWindowsRequired,
    windowFrames,
  ]);

  return degraded;
}
