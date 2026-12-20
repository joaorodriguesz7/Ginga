"use client";

import * as React from "react";
import { Pause, Play } from "lucide-react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { GINGA_TRANSITIONS } from "@/design-system";
import { cn } from "@/lib/cn";

interface HeroPhase {
  code: string;
  label: string;
  home: { id: string; num: string; x: number; y: number; active?: boolean }[];
  away: { id: string; num: string; x: number; y: number }[];
  ball: { x: number; y: number };
  passCurve: { d: string; highlight?: boolean };
  runCurve?: string;
  corridor?: { x: number; y: number; w: number; h: number };
}

/**
 * Sequência tática ilustrativa em 6 tempos contínuos sobre campo FIFA (105 × 68 m):
 * 1. Organização inicial -> 2. Circulação -> 3. Aproximação do meia ->
 * 4. Abertura lateral -> 5. Passe entre linhas -> 6. Infiltração coordenada.
 */
const TACTICAL_PHASES: readonly HeroPhase[] = [
  {
    code: "01",
    label: "Organização inicial · saída 3+2",
    home: [
      { id: "h1", num: "1", x: 10, y: 34 },
      { id: "h4", num: "4", x: 24, y: 22, active: true },
      { id: "h3", num: "3", x: 24, y: 46 },
      { id: "h5", num: "5", x: 37, y: 34 },
      { id: "h8", num: "8", x: 52, y: 22 },
      { id: "h10", num: "10", x: 56, y: 43 },
      { id: "h7", num: "7", x: 64, y: 12 },
      { id: "h9", num: "9", x: 74, y: 34 },
    ],
    away: [
      { id: "a9", num: "9", x: 38, y: 28 },
      { id: "a7", num: "7", x: 46, y: 17 },
      { id: "a6", num: "6", x: 53, y: 35 },
      { id: "a8", num: "8", x: 58, y: 49 },
      { id: "a4", num: "4", x: 72, y: 27 },
      { id: "a3", num: "3", x: 73, y: 42 },
    ],
    ball: { x: 27.6, y: 24.4 },
    passCurve: { d: "M 27.6 24.4 Q 32.5 28 35.2 32.4" },
  },
  {
    code: "02",
    label: "Circulação e atração da 1ª linha",
    home: [
      { id: "h1", num: "1", x: 12, y: 34 },
      { id: "h4", num: "4", x: 28, y: 20 },
      { id: "h3", num: "3", x: 29, y: 48 },
      { id: "h5", num: "5", x: 40, y: 34, active: true },
      { id: "h8", num: "8", x: 51, y: 25 },
      { id: "h10", num: "10", x: 58, y: 44 },
      { id: "h7", num: "7", x: 68, y: 11 },
      { id: "h9", num: "9", x: 76, y: 34 },
    ],
    away: [
      { id: "a9", num: "9", x: 39, y: 31 },
      { id: "a7", num: "7", x: 48, y: 20 },
      { id: "a6", num: "6", x: 54, y: 36 },
      { id: "a8", num: "8", x: 60, y: 48 },
      { id: "a4", num: "4", x: 74, y: 27 },
      { id: "a3", num: "3", x: 75, y: 42 },
    ],
    ball: { x: 43.2, y: 31.8 },
    passCurve: { d: "M 43.2 31.8 Q 47 28.5 49.4 26.5" },
  },
  {
    code: "03",
    label: "Aproximação do meio-campista",
    home: [
      { id: "h1", num: "1", x: 14, y: 34 },
      { id: "h4", num: "4", x: 33, y: 20 },
      { id: "h3", num: "3", x: 34, y: 48 },
      { id: "h5", num: "5", x: 44, y: 35 },
      { id: "h8", num: "8", x: 50, y: 26, active: true },
      { id: "h10", num: "10", x: 62, y: 42 },
      { id: "h7", num: "7", x: 73, y: 10 },
      { id: "h9", num: "9", x: 79, y: 32 },
    ],
    away: [
      { id: "a9", num: "9", x: 43, y: 33 },
      { id: "a7", num: "7", x: 51, y: 23 },
      { id: "a6", num: "6", x: 58, y: 36 },
      { id: "a8", num: "8", x: 64, y: 47 },
      { id: "a4", num: "4", x: 76, y: 26 },
      { id: "a3", num: "3", x: 78, y: 41 },
    ],
    ball: { x: 53.2, y: 23.6 },
    passCurve: { d: "M 53.2 23.6 Q 63 14.5 71 11.2" },
    corridor: { x: 57, y: 15, w: 22, h: 16 },
  },
  {
    code: "04",
    label: "Amplitude lateral para abrir o corredor",
    home: [
      { id: "h1", num: "1", x: 16, y: 34 },
      { id: "h4", num: "4", x: 38, y: 22 },
      { id: "h3", num: "3", x: 39, y: 47 },
      { id: "h5", num: "5", x: 49, y: 34 },
      { id: "h8", num: "8", x: 59, y: 23 },
      { id: "h10", num: "10", x: 67, y: 38 },
      { id: "h7", num: "7", x: 75, y: 10, active: true },
      { id: "h9", num: "9", x: 83, y: 31 },
    ],
    away: [
      { id: "a9", num: "9", x: 48, y: 32 },
      { id: "a7", num: "7", x: 60, y: 18 },
      { id: "a6", num: "6", x: 63, y: 33 },
      { id: "a8", num: "8", x: 69, y: 46 },
      { id: "a4", num: "4", x: 77, y: 21 },
      { id: "a3", num: "3", x: 81, y: 38 },
    ],
    ball: { x: 74.2, y: 13.6 },
    passCurve: { d: "M 74.2 13.6 Q 70.5 24.5 68 35.6", highlight: true },
    corridor: { x: 61, y: 27, w: 21, h: 18 },
  },
  {
    code: "05",
    label: "Passe entre linhas no entrelinhas",
    home: [
      { id: "h1", num: "1", x: 18, y: 34 },
      { id: "h4", num: "4", x: 43, y: 23 },
      { id: "h3", num: "3", x: 44, y: 47 },
      { id: "h5", num: "5", x: 54, y: 35 },
      { id: "h8", num: "8", x: 68, y: 20 },
      { id: "h10", num: "10", x: 69, y: 37, active: true },
      { id: "h7", num: "7", x: 81, y: 13 },
      { id: "h9", num: "9", x: 86, y: 34 },
    ],
    away: [
      { id: "a9", num: "9", x: 53, y: 33 },
      { id: "a7", num: "7", x: 65, y: 22 },
      { id: "a6", num: "6", x: 68, y: 34 },
      { id: "a8", num: "8", x: 74, y: 46 },
      { id: "a4", num: "4", x: 82, y: 24 },
      { id: "a3", num: "3", x: 85, y: 39 },
    ],
    ball: { x: 72.2, y: 34.8 },
    passCurve: { d: "M 72.2 34.8 Q 80 27.2 87.2 23.2", highlight: true },
    runCurve: "M 68 20 Q 80 18 89 22",
    corridor: { x: 74, y: 14, w: 20, h: 16 },
  },
  {
    code: "06",
    label: "Infiltração coordenada no último terço",
    home: [
      { id: "h1", num: "1", x: 19, y: 34 },
      { id: "h4", num: "4", x: 45, y: 24 },
      { id: "h3", num: "3", x: 46, y: 46 },
      { id: "h5", num: "5", x: 58, y: 35 },
      { id: "h8", num: "8", x: 89, y: 22, active: true },
      { id: "h10", num: "10", x: 74, y: 39 },
      { id: "h7", num: "7", x: 86, y: 12 },
      { id: "h9", num: "9", x: 91, y: 36 },
    ],
    away: [
      { id: "a9", num: "9", x: 57, y: 34 },
      { id: "a7", num: "7", x: 70, y: 24 },
      { id: "a6", num: "6", x: 75, y: 35 },
      { id: "a8", num: "8", x: 80, y: 45 },
      { id: "a4", num: "4", x: 87, y: 26 },
      { id: "a3", num: "3", x: 89, y: 40 },
    ],
    ball: { x: 92.2, y: 23.4 },
    passCurve: { d: "M 72.2 34.8 Q 80 27.2 87.2 23.2", highlight: true },
    corridor: { x: 80, y: 14, w: 18, h: 18 },
  },
] as const;

export interface TacticalHeroProps {
  className?: string;
}

export function TacticalHero({ className }: TacticalHeroProps) {
  const reducedMotion = useReducedMotion();
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [phaseIdx, setPhaseIdx] = React.useState(0);
  const [paused, setPaused] = React.useState(false);
  const [isVisible, setIsVisible] = React.useState(true);
  const [tabActive, setTabActive] = React.useState(true);
  const markerId = React.useId();

  // Reação sutil ao cursor em desktop (pointer fine, sem motion reduzido)
  const rawTiltX = useMotionValue(0);
  const rawTiltY = useMotionValue(0);
  const rotateX = useSpring(rawTiltX, { stiffness: 140, damping: 24 });
  const rotateY = useSpring(rawTiltY, { stiffness: 140, damping: 24 });

  // Suspende animações quando o componente sai da viewport
  React.useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setIsVisible(entry.isIntersecting);
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Suspende animações quando a aba fica oculta
  React.useEffect(() => {
    const onVisibility = () => setTabActive(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // Loop contínuo da sequência tática (pausado em reduced-motion, pausa manual ou fora de foco)
  React.useEffect(() => {
    if (reducedMotion || paused || !isVisible || !tabActive) return;
    const timer = window.setInterval(() => {
      setPhaseIdx((curr) => (curr + 1) % TACTICAL_PHASES.length);
    }, 2200);
    return () => window.clearInterval(timer);
  }, [reducedMotion, paused, isVisible, tabActive]);

  // Quadro estático refinado (fase 05 — passe entre linhas) quando prefers-reduced-motion está ativo
  const activePhase = reducedMotion
    ? TACTICAL_PHASES[4]!
    : (TACTICAL_PHASES[phaseIdx] ?? TACTICAL_PHASES[0]!);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || e.pointerType !== "mouse") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    rawTiltX.set(-ny * 4.5);
    rawTiltY.set(nx * 5.5);
  };

  const handlePointerLeave = () => {
    rawTiltX.set(0);
    rawTiltY.set(0);
  };

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn("relative w-full select-none", className)}
    >
      {/* Halo atmosférico discreto integrando o campo ao fundo Deep Carbon */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 rounded-full opacity-55 blur-3xl"
        style={{
          background:
            "radial-gradient(ellipse at 58% 45%, rgba(47, 107, 255, 0.22), rgba(0, 209, 255, 0.08) 42%, transparent 72%)",
        }}
      />

      {/* Plano do campo com perspectiva sutil em desktop e plano direto em mobile */}
      <div className="relative [perspective:1200px]">
        <motion.div
          style={
            reducedMotion
              ? undefined
              : {
                  rotateX,
                  rotateY,
                  transformStyle: "preserve-3d",
                }
          }
          className="relative overflow-hidden rounded-[var(--radius-xl)] bg-gradient-to-br from-[#0D1E17] via-[#0B1615] to-[#0B0E14] ring-1 ring-white/10 shadow-[0_28px_72px_rgba(0,0,0,0.62)] md:[transform:rotateX(10deg)_rotateY(-4deg)]"
        >
          {/* Máscara sutil de integração nas bordas externas */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10"
            style={{
              background:
                "radial-gradient(ellipse at 54% 48%, transparent 56%, rgba(11, 14, 20, 0.68) 100%)",
            }}
          />

          <svg
            viewBox="0 0 105 68"
            className="block w-full h-auto"
            role="img"
            aria-label={`Campo tático interativo ilustrativo do GINGA — ${activePhase.label}`}
          >
            <defs>
              <linearGradient id={`hero-turf-${markerId}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#10251C" />
                <stop offset="55%" stopColor="#0D1D17" />
                <stop offset="100%" stopColor="#0B1117" />
              </linearGradient>
              <marker
                id={`hero-arrow-${markerId}`}
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="4.2"
                markerHeight="4.2"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#00D1FF" />
              </marker>
            </defs>

            <rect width="105" height="68" fill={`url(#hero-turf-${markerId})`} />

            {/* Faixas sutis de corte de gramado */}
            {Array.from({ length: 10 }, (_, idx) => (
              <rect
                key={idx}
                x={idx * 10.5}
                y={0}
                width={10.5}
                height={68}
                fill={idx % 2 === 0 ? "rgba(255,255,255,0.018)" : "transparent"}
              />
            ))}

            {/* Corredores táticos discretos */}
            <g stroke="rgba(148,163,184,0.1)" strokeWidth="0.18" strokeDasharray="1.2 1.5">
              <line x1="35" y1="0" x2="35" y2="68" />
              <line x1="70" y1="0" x2="70" y2="68" />
              <line x1="0" y1="13.84" x2="105" y2="13.84" />
              <line x1="0" y1="54.16" x2="105" y2="54.16" />
            </g>

            {/* Zona tática destacada na fase ativa */}
            {activePhase.corridor && (
              <motion.rect
                key={`corridor-${activePhase.code}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={GINGA_TRANSITIONS.context}
                x={activePhase.corridor.x}
                y={activePhase.corridor.y}
                width={activePhase.corridor.w}
                height={activePhase.corridor.h}
                rx={1.8}
                fill="rgba(0, 209, 255, 0.11)"
                stroke="rgba(0, 209, 255, 0.44)"
                strokeWidth="0.28"
                strokeDasharray="1.1 0.9"
              />
            )}

            {/* Geometria FIFA regulamentar */}
            <g fill="none" stroke="rgba(226, 232, 240, 0.42)" strokeWidth="0.28">
              <rect x="0.8" y="0.8" width="103.4" height="66.4" />
              <line x1="52.5" y1="0.8" x2="52.5" y2="67.2" />
              <circle cx="52.5" cy="34" r="9.15" />
              <circle cx="52.5" cy="34" r="0.45" fill="rgba(226, 232, 240, 0.55)" />
              <rect x="0.8" y="13.84" width="15.7" height="40.32" />
              <rect x="0.8" y="24.84" width="4.7" height="18.32" />
              <path d="M 16.5 26.69 A 9.15 9.15 0 0 1 16.5 41.31" />
              <rect x="88.5" y="13.84" width="15.7" height="40.32" />
              <rect x="99.5" y="24.84" width="4.7" height="18.32" />
              <path d="M 88.5 26.69 A 9.15 9.15 0 0 0 88.5 41.31" />
            </g>

            {/* Coordenadas espaciais discretas */}
            <g fill="rgba(148, 163, 184, 0.45)" fontSize="2.1" fontFamily="monospace">
              <text x="2.2" y="4.2">00.0m</text>
              <text x="53.6" y="4.2">52.5m</text>
              <text x="94.5" y="4.2">105.0m</text>
            </g>

            {/* Trajetória curva de infiltração secundária */}
            {activePhase.runCurve && (
              <motion.path
                key={`run-${activePhase.code}`}
                d={activePhase.runCurve}
                fill="none"
                stroke="rgba(47, 107, 255, 0.8)"
                strokeWidth="0.55"
                strokeDasharray="1.4 1.2"
                strokeLinecap="round"
                initial={{ pathLength: reducedMotion ? 1 : 0, opacity: 0.4 }}
                animate={{ pathLength: 1, opacity: 0.95 }}
                transition={GINGA_TRANSITIONS.context}
              />
            )}

            {/* Linha de passe curva coordenada */}
            <motion.path
              key={`pass-${activePhase.code}`}
              d={activePhase.passCurve.d}
              fill="none"
              stroke={activePhase.passCurve.highlight ? "#00D1FF" : "rgba(0, 209, 255, 0.78)"}
              strokeWidth={activePhase.passCurve.highlight ? "0.7" : "0.52"}
              strokeDasharray="1.8 1.2"
              strokeLinecap="round"
              markerEnd={`url(#hero-arrow-${markerId})`}
              initial={{ pathLength: reducedMotion ? 1 : 0.15, opacity: 0.5 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={GINGA_TRANSITIONS.context}
            />

            {/* Adversários (Equipe B — grafite claro) */}
            {activePhase.away.map((player) => (
              <motion.g
                key={player.id}
                animate={{ x: player.x, y: player.y }}
                transition={reducedMotion ? { duration: 0 } : GINGA_TRANSITIONS.tacticalSpring}
              >
                <circle
                  r="2.05"
                  fill="#1E293B"
                  stroke="rgba(226, 232, 240, 0.65)"
                  strokeWidth="0.34"
                />
                <text
                  y="0.72"
                  textAnchor="middle"
                  fill="#CBD5E1"
                  fontSize="1.85"
                  fontWeight="600"
                  fontFamily="monospace"
                >
                  {player.num}
                </text>
              </motion.g>
            ))}

            {/* Equipe com posse (Telemetry Blue) */}
            {activePhase.home.map((player) => (
              <motion.g
                key={player.id}
                animate={{ x: player.x, y: player.y }}
                transition={reducedMotion ? { duration: 0 } : GINGA_TRANSITIONS.tacticalSpring}
              >
                {player.active && (
                  <circle
                    r="3.5"
                    fill="rgba(47, 107, 255, 0.24)"
                    stroke="rgba(0, 209, 255, 0.65)"
                    strokeWidth="0.25"
                  />
                )}
                <circle
                  r="2.2"
                  fill="#2F6BFF"
                  stroke="#E2E8F0"
                  strokeWidth={player.active ? "0.45" : "0.28"}
                />
                <text
                  y="0.76"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="1.95"
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  {player.num}
                </text>
              </motion.g>
            ))}

            {/* Bola com deslocamento contínuo */}
            <motion.g
              animate={{ x: activePhase.ball.x, y: activePhase.ball.y }}
              transition={reducedMotion ? { duration: 0 } : GINGA_TRANSITIONS.context}
            >
              <circle r="1.45" fill="rgba(0, 209, 255, 0.28)" />
              <circle r="0.9" fill="#F8FAFC" stroke="#0B0E14" strokeWidth="0.22" />
            </motion.g>
          </svg>

          {/* Barra de telemetria flutuante discreta sobre o rodapé do campo */}
          <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[rgba(11,14,20,0.82)] px-3.5 py-2.5 supports-[backdrop-filter]:backdrop-blur-[10px]">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="font-mono text-[11px] font-semibold text-[var(--color-accent)] tabular-nums shrink-0">
                {activePhase.code}/06
              </span>
              <span className="truncate text-xs text-[var(--color-text-primary)]">
                {activePhase.label}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-[var(--tracking-wide)] text-[var(--color-text-muted)]">
                Sequência ilustrativa
              </span>
              {!reducedMotion && (
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  aria-label={
                    paused
                      ? "Reproduzir sequência tática ilustrativa"
                      : "Pausar sequência tática ilustrativa"
                  }
                  className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-[var(--radius-sm)] border border-white/12 bg-[rgba(25,32,45,0.85)] text-xs font-medium text-[var(--color-text-primary)] hover:border-[var(--color-primary-border)] transition-colors cursor-pointer"
                >
                  {paused ? (
                    <>
                      <Play className="h-3.5 w-3.5 text-[var(--color-primary-text)]" aria-hidden="true" />
                      <span>Reproduzir</span>
                    </>
                  ) : (
                    <>
                      <Pause className="h-3.5 w-3.5 text-[var(--color-text-secondary)]" aria-hidden="true" />
                      <span>Pausar</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
