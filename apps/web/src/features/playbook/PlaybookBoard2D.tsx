"use client";

import * as React from "react";
import {
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Route,
} from "lucide-react";
import { useReducedMotion } from "motion/react";
import {
  PLAYBOOK_CHAPTER_META,
  PLAYBOOK_PITCH_LENGTH_M,
  PLAYBOOK_PITCH_WIDTH_M,
  type PlaybookChapterKey,
  type PlaybookLesson,
  type PlaybookScene,
} from "@ginga/contracts";
import {
  evaluateSceneAtTime,
  getSceneTotalDurationMs,
  getStepStartTimesMs,
} from "@ginga/domain";
import { Button } from "@/design-system";
import { useMotionPreference } from "@/lib/motionPreference";

export type PlaybackSpeed = "0.5" | "1" | "1.5";

export interface PlaybookBoard2DProps {
  lesson: PlaybookLesson;
  scene: PlaybookScene;
  /** Textos dos 4 passos do capítulo ativo (padrão: `lesson.steps`) */
  stepDescriptions?: readonly [string, string, string, string];
  /** Capítulo ativo (`preparation` | `mechanism` | `response`) */
  chapter?: PlaybookChapterKey;
  /** Título curto do capítulo ativo */
  chapterTitle?: string;
  /** Modo compacto de prévia no catálogo vs estudo completo em 12 passos */
  mode?: "preview" | "study";
  /** Posição inicial (em ms) dentro do capítulo ativo — sempre inicia pausada */
  initialTimeMs?: number;
  /** Chave de reinicialização controlada ao trocar filosofia/capítulo */
  resetNonce?: string | number;
  /** Callbacks para navegação contínua entre capítulos (4→5, 8→9, 5→4, 9→8) */
  onRequestPrevChapter?: () => void;
  onRequestNextChapter?: () => void;
  hasPrevChapter?: boolean;
  hasNextChapter?: boolean;
  /** Mensagem transitória ao trocar recorte tático entre capítulos */
  transitionNotice?: string | null;
  onStepChange?: (stepIndex: 0 | 1 | 2 | 3) => void;
  onPersistCheckpoint?: (stepIndex: 0 | 1 | 2 | 3, timeMs: number) => void;
}

function formatSeconds(ms: number): string {
  const s = Math.max(0, ms / 1000);
  return `${s.toFixed(1)}s`;
}

function usePrefersReducedMotion(): boolean {
  const motionPref = useReducedMotion();
  const { reducedMotion: globalReduced } = useMotionPreference();
  const [mediaPref, setMediaPref] = React.useState(false);

  React.useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setMediaPref(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  return Boolean(globalReduced || motionPref || mediaPref);
}

/**
 * Prancheta vetorial exclusivamente 2D (105 × 68 m) em azul-marinho escuro
 * com relógio único (`requestAnimationFrame`) isolado neste componente.
 *
 * Codificação visual oficial da Fase 4.1:
 * - Corrida (`run`): traço azul contínuo com seta direcional
 * - Passe (`pass`): traço claro tracejado com seta direcional
 * - Pressão (`pressure`): traço âmbar pontilhado com sinal próprio
 * - Setor decisivo: área hachurada ilustrativa (nunca "mapa de calor medido")
 */
export function PlaybookBoard2D({
  lesson,
  scene,
  stepDescriptions,
  chapter = "mechanism",
  chapterTitle,
  mode = "study",
  initialTimeMs = 0,
  resetNonce,
  onRequestPrevChapter,
  onRequestNextChapter,
  hasPrevChapter = false,
  hasNextChapter = false,
  transitionNotice = null,
  onStepChange,
  onPersistCheckpoint,
}: PlaybookBoard2DProps) {
  const reducedMotion = usePrefersReducedMotion();
  const uid = React.useId().replace(/:/g, "");

  const descriptions = stepDescriptions ?? lesson.steps;
  const chapterMeta = PLAYBOOK_CHAPTER_META[chapter];
  const totalDurationMs = React.useMemo(
    () => getSceneTotalDurationMs(scene),
    [scene]
  );
  const stepStarts = React.useMemo(() => getStepStartTimesMs(scene), [scene]);

  const [timeMs, setTimeMs] = React.useState(() =>
    Math.max(0, Math.min(totalDurationMs, initialTimeMs))
  );
  const [playing, setPlaying] = React.useState(false);
  const [speed, setSpeed] = React.useState<PlaybackSpeed>("1");
  const [showLines, setShowLines] = React.useState(true);
  const [showZones, setShowZones] = React.useState(true);
  const [pauseBeforeSolution, setPauseBeforeSolution] = React.useState(
    mode === "study"
  );
  const [waitingReveal, setWaitingReveal] = React.useState(false);

  const timeRef = React.useRef(timeMs);
  const speedRef = React.useRef(Number(speed));
  const pauseBeforeRef = React.useRef(pauseBeforeSolution);
  const lastStepNotifiedRef = React.useRef<0 | 1 | 2 | 3>(0);

  timeRef.current = timeMs;
  speedRef.current = Number(speed);
  pauseBeforeRef.current = pauseBeforeSolution;

  // Ao trocar filosofia, capítulo ou posição restaurada: pausa e descarta estado anterior
  React.useEffect(() => {
    const clamped = Math.max(0, Math.min(totalDurationMs, initialTimeMs));
    timeRef.current = clamped;
    setTimeMs(clamped);
    setPlaying(false);
    setWaitingReveal(false);
    const evaluated = evaluateSceneAtTime(scene, clamped);
    lastStepNotifiedRef.current = evaluated.stepIndex;
    onStepChange?.(evaluated.stepIndex);
  }, [initialTimeMs, totalDurationMs, scene, chapter, resetNonce, onStepChange]);

  const frame = React.useMemo(
    () => evaluateSceneAtTime(scene, timeMs),
    [scene, timeMs]
  );

  React.useEffect(() => {
    if (frame.stepIndex !== lastStepNotifiedRef.current) {
      lastStepNotifiedRef.current = frame.stepIndex;
      onStepChange?.(frame.stepIndex);
    }
  }, [frame.stepIndex, onStepChange]);

  // Pausa automaticamente em aba oculta
  React.useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && playing) {
        setPlaying(false);
        const cur = evaluateSceneAtTime(scene, timeRef.current);
        onPersistCheckpoint?.(cur.stepIndex, timeRef.current);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [playing, scene, onPersistCheckpoint]);

  // Relógio único via requestAnimationFrame; cancela ao desmontar ou sair da rota
  React.useEffect(() => {
    if (!playing || reducedMotion) return;
    let rafId = 0;
    let lastTs: number | null = null;
    const solutionStartMs = stepStarts[3];

    const tick = (nowTs: number) => {
      if (lastTs === null) {
        lastTs = nowTs;
      }
      const deltaMs = Math.min(100, Math.max(0, nowTs - lastTs));
      lastTs = nowTs;

      const prevTime = timeRef.current;
      let nextTime = prevTime + deltaMs * speedRef.current;

      if (
        mode === "study" &&
        pauseBeforeRef.current &&
        prevTime < solutionStartMs &&
        nextTime >= solutionStartMs
      ) {
        nextTime = Math.max(0, solutionStartMs - 1);
        timeRef.current = nextTime;
        setTimeMs(nextTime);
        setPlaying(false);
        setWaitingReveal(true);
        onPersistCheckpoint?.(2, nextTime);
        return;
      }

      if (nextTime >= totalDurationMs) {
        timeRef.current = totalDurationMs;
        setTimeMs(totalDurationMs);
        setPlaying(false);
        onPersistCheckpoint?.(3, totalDurationMs);
        return;
      }

      timeRef.current = nextTime;
      setTimeMs(nextTime);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    playing,
    reducedMotion,
    stepStarts,
    totalDurationMs,
    mode,
    onPersistCheckpoint,
  ]);

  const jumpToStep = (targetStep: 0 | 1 | 2 | 3) => {
    const targetMs = stepStarts[targetStep];
    setPlaying(false);
    setWaitingReveal(false);
    timeRef.current = targetMs;
    setTimeMs(targetMs);
    onStepChange?.(targetStep);
    onPersistCheckpoint?.(targetStep, targetMs);
  };

  const handleTogglePlay = () => {
    if (reducedMotion) {
      if (frame.stepIndex === 3 && hasNextChapter && onRequestNextChapter) {
        onRequestNextChapter();
        return;
      }
      const nextStep = ((frame.stepIndex + 1) % 4) as 0 | 1 | 2 | 3;
      jumpToStep(nextStep);
      return;
    }

    if (playing) {
      setPlaying(false);
      onPersistCheckpoint?.(frame.stepIndex, timeRef.current);
      return;
    }

    if (waitingReveal) {
      setWaitingReveal(false);
      const start4 = stepStarts[3];
      timeRef.current = start4;
      setTimeMs(start4);
      setPlaying(true);
      return;
    }

    if (timeRef.current >= totalDurationMs) {
      timeRef.current = 0;
      setTimeMs(0);
    }
    setPlaying(true);
  };

  const handleRestart = () => {
    setPlaying(false);
    setWaitingReveal(false);
    timeRef.current = 0;
    setTimeMs(0);
    onStepChange?.(0);
    onPersistCheckpoint?.(0, 0);
  };

  const handlePrevStep = () => {
    if (frame.stepIndex > 0) {
      jumpToStep((frame.stepIndex - 1) as 0 | 1 | 2 | 3);
      return;
    }
    if (hasPrevChapter && onRequestPrevChapter) {
      setPlaying(false);
      setWaitingReveal(false);
      onRequestPrevChapter();
    }
  };

  const handleNextStep = () => {
    if (frame.stepIndex < 3) {
      jumpToStep((frame.stepIndex + 1) as 0 | 1 | 2 | 3);
      return;
    }
    if (hasNextChapter && onRequestNextChapter) {
      setPlaying(false);
      setWaitingReveal(false);
      onRequestNextChapter();
    }
  };

  const handleScrub = (nextMs: number) => {
    const clamped = Math.max(0, Math.min(totalDurationMs, nextMs));
    setPlaying(false);
    setWaitingReveal(false);
    timeRef.current = clamped;
    setTimeMs(clamped);
  };

  const handleScrubCommit = () => {
    const evaluated = evaluateSceneAtTime(scene, timeRef.current);
    onPersistCheckpoint?.(evaluated.stepIndex, timeRef.current);
  };

  const handleRevealSolution = () => {
    setWaitingReveal(false);
    const start4 = stepStarts[3];
    timeRef.current = start4;
    setTimeMs(start4);
    onStepChange?.(3);
    if (!reducedMotion) {
      setPlaying(true);
    } else {
      onPersistCheckpoint?.(3, start4);
    }
  };

  const globalStepNumber = chapterMeta.stepOffset + frame.stepIndex + 1;
  const arcDy = Math.sqrt(9.15 * 9.15 - 5.5 * 5.5);
  const halfX = PLAYBOOK_PITCH_LENGTH_M / 2;
  const halfY = PLAYBOOK_PITCH_WIDTH_M / 2;
  const canGoPrev = frame.stepIndex > 0 || hasPrevChapter;
  const canGoNext = frame.stepIndex < 3 || hasNextChapter;
  const isCompact = mode === "preview";

  // Hierarquia didática determinística dentro do passo atual (sem atraso nem mola):
  // 1) Espaço útil abre a leitura, 2) jogador/portador em destaque, 3) opção de passe ganha ênfase.
  const stepStart = stepStarts[frame.stepIndex] ?? 0;
  const stepEnd =
    frame.stepIndex < 3
      ? (stepStarts[frame.stepIndex + 1] ?? totalDurationMs)
      : totalDurationMs;
  const stepSpan = Math.max(1, stepEnd - stepStart);
  const stepProgress = reducedMotion
    ? 1
    : Math.max(0, Math.min(1, (timeMs - stepStart) / stepSpan));
  const zoneEmphasis = reducedMotion
    ? 0.85
    : Math.min(1, 0.72 + Math.sin(Math.min(1, stepProgress * 1.6) * Math.PI) * 0.28);
  const playerEmphasis = reducedMotion
    ? 1
    : 0.84 + Math.max(0, Math.min(1, (stepProgress - 0.12) / 0.45)) * 0.16;
  const passEmphasis = reducedMotion
    ? 1
    : 0.72 + Math.max(0, Math.min(1, (stepProgress - 0.28) / 0.48)) * 0.28;

  const progressPct =
    totalDurationMs > 0
      ? Math.max(0, Math.min(100, (frame.timeMs / totalDurationMs) * 100))
      : 0;

  return (
    <div className="flex flex-col gap-2">
      {/* Frame limpo do campo vetorial 2D (semântica tática escura preservada apenas no gramado) */}
      <div
        data-ginga-media=""
        className="overflow-hidden rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[#0B1726]"
      >
        {/* Faixa superior discreta de contexto tático sobre o gramado */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#091320] px-3 py-1.5">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#A1BDFF]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  playing ? "bg-[#00D1FF]" : "bg-[#2F6BFF]"
                }`}
                aria-hidden="true"
              />
              {isCompact
                ? `Prévia · Cap. 2 de 3 · Passo ${globalStepNumber} de 12`
                : `Capítulo ${chapterMeta.number} de 3 · Passo ${globalStepNumber} de 12`}
            </span>
            {chapterTitle && (
              <span className="hidden sm:inline text-[11px] text-[#D3D4CA] truncate">
                · {chapterTitle}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-[10px] font-mono text-[#AFB3A8]">
            <span>{scene.isReducedClip ? "Recorte" : "11×11"}</span>
            <span className="hidden sm:inline" aria-hidden="true">·</span>
            <span className="hidden sm:inline">Recorte tático ilustrativo</span>
          </div>
        </div>

        {/* Campo 2D FIFA 105×68 em azul-marinho escuro com linhas cinza-azuladas */}
        <div
          className="relative w-full bg-[#0B1726] select-none"
          style={{ aspectRatio: "105 / 68" }}
        >
          <svg
            data-playbook-board="2d"
            data-chapter={chapter}
            data-lines-visible={showLines ? "true" : "false"}
            data-zones-visible={showZones ? "true" : "false"}
            viewBox={`0 0 ${PLAYBOOK_PITCH_LENGTH_M} ${PLAYBOOK_PITCH_WIDTH_M}`}
            className="block h-full w-full"
            role="img"
            aria-label={`Prancheta tática 2D de ${lesson.team} (${lesson.period}) — Capítulo ${chapterMeta.number} de 3, Passo ${globalStepNumber} de 12: ${descriptions[frame.stepIndex]}`}
          >
            <defs>
              {/* Padrão hachurado para o setor decisivo ilustrativo */}
              <pattern
                id={`pb-hatch-${uid}`}
                width="2.6"
                height="2.6"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(42)"
              >
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="2.6"
                  stroke="rgba(96, 165, 250, 0.34)"
                  strokeWidth="0.65"
                />
              </pattern>

              {/* Seta de CORRIDA (azul contínua) */}
              <marker
                id={`pb-run-${uid}`}
                viewBox="0 0 10 10"
                refX="7.8"
                refY="5"
                markerWidth="4.6"
                markerHeight="4.6"
                orient="auto-start-reverse"
              >
                <path d="M 0.5 1.3 L 9 5 L 0.5 8.7 z" fill="#3B82F6" />
              </marker>

              {/* Seta de PASSE (tracejado claro) */}
              <marker
                id={`pb-pass-${uid}`}
                viewBox="0 0 10 10"
                refX="7.5"
                refY="5"
                markerWidth="4.4"
                markerHeight="4.4"
                orient="auto-start-reverse"
              >
                <path
                  d="M 1 1.6 L 8.5 5 L 1 8.4"
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="1.65"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </marker>

              {/* Sinal próprio de PRESSÃO (âmbar) */}
              <marker
                id={`pb-press-${uid}`}
                viewBox="0 0 10 10"
                refX="7.5"
                refY="5"
                markerWidth="4.5"
                markerHeight="4.5"
                orient="auto-start-reverse"
              >
                <path d="M 1 1.5 L 9 5 L 1 8.5 L 3.4 5 z" fill="#F59E0B" />
              </marker>
            </defs>

            {/* Faixas sutis do campo azul-marinho escuro */}
            {Array.from({ length: 12 }, (_, idx) => {
              const w = PLAYBOOK_PITCH_LENGTH_M / 12;
              return (
                <rect
                  key={idx}
                  x={idx * w}
                  y={0}
                  width={w}
                  height={PLAYBOOK_PITCH_WIDTH_M}
                  fill={idx % 2 === 0 ? "#0B1726" : "#0E1D30"}
                />
              );
            })}

            {/* Grade tática discreta de corredores */}
            <g
              stroke="rgba(100, 116, 139, 0.16)"
              strokeWidth="0.18"
              strokeDasharray="1.1 1.2"
            >
              <line x1={35} y1={0} x2={35} y2={68} />
              <line x1={70} y1={0} x2={70} y2={68} />
              <line x1={0} y1={13.84} x2={105} y2={13.84} />
              <line x1={0} y1={54.16} x2={105} y2={54.16} />
            </g>

            {/* Marcações FIFA em cinza azulado */}
            <g fill="none" stroke="rgba(148, 163, 184, 0.58)" strokeWidth="0.32">
              <rect x={0.4} y={0.4} width={104.2} height={67.2} />
              <line x1={halfX} y1={0.4} x2={halfX} y2={67.6} />
              <circle cx={halfX} cy={halfY} r={9.15} />
              <circle
                cx={halfX}
                cy={halfY}
                r={0.45}
                fill="rgba(148, 163, 184, 0.65)"
              />
              <rect x={0.4} y={halfY - 20.16} width={16.1} height={40.32} />
              <rect x={0.4} y={halfY - 9.16} width={5.1} height={18.32} />
              <path
                d={`M 16.5 ${halfY - arcDy} A 9.15 9.15 0 0 1 16.5 ${halfY + arcDy}`}
              />
              <rect x={88.5} y={halfY - 20.16} width={16.1} height={40.32} />
              <rect x={99.5} y={halfY - 9.16} width={5.1} height={18.32} />
              <path
                d={`M 88.5 ${halfY - arcDy} A 9.15 9.15 0 0 0 88.5 ${halfY + arcDy}`}
              />
            </g>

            {/* Camada 1 (alternável): Setor decisivo hachurado — abre a leitura didática do espaço */}
            {showZones && (
              <g data-layer="zones" opacity={zoneEmphasis}>
                <rect
                  x={frame.decisiveZone.x}
                  y={frame.decisiveZone.y}
                  width={frame.decisiveZone.width}
                  height={frame.decisiveZone.height}
                  rx={1.5}
                  fill={`url(#pb-hatch-${uid})`}
                />
                <rect
                  x={frame.decisiveZone.x}
                  y={frame.decisiveZone.y}
                  width={frame.decisiveZone.width}
                  height={frame.decisiveZone.height}
                  rx={1.5}
                  fill="rgba(47, 107, 255, 0.09)"
                  stroke="rgba(96, 165, 250, 0.72)"
                  strokeWidth="0.38"
                  strokeDasharray="1.4 0.9"
                />
                <text
                  x={Math.max(
                    16,
                    Math.min(
                      PLAYBOOK_PITCH_LENGTH_M - 16,
                      frame.decisiveZone.x + frame.decisiveZone.width / 2
                    )
                  )}
                  y={
                    frame.decisiveZone.y > 4.5
                      ? frame.decisiveZone.y - 1.15
                      : frame.decisiveZone.y + 3.0
                  }
                  textAnchor="middle"
                  fill="rgba(226, 232, 240, 0.94)"
                  fontSize="1.9"
                  fontWeight="700"
                  fontFamily="monospace"
                  paintOrder="stroke"
                  stroke="#0B1726"
                  strokeWidth="0.65"
                >
                  {frame.decisiveZone.label}
                </text>
              </g>
            )}

            {/* Camada 2 (alternável): Linhas de corrida (azul contínua), passe (tracejado claro) e pressão (âmbar) */}
            {showLines && (
              <g data-layer="lines">
                {frame.drawings.map((d) => {
                  const midX = (d.from.x + d.to.x) / 2;
                  const midY = (d.from.y + d.to.y) / 2 + d.curveOffsetY;
                  const pathD = `M ${d.from.x} ${d.from.y} Q ${midX} ${midY} ${d.to.x} ${d.to.y}`;
                  const isPass = d.kind === "pass";
                  const isPress = d.kind === "pressure";
                  return (
                    <g
                      key={d.id}
                      opacity={isPass ? passEmphasis : playerEmphasis}
                    >
                      <path
                        d={pathD}
                        fill="none"
                        stroke={
                          isPass
                            ? "#E2E8F0"
                            : isPress
                              ? "#F59E0B"
                              : "#3B82F6"
                        }
                        strokeWidth={isPass ? "0.56" : isPress ? "0.58" : "0.66"}
                        strokeDasharray={
                          isPass
                            ? "2.0 1.25"
                            : isPress
                              ? "0.8 1.0"
                              : undefined
                        }
                        strokeLinecap="round"
                        markerEnd={`url(#${
                          isPass
                            ? `pb-pass-${uid}`
                            : isPress
                              ? `pb-press-${uid}`
                              : `pb-run-${uid}`
                        })`}
                      />
                      {isPress && (
                        <circle
                          cx={d.to.x}
                          cy={d.to.y}
                          r="2.9"
                          fill="none"
                          stroke="rgba(245, 158, 11, 0.45)"
                          strokeWidth="0.28"
                          strokeDasharray="0.9 0.7"
                        />
                      )}
                    </g>
                  );
                })}
              </g>
            )}

            {/* Jogadores numerados com alto contraste (forma + borda além da cor) */}
            {frame.actors.map(({ actor, x, y, hasBall }) => {
              const isHome = actor.side === "home";
              const fill =
                actor.role === "gk"
                  ? isHome
                    ? "#F59E0B"
                    : "#475569"
                  : isHome
                    ? scene.homeColor
                    : "#1E293B";
              const textColor =
                fill === "#E2E8F0" || fill === "#00D1FF" || fill === "#F59E0B"
                  ? "#0B0E14"
                  : "#FFFFFF";

              return (
                <g key={actor.id} transform={`translate(${x}, ${y})`}>
                  {hasBall && (
                    <circle
                      r={3.1 + (playerEmphasis - 0.84) * 1.4}
                      fill="rgba(0, 209, 255, 0.22)"
                      stroke="#00D1FF"
                      strokeWidth="0.36"
                      opacity={playerEmphasis}
                    />
                  )}
                  {isHome ? (
                    <circle
                      r="2.25"
                      fill={fill}
                      stroke="#F8FAFC"
                      strokeWidth="0.36"
                    />
                  ) : (
                    <>
                      <circle
                        r="2.15"
                        fill={fill}
                        stroke="#CBD5E1"
                        strokeWidth="0.4"
                      />
                      <circle
                        r="1.52"
                        fill="none"
                        stroke="rgba(226,232,240,0.34)"
                        strokeWidth="0.18"
                      />
                    </>
                  )}
                  <text
                    y="0.72"
                    textAnchor="middle"
                    fill={textColor}
                    fontSize="1.82"
                    fontWeight="700"
                    fontFamily="monospace"
                  >
                    {actor.number}
                  </text>
                  {actor.label && (
                    <text
                      y={y > 57.5 ? -3.2 : 4.15}
                      textAnchor="middle"
                      fill="#F1F5F9"
                      fontSize="1.8"
                      fontWeight="600"
                      fontFamily="sans-serif"
                      paintOrder="stroke"
                      stroke="#0B1726"
                      strokeWidth="0.6"
                    >
                      {actor.label}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Bola física distinta */}
            <g transform={`translate(${frame.ball.x}, ${frame.ball.y})`}>
              <circle r="1.55" fill="rgba(0, 209, 255, 0.3)" />
              <circle
                r="0.98"
                fill="#FFFFFF"
                stroke="#0B0E14"
                strokeWidth="0.28"
              />
            </g>
          </svg>

          {/* Pausa opcional de leitura antes da 4ª etapa no modo estudo */}
          {waitingReveal && (
            <div
              role="status"
              className="absolute inset-x-3 bottom-3 z-20 flex flex-wrap items-center justify-between gap-2.5 rounded-[var(--radius-md)] border border-white/20 bg-[#10110F]/95 px-3.5 py-2.5 text-[#F4F1E8] shadow-[var(--shadow-lg)] supports-[backdrop-filter]:backdrop-blur-[10px]"
            >
              <div className="flex items-start gap-2 min-w-0">
                <HelpCircle
                  className="h-4 w-4 text-[#A1BDFF] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs sm:text-sm font-semibold text-[#F4F1E8]">
                    O que você faria agora?
                  </p>
                  <p className="text-[11px] text-[#C8C3B8]">
                    Observe os espaços antes de revelar o último passo deste recorte.
                  </p>
                </div>
              </div>
              <Button variant="primary" size="sm" onClick={handleRevealSolution}>
                Revelar passo {chapterMeta.stepOffset + 4}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Barra editorial de controles sobre o tema claro/escuro da página (fora da caixa escura do gramado) */}
      <div className={`flex flex-col ${isCompact ? "gap-1.5" : "gap-2"}`}>
        {/* Scrubber limpo + 4 botões de passo local */}
        <div className="flex items-center gap-2.5">
          <div className="relative flex h-5 flex-1 items-center">
            <div className="pointer-events-none relative h-[3px] w-full rounded-full bg-[var(--color-border-subtle)]">
              <div
                className="h-full rounded-full bg-[var(--color-primary)]"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={totalDurationMs}
              step={50}
              value={Math.round(frame.timeMs)}
              aria-label="Linha do tempo da animação tática 2D"
              onChange={(e) => handleScrub(Number(e.target.value))}
              onMouseUp={handleScrubCommit}
              onTouchEnd={handleScrubCommit}
              onKeyUp={handleScrubCommit}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
            <span
              aria-hidden="true"
              style={{ left: `${progressPct}%` }}
              className="pointer-events-none absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--color-primary)] ring-2 ring-[var(--color-bg-canvas)]"
            />
          </div>

          <div className="flex items-center gap-1" role="group" aria-label="Passos deste capítulo">
            {([0, 1, 2, 3] as const).map((idx) => {
              const active = frame.stepIndex === idx;
              const stepNum = chapterMeta.stepOffset + idx + 1;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => jumpToStep(idx)}
                  aria-pressed={active}
                  aria-label={`Ir para passo ${stepNum}`}
                  className={`min-h-[30px] min-w-[28px] rounded-[var(--radius-xs)] border px-1.5 font-mono text-[11px] tabular-nums transition-colors cursor-pointer ${
                    active
                      ? "border-[var(--color-primary-text)] bg-[var(--color-primary-soft)] text-[var(--color-primary-text)] font-bold"
                      : "border-[var(--color-border-subtle)] bg-transparent text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text-primary)]"
                  }`}
                >
                  {String(stepNum).padStart(2, "0")}
                </button>
              );
            })}
          </div>
        </div>

        {/* Controles unificados na barra inferior (toque >= 44px no celular) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center justify-between gap-1.5 w-full sm:w-auto">
            <div className="flex items-center gap-1.5">
              <Button
                variant={playing ? "secondary" : "primary"}
                size="sm"
                className="min-h-[40px] sm:min-h-[34px] px-3"
                leftIcon={
                  playing ? (
                    <Pause className="h-3.5 w-3.5" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )
                }
                onClick={handleTogglePlay}
              >
                {reducedMotion
                  ? "Próximo estado"
                  : playing
                    ? "Pausar"
                    : waitingReveal
                      ? "Revelar"
                      : "Reproduzir"}
              </Button>

              <span className="font-mono text-xs font-semibold text-[var(--color-text-primary)] tabular-nums">
                Passo {String(globalStepNumber).padStart(2, "0")} / 12
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Passo anterior"
                disabled={!canGoPrev}
                onClick={handlePrevStep}
                className="inline-flex min-h-[40px] min-w-[40px] sm:min-h-[34px] sm:min-w-[34px] items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-border-strong)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                aria-label="Próximo passo"
                disabled={!canGoNext}
                onClick={handleNextStep}
                className="inline-flex min-h-[40px] min-w-[40px] sm:min-h-[34px] sm:min-w-[34px] items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-border-strong)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                aria-label="Reiniciar capítulo"
                onClick={handleRestart}
                className={`${
                  isCompact ? "hidden sm:inline-flex" : "inline-flex"
                } min-h-[40px] min-w-[40px] sm:min-h-[34px] sm:min-w-[34px] items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer`}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div
            className={`${
              isCompact ? "hidden sm:flex" : "flex"
            } flex-wrap items-center gap-1.5`}
          >
            {/* Velocidade compacta */}
            <div
              role="group"
              aria-label="Velocidade da reprodução"
              className="inline-flex items-center gap-0.5 border-r border-[var(--color-border-subtle)] pr-2"
            >
              {(
                [
                  { value: "0.5", label: "0,5×" },
                  { value: "1", label: "1×" },
                  { value: "1.5", label: "1,5×" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={speed === opt.value}
                  onClick={() => setSpeed(opt.value)}
                  className={`min-h-[34px] sm:min-h-[28px] px-1.5 rounded font-mono text-[11px] transition-colors cursor-pointer ${
                    speed === opt.value
                      ? "text-[var(--color-primary-text)] font-bold underline underline-offset-4"
                      : "text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Alternância de linhas e zonas */}
            <button
              type="button"
              aria-pressed={showLines}
              onClick={() => setShowLines((v) => !v)}
              className={`inline-flex min-h-[38px] sm:min-h-[30px] items-center gap-1 rounded-[var(--radius-sm)] border px-2 text-[11px] font-medium transition-colors cursor-pointer ${
                showLines
                  ? "border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]"
                  : "border-[var(--color-border-subtle)] bg-transparent text-[var(--color-text-muted)]"
              }`}
            >
              <Route className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Linhas</span>
            </button>

            <button
              type="button"
              aria-pressed={showZones}
              onClick={() => setShowZones((v) => !v)}
              className={`inline-flex min-h-[38px] sm:min-h-[30px] items-center gap-1 rounded-[var(--radius-sm)] border px-2 text-[11px] font-medium transition-colors cursor-pointer ${
                showZones
                  ? "border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]"
                  : "border-[var(--color-border-subtle)] bg-transparent text-[var(--color-text-muted)]"
              }`}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Zonas</span>
            </button>
          </div>
        </div>

        {/* Explicação sincronizada do passo corrente + aviso de transição de capítulo */}
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-[var(--color-border-subtle)] pt-1.5">
          <p className="text-xs sm:text-[13px] font-medium text-[var(--color-text-primary)] leading-snug">
            <span className="font-mono text-[11px] font-semibold text-[var(--color-primary-text)] mr-1.5 tabular-nums">
              {String(globalStepNumber).padStart(2, "0")}.
            </span>
            {descriptions[frame.stepIndex]}
          </p>
          <span className="font-mono text-[11px] text-[var(--color-text-muted)] tabular-nums shrink-0">
            {formatSeconds(frame.timeMs)} / {formatSeconds(totalDurationMs)}
          </span>
        </div>

        {transitionNotice && (
          <p
            role="status"
            aria-live="polite"
            className="rounded-[var(--radius-sm)] border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-2.5 py-1 text-[11px] text-[var(--color-text-primary)]"
          >
            {transitionNotice}
          </p>
        )}

        {reducedMotion && (
          <p className="font-mono text-[10px] text-[var(--color-text-muted)]">
            Movimento reduzido ativo (avanço discreto por passo)
          </p>
        )}

        {/* Legenda discreta (corrida, passe, pressão, setor) */}
        <div
          className={`${
            isCompact ? "hidden sm:flex" : "flex"
          } flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--color-text-muted)]`}
        >
          <div className="flex flex-wrap items-center gap-3 font-mono">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 bg-[#3B82F6]" />
              <span>Corrida</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-[var(--color-text-secondary)]" />
              <span>Passe</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 border-t-2 border-dotted border-[#F59E0B]" />
              <span>Pressão</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-3.5 rounded-[2px] border border-dashed border-[#60A5FA]/70 bg-[#2F6BFF]/20" />
                <span>Setor</span>
              </span>
            </div>

            {mode === "study" && (
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px]">
                <input
                  type="checkbox"
                  checked={pauseBeforeSolution}
                  onChange={(e) => {
                    setPauseBeforeSolution(e.target.checked);
                    if (!e.target.checked) setWaitingReveal(false);
                  }}
                  className="accent-[var(--color-primary)]"
                />
                <span>Pausar antes do passo {chapterMeta.stepOffset + 4}</span>
              </label>
            )}
        </div>
      </div>
    </div>
  );
}
