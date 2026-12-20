"use client";

import * as React from "react";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { useReducedMotion } from "motion/react";
import {
  PLAYBOOK_PITCH_LENGTH_M,
  PLAYBOOK_PITCH_WIDTH_M,
  type PlaybookLesson,
  type PlaybookScene,
} from "@ginga/contracts";
import {
  evaluateSceneAtTime,
  getSceneTotalDurationMs,
  getStepStartTimesMs,
} from "@ginga/domain";
import { Badge, Button, SegmentedControl } from "@/design-system";

export type PlaybackSpeed = "0.5" | "1" | "1.5";

export interface PlaybookBoard2DProps {
  lesson: PlaybookLesson;
  scene: PlaybookScene;
  initialTimeMs?: number;
  onStepChange?: (stepIndex: 0 | 1 | 2 | 3) => void;
  onPersistCheckpoint?: (stepIndex: 0 | 1 | 2 | 3, timeMs: number) => void;
}

function formatSeconds(ms: number): string {
  const s = Math.max(0, ms / 1000);
  return `${s.toFixed(1)}s`;
}

function usePrefersReducedMotion(): boolean {
  const motionPref = useReducedMotion();
  const [mediaPref, setMediaPref] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setMediaPref(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  return Boolean(motionPref || mediaPref);
}

/**
 * Prancheta tática exclusivamente 2D com relógio único (`requestAnimationFrame`)
 * isolado neste componente para evitar re-renderização da página inteira.
 */
export function PlaybookBoard2D({
  lesson,
  scene,
  initialTimeMs = 0,
  onStepChange,
  onPersistCheckpoint,
}: PlaybookBoard2DProps) {
  const reducedMotion = usePrefersReducedMotion();
  const markerId = React.useId();

  const totalDurationMs = React.useMemo(() => getSceneTotalDurationMs(scene), [scene]);
  const stepStarts = React.useMemo(() => getStepStartTimesMs(scene), [scene]);

  const [timeMs, setTimeMs] = React.useState(() =>
    Math.max(0, Math.min(totalDurationMs, initialTimeMs))
  );
  const [playing, setPlaying] = React.useState(false);
  const [speed, setSpeed] = React.useState<PlaybackSpeed>("1");
  const [showDrawings, setShowDrawings] = React.useState(true);
  const [pauseBeforeSolution, setPauseBeforeSolution] = React.useState(true);
  const [waitingReveal, setWaitingReveal] = React.useState(false);

  const timeRef = React.useRef(timeMs);
  const speedRef = React.useRef(Number(speed));
  const pauseBeforeRef = React.useRef(pauseBeforeSolution);
  const lastStepNotifiedRef = React.useRef<0 | 1 | 2 | 3>(0);

  timeRef.current = timeMs;
  speedRef.current = Number(speed);
  pauseBeforeRef.current = pauseBeforeSolution;

  // Aplica posição inicial recuperada do storage sem iniciar reprodução automaticamente
  React.useEffect(() => {
    const clamped = Math.max(0, Math.min(totalDurationMs, initialTimeMs));
    timeRef.current = clamped;
    setTimeMs(clamped);
    setPlaying(false);
    setWaitingReveal(false);
  }, [initialTimeMs, totalDurationMs, scene.slug]);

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

  // Pausa automaticamente se a aba ficar oculta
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

      // Pausa opcional de leitura antes de revelar a 4ª etapa (solução)
      if (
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
  }, [playing, reducedMotion, stepStarts, totalDurationMs, onPersistCheckpoint]);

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
      // Em movimento reduzido, avança discretamente para o próximo estado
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

  const handleStepDelta = (delta: -1 | 1) => {
    const next = Math.max(0, Math.min(3, frame.stepIndex + delta)) as 0 | 1 | 2 | 3;
    jumpToStep(next);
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

  // Meia-lua FIFA (raio 9.15 m a partir da marca do pênalti em 11 m)
  const arcDy = Math.sqrt(9.15 * 9.15 - 5.5 * 5.5);
  const halfX = PLAYBOOK_PITCH_LENGTH_M / 2;
  const halfY = PLAYBOOK_PITCH_WIDTH_M / 2;

  return (
    <div className="flex flex-col gap-3.5">
      {/* Cabeçalho da prancheta */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="primary" dot>
            Etapa {frame.stepIndex + 1} / 4
          </Badge>
          {scene.isReducedClip ? (
            <Badge tone="neutral">Recorte da jogada</Badge>
          ) : (
            <Badge tone="neutral">Equipe completa (11×11)</Badge>
          )}
        </div>
        <span className="font-mono text-xs text-[var(--color-text-muted)] tabular-nums">
          {formatSeconds(frame.timeMs)} / {formatSeconds(totalDurationMs)}
        </span>
      </div>

      {/* Campo 2D FIFA (105 × 68 m) com interpolação suave baseada no relógio único */}
      <div
        className="relative w-full overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[#0F231A] shadow-[var(--shadow-md)] select-none"
        style={{ aspectRatio: "105 / 68" }}
      >
        <svg
          data-playbook-board="2d"
          viewBox={`0 0 ${PLAYBOOK_PITCH_LENGTH_M} ${PLAYBOOK_PITCH_WIDTH_M}`}
          className="block h-full w-full"
          role="img"
          aria-label={`Prancheta tática 2D de ${lesson.team} (${lesson.period}) — Etapa ${frame.stepIndex + 1} de 4: ${lesson.steps[frame.stepIndex]}`}
        >
          <defs>
            <marker
              id={`pb-pass-${markerId}`}
              viewBox="0 0 10 10"
              refX="7.5"
              refY="5"
              markerWidth="4.6"
              markerHeight="4.6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#00D1FF" />
            </marker>
            <marker
              id={`pb-run-${markerId}`}
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="4.2"
              markerHeight="4.2"
              orient="auto-start-reverse"
            >
              <path d="M 1 1.8 L 8.2 5 L 1 8.2" fill="none" stroke="#93B4FF" strokeWidth="1.6" />
            </marker>
            <marker
              id={`pb-press-${markerId}`}
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="4.2"
              markerHeight="4.2"
              orient="auto-start-reverse"
            >
              <path d="M 0.5 1.8 L 8.5 5 L 0.5 8.2 z" fill="#F59E0B" />
            </marker>
          </defs>

          {/* Faixas de gramado */}
          {Array.from({ length: 12 }, (_, idx) => {
            const w = PLAYBOOK_PITCH_LENGTH_M / 12;
            return (
              <rect
                key={idx}
                x={idx * w}
                y={0}
                width={w}
                height={PLAYBOOK_PITCH_WIDTH_M}
                fill={idx % 2 === 0 ? "#0F231A" : "#132C21"}
              />
            );
          })}

          {/* Grade tática discreta */}
          <g stroke="rgba(148,163,184,0.14)" strokeWidth="0.2" strokeDasharray="1.2 1.2">
            <line x1={35} y1={0} x2={35} y2={68} />
            <line x1={70} y1={0} x2={70} y2={68} />
            <line x1={0} y1={13.84} x2={105} y2={13.84} />
            <line x1={0} y1={54.16} x2={105} y2={54.16} />
          </g>

          {/* Marcações FIFA */}
          <g fill="none" stroke="rgba(226,232,240,0.62)" strokeWidth="0.32">
            <rect x={0.4} y={0.4} width={104.2} height={67.2} />
            <line x1={halfX} y1={0.4} x2={halfX} y2={67.6} />
            <circle cx={halfX} cy={halfY} r={9.15} />
            <circle cx={halfX} cy={halfY} r={0.45} fill="rgba(226,232,240,0.62)" />
            <rect x={0.4} y={halfY - 20.16} width={16.1} height={40.32} />
            <rect x={0.4} y={halfY - 9.16} width={5.1} height={18.32} />
            <path d={`M 16.5 ${halfY - arcDy} A 9.15 9.15 0 0 1 16.5 ${halfY + arcDy}`} />
            <rect x={88.5} y={halfY - 20.16} width={16.1} height={40.32} />
            <rect x={99.5} y={halfY - 9.16} width={5.1} height={18.32} />
            <path d={`M 88.5 ${halfY - arcDy} A 9.15 9.15 0 0 0 88.5 ${halfY + arcDy}`} />
          </g>

          {/* Zona decisiva única da etapa + desenhos diferenciados (ocultáveis) */}
          {showDrawings && (
            <>
              <g>
                <rect
                  x={frame.decisiveZone.x}
                  y={frame.decisiveZone.y}
                  width={frame.decisiveZone.width}
                  height={frame.decisiveZone.height}
                  rx={1.5}
                  fill="rgba(0, 209, 255, 0.13)"
                  stroke="rgba(0, 209, 255, 0.52)"
                  strokeWidth="0.35"
                  strokeDasharray="1.3 0.9"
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
                      ? frame.decisiveZone.y - 1.2
                      : frame.decisiveZone.y + 3.0
                  }
                  textAnchor="middle"
                  fill="rgba(226, 232, 240, 0.94)"
                  fontSize="1.95"
                  fontWeight="700"
                  fontFamily="monospace"
                  paintOrder="stroke"
                  stroke="#0B0E14"
                  strokeWidth="0.65"
                >
                  {frame.decisiveZone.label}
                </text>
              </g>

              {frame.drawings.map((d) => {
                const midX = (d.from.x + d.to.x) / 2;
                const midY = (d.from.y + d.to.y) / 2 + d.curveOffsetY;
                const pathD = `M ${d.from.x} ${d.from.y} Q ${midX} ${midY} ${d.to.x} ${d.to.y}`;
                const isPass = d.kind === "pass";
                const isPress = d.kind === "pressure";
                return (
                  <g key={d.id}>
                    <path
                      d={pathD}
                      fill="none"
                      stroke={isPass ? "#00D1FF" : isPress ? "#F59E0B" : "#93B4FF"}
                      strokeWidth={isPass ? "0.68" : "0.52"}
                      strokeDasharray={
                        isPass ? undefined : isPress ? "0.9 0.9" : "1.9 1.2"
                      }
                      strokeLinecap="round"
                      markerEnd={`url(#${
                        isPass
                          ? `pb-pass-${markerId}`
                          : isPress
                            ? `pb-press-${markerId}`
                            : `pb-run-${markerId}`
                      })`}
                    />
                  </g>
                );
              })}
            </>
          )}

          {/* Jogadores de ambos os lados (formas e bordas distintas além da cor) */}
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
                    r="3.2"
                    fill="rgba(0, 209, 255, 0.22)"
                    stroke="#00D1FF"
                    strokeWidth="0.3"
                  />
                )}
                {isHome ? (
                  <circle
                    r="2.25"
                    fill={fill}
                    stroke="#F8FAFC"
                    strokeWidth="0.35"
                  />
                ) : (
                  <>
                    <circle
                      r="2.15"
                      fill={fill}
                      stroke="#E2E8F0"
                      strokeWidth="0.4"
                    />
                    <circle
                      r="1.55"
                      fill="none"
                      stroke="rgba(226,232,240,0.35)"
                      strokeWidth="0.18"
                    />
                  </>
                )}
                <text
                  y="0.75"
                  textAnchor="middle"
                  fill={textColor}
                  fontSize="1.85"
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
                    fontSize="1.85"
                    fontWeight="600"
                    fontFamily="sans-serif"
                    paintOrder="stroke"
                    stroke="#0B0E14"
                    strokeWidth="0.58"
                  >
                    {actor.label}
                  </text>
                )}
              </g>
            );
          })}

          {/* Bola física animada */}
          <g transform={`translate(${frame.ball.x}, ${frame.ball.y})`}>
            <circle r="1.45" fill="rgba(0, 209, 255, 0.28)" />
            <circle r="0.92" fill="#FFFFFF" stroke="#0B0E14" strokeWidth="0.26" />
          </g>
        </svg>

        {/* Pausa opcional de leitura antes da 4ª etapa ("O que você faria agora?") */}
        {waitingReveal && (
          <div
            role="status"
            className="absolute inset-x-3 bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-accent-border)] bg-[rgba(11,14,20,0.92)] px-4 py-3 shadow-[var(--shadow-lg)] supports-[backdrop-filter]:backdrop-blur-[10px]"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <HelpCircle className="h-4 w-4 text-[var(--color-accent)] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                  O que você faria agora?
                </p>
                <p className="text-xs text-[var(--color-text-secondary)]">
                  Observe os espaços abertos na prancheta antes de ver a solução.
                </p>
              </div>
            </div>
            <Button variant="primary" size="sm" onClick={handleRevealSolution}>
              Revelar 4ª etapa
            </Button>
          </div>
        )}
      </div>

      {/* Explicação sincronizada da etapa corrente */}
      <div className="rounded-[var(--radius-md)] bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] uppercase tracking-[var(--tracking-wide)] text-[var(--color-primary-text)]">
            Etapa {frame.stepIndex + 1} de 4 · {frame.decisiveZone.label}
          </span>
          {reducedMotion && (
            <span className="font-mono text-[10px] text-[var(--color-text-muted)]">
              Movimento reduzido (avanço discreto)
            </span>
          )}
        </div>
        <p className="mt-1 text-sm sm:text-base font-medium text-[var(--color-text-primary)] leading-relaxed">
          {lesson.steps[frame.stepIndex]}
        </p>
      </div>

      {/* Linha do tempo arrastável */}
      <div className="flex flex-col gap-1.5">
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
          className="h-2 w-full cursor-pointer accent-[var(--color-primary)]"
        />
        <div className="grid grid-cols-4 gap-1.5">
          {([0, 1, 2, 3] as const).map((idx) => {
            const active = frame.stepIndex === idx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => jumpToStep(idx)}
                aria-pressed={active}
                className={`min-h-[36px] rounded-[var(--radius-sm)] border font-mono text-xs transition-colors cursor-pointer ${
                  active
                    ? "border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] text-[var(--color-text-primary)] font-semibold"
                    : "border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                Etapa {idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* Controles principais ao alcance do polegar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant={playing ? "secondary" : "primary"}
            size="md"
            leftIcon={
              playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />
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

          <Button
            variant="secondary"
            size="md"
            aria-label="Voltar uma etapa"
            disabled={frame.stepIndex === 0}
            onClick={() => handleStepDelta(-1)}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            variant="secondary"
            size="md"
            aria-label="Avançar uma etapa"
            disabled={frame.stepIndex === 3}
            onClick={() => handleStepDelta(1)}
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>

          <Button
            variant="ghost"
            size="md"
            leftIcon={<RotateCcw className="h-4 w-4" />}
            onClick={handleRestart}
          >
            Reiniciar
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            ariaLabel="Velocidade da reprodução"
            value={speed}
            onChange={setSpeed}
            options={[
              { value: "0.5", label: "0,5×" },
              { value: "1", label: "1×" },
              { value: "1.5", label: "1,5×" },
            ]}
          />

          <Button
            variant="ghost"
            size="sm"
            aria-pressed={!showDrawings}
            leftIcon={
              showDrawings ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )
            }
            onClick={() => setShowDrawings((v) => !v)}
          >
            {showDrawings ? "Ocultar desenhos" : "Mostrar desenhos"}
          </Button>
        </div>
      </div>

      {/* Legenda diferenciada (forma + traço + cor) e opção de pausa de leitura */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border-subtle)] pt-2.5 text-[11px] text-[var(--color-text-secondary)]">
        <div className="flex flex-wrap items-center gap-3 font-mono">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-5 bg-[#00D1FF]" />
            <span>Passe</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-[#93B4FF]" />
            <span>Deslocamento</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-5 border-t-2 border-dotted border-[#F59E0B]" />
            <span>Pressão/Reação</span>
          </span>
        </div>

        <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs">
          <input
            type="checkbox"
            checked={pauseBeforeSolution}
            onChange={(e) => {
              setPauseBeforeSolution(e.target.checked);
              if (!e.target.checked) setWaitingReveal(false);
            }}
            className="accent-[var(--color-primary)]"
          />
          <span>Pausar antes da 4ª etapa</span>
        </label>
      </div>
    </div>
  );
}
