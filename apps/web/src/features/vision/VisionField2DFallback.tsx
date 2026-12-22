"use client";

import * as React from "react";
import type {
  CalibrationStatus,
  Point2D,
  PositionSource,
  SimulatedPass,
  SupportBoundsMeters,
  TeamId,
} from "@ginga/contracts";

export interface TacticalFieldActorItem {
  id: string;
  label: string;
  team_id: TeamId;
  position_pitch_m: Point2D;
  origin_pitch_m?: Point2D;
  position_source?: PositionSource;
  in_supported_area?: boolean;
  path_waypoints_m?: Point2D[];
  is_hypothesis?: boolean;
}

export interface TacticalFieldPassItem {
  pass_id: string;
  from_pitch_m: Point2D;
  to_pitch_m: Point2D;
  style: SimulatedPass["style"];
}

export interface TacticalFieldBallItem {
  current_pitch_m: Point2D;
  elevation_m: number;
  style: SimulatedPass["style"];
}

export interface VisionField2DFallbackProps {
  actors: readonly TacticalFieldActorItem[];
  passes?: readonly TacticalFieldPassItem[];
  activeBall?: TacticalFieldBallItem | null;
  selectedActorId: string | null;
  secondaryActorId?: string | null;
  onSelectActor: (id: string) => void;
  /** Interação do Modo 03 (Simulação): mover atleta ou marcar destino clicando no campo */
  interactionMode?: "select" | "move_actor" | "add_waypoint" | "add_pass";
  onPitchClick?: (pitchM: Point2D) => void;
  onDragActor?: (actorId: string, pitchM: Point2D) => void;
  supportBoundsM?: SupportBoundsMeters | null;
  calibrationStatus?: CalibrationStatus;
  leftGoalLabel?: string;
  rightGoalLabel?: string;
  /** Exibe posições originais e vetores de deslocamento (Modo Comparar) */
  compareShowOrigins?: boolean;
  /** Linha de distância entre 2 atletas (somente quando autorizada) */
  measuredDistanceM?: number | null;
  isSimulation?: boolean;
  fallbackReason?: string | null;
}

const TEAM_COLORS: Record<TeamId, string> = {
  team_a: "#2F6BFF",
  team_b: "#F59E0B",
  goalkeeper: "#10B981",
  referee: "#E2E8F0",
  unknown: "#94A3B8",
};

const PITCH_L = 105;
const PITCH_W = 68;
const PAD_X = 6;
const PAD_Y = 5;

/**
 * Vista tática 2D proporcional FIFA 105 × 68 m usada tanto como fallback resiliente
 * quando WebGL está indisponível quanto como alternativa rápida para edição de cenários.
 * Convenção documentada: X = 0→105 m (esq → dir), Y = 0→68 m (topo → base).
 */
export function VisionField2DFallback({
  actors,
  passes = [],
  activeBall = null,
  selectedActorId,
  secondaryActorId = null,
  onSelectActor,
  interactionMode = "select",
  onPitchClick,
  onDragActor,
  supportBoundsM = null,
  calibrationStatus = "degraded",
  leftGoalLabel = "Gol esquerdo (x = 0 m)",
  rightGoalLabel = "Gol direito (x = 105 m)",
  compareShowOrigins = false,
  measuredDistanceM = null,
  isSimulation = false,
  fallbackReason = null,
}: VisionField2DFallbackProps) {
  const svgRef = React.useRef<SVGSVGElement | null>(null);
  const [draggingId, setDraggingId] = React.useState<string | null>(null);

  const clientToPitchM = (clientX: number, clientY: number): Point2D | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const vbW = PITCH_L + PAD_X * 2;
    const vbH = PITCH_W + PAD_Y * 2;
    const vx = ((clientX - rect.left) / rect.width) * vbW;
    const vy = ((clientY - rect.top) / rect.height) * vbH;
    const x = Math.max(0, Math.min(PITCH_L, vx - PAD_X));
    const y = Math.max(0, Math.min(PITCH_W, vy - PAD_Y));
    return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) };
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingId) return;
    if (interactionMode === "select" || !onPitchClick) return;
    const pt = clientToPitchM(e.clientX, e.clientY);
    if (pt) onPitchClick(pt);
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingId || !onDragActor) return;
    const pt = clientToPitchM(e.clientX, e.clientY);
    if (pt) onDragActor(draggingId, pt);
  };

  const handleSvgPointerUp = () => {
    if (draggingId) setDraggingId(null);
  };

  const p1 = selectedActorId
    ? actors.find((a) => a.id === selectedActorId)
    : undefined;
  const p2 = secondaryActorId
    ? actors.find((a) => a.id === secondaryActorId)
    : undefined;

  return (
    <div
      data-vision-field-view="fallback-2d"
      className="relative flex w-full flex-col gap-2 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-3"
    >
      {fallbackReason && (
        <div
          role="status"
          className="rounded border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] px-2.5 py-1.5 text-[11px] text-[var(--color-warning)]"
        >
          Vista tática 2D ativa ({fallbackReason}). Os mesmos dados, bloqueios e
          edição de cenários permanecem disponíveis.
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[var(--color-text-muted)]">
        <span>← {leftGoalLabel}</span>
        <span>
          {isSimulation
            ? "HIPÓTESE SIMULADA · 105 × 68 m"
            : calibrationStatus === "valid"
              ? "MOMENTO ORIGINAL · PROJEÇÃO 2D/2,5D (105 × 68 m)"
              : "MOMENTO ORIGINAL · ESTIMATIVA SEM MEDIÇÕES EM METROS"}
        </span>
        <span>{rightGoalLabel} →</span>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${PITCH_L + PAD_X * 2} ${PITCH_W + PAD_Y * 2}`}
        role="img"
        aria-label="Campo tático bidimensional proporcional 105 por 68 metros"
        onPointerDown={handleSvgPointerDown}
        onPointerMove={handleSvgPointerMove}
        onPointerUp={handleSvgPointerUp}
        onPointerLeave={handleSvgPointerUp}
        className={`w-full h-auto touch-none select-none rounded-[var(--radius-md)] border border-white/10 bg-[#0D1A2B] ${
          interactionMode !== "select" ? "cursor-crosshair" : "cursor-default"
        }`}
      >
        <defs>
          <pattern
            id="vision2d-support-hatch"
            width="3"
            height="3"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(35)"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="3"
              stroke="rgba(47, 107, 255, 0.25)"
              strokeWidth="0.6"
            />
          </pattern>
        </defs>

        <g transform={`translate(${PAD_X}, ${PAD_Y})`}>
          {/* Gramado */}
          <rect
            x={0}
            y={0}
            width={PITCH_L}
            height={PITCH_W}
            fill="#10253A"
            stroke="#64748B"
            strokeWidth={0.45}
          />

          {/* Faixas alternadas sutis */}
          {[0, 2, 4, 6, 8].map((i) => (
            <rect
              key={i}
              x={i * 10.5}
              y={0}
              width={10.5}
              height={PITCH_W}
              fill="rgba(255,255,255,0.018)"
            />
          ))}

          {/* Região sustentada pelas referências de calibração */}
          {supportBoundsM && (
            <rect
              x={Math.max(0, supportBoundsM.min_x)}
              y={Math.max(0, supportBoundsM.min_y)}
              width={Math.max(
                1,
                Math.min(PITCH_L, supportBoundsM.max_x) -
                  Math.max(0, supportBoundsM.min_x)
              )}
              height={Math.max(
                1,
                Math.min(PITCH_W, supportBoundsM.max_y) -
                  Math.max(0, supportBoundsM.min_y)
              )}
              fill="url(#vision2d-support-hatch)"
              stroke="rgba(0, 209, 255, 0.35)"
              strokeWidth={0.35}
              strokeDasharray="1.5 1"
            />
          )}

          {/* Marcações FIFA 105×68 m */}
          <line x1={52.5} y1={0} x2={52.5} y2={68} stroke="#64748B" strokeWidth={0.4} />
          <circle cx={52.5} cy={34} r={9.15} fill="none" stroke="#64748B" strokeWidth={0.4} />
          <circle cx={52.5} cy={34} r={0.55} fill="#94A3B8" />
          {/* Grande área e pequena área esquerda */}
          <rect x={0} y={13.84} width={16.5} height={40.32} fill="none" stroke="#64748B" strokeWidth={0.4} />
          <rect x={0} y={24.84} width={5.5} height={18.32} fill="none" stroke="#64748B" strokeWidth={0.4} />
          <circle cx={11} cy={34} r={0.45} fill="#94A3B8" />
          <rect x={-1.8} y={30.34} width={1.8} height={7.32} fill="none" stroke="#94A3B8" strokeWidth={0.45} />
          {/* Grande área e pequena área direita */}
          <rect x={88.5} y={13.84} width={16.5} height={40.32} fill="none" stroke="#64748B" strokeWidth={0.4} />
          <rect x={99.5} y={24.84} width={5.5} height={18.32} fill="none" stroke="#64748B" strokeWidth={0.4} />
          <circle cx={94} cy={34} r={0.45} fill="#94A3B8" />
          <rect x={105} y={30.34} width={1.8} height={7.32} fill="none" stroke="#94A3B8" strokeWidth={0.45} />

          {/* Passes hipotéticos (Modo 03) */}
          {passes.map((pass) => (
            <line
              key={pass.pass_id}
              x1={pass.from_pitch_m.x}
              y1={pass.from_pitch_m.y}
              x2={pass.to_pitch_m.x}
              y2={pass.to_pitch_m.y}
              stroke={
                pass.style === "through_ball"
                  ? "#00D1FF"
                  : pass.style === "lofted"
                    ? "#F59E0B"
                    : "#E2E8F0"
              }
              strokeWidth={0.65}
              strokeDasharray={pass.style === "ground" ? "1.6 1" : "2.4 1.2"}
            />
          ))}

          {/* Trajetórias e origens (Modo 03 / Comparar) */}
          {actors.map((actor) => {
            const col = TEAM_COLORS[actor.team_id];
            return (
              <g key={`path-${actor.id}`}>
                {actor.path_waypoints_m && actor.path_waypoints_m.length >= 2 && (
                  <polyline
                    points={actor.path_waypoints_m
                      .map((pt) => `${pt.x},${pt.y}`)
                      .join(" ")}
                    fill="none"
                    stroke={col}
                    strokeWidth={0.6}
                    strokeDasharray="1.8 1.1"
                    opacity={0.85}
                  />
                )}
                {compareShowOrigins && actor.origin_pitch_m && (
                  <>
                    <line
                      x1={actor.origin_pitch_m.x}
                      y1={actor.origin_pitch_m.y}
                      x2={actor.position_pitch_m.x}
                      y2={actor.position_pitch_m.y}
                      stroke="#94A3B8"
                      strokeWidth={0.4}
                      strokeDasharray="1 1"
                    />
                    <circle
                      cx={actor.origin_pitch_m.x}
                      cy={actor.origin_pitch_m.y}
                      r={1.35}
                      fill="none"
                      stroke={col}
                      strokeWidth={0.45}
                      strokeDasharray="0.9 0.7"
                      opacity={0.7}
                    />
                  </>
                )}
              </g>
            );
          })}

          {/* Medição entre dois atletas (somente quando autorizada) */}
          {measuredDistanceM !== null && p1 && p2 && (
            <g>
              <line
                x1={p1.position_pitch_m.x}
                y1={p1.position_pitch_m.y}
                x2={p2.position_pitch_m.x}
                y2={p2.position_pitch_m.y}
                stroke="#00D1FF"
                strokeWidth={0.65}
                strokeDasharray="1.4 0.9"
              />
              <rect
                x={(p1.position_pitch_m.x + p2.position_pitch_m.x) / 2 - 5.5}
                y={(p1.position_pitch_m.y + p2.position_pitch_m.y) / 2 - 2.3}
                width={11}
                height={3.6}
                rx={0.9}
                fill="#0B0E14"
                stroke="#00D1FF"
                strokeWidth={0.35}
              />
              <text
                x={(p1.position_pitch_m.x + p2.position_pitch_m.x) / 2}
                y={(p1.position_pitch_m.y + p2.position_pitch_m.y) / 2 + 0.3}
                textAnchor="middle"
                fill="#00D1FF"
                fontSize={2.1}
                fontFamily="monospace"
                fontWeight={700}
              >
                {measuredDistanceM.toFixed(1)} m
              </text>
            </g>
          )}

          {/* Marcadores de atletas */}
          {actors.map((actor) => {
            const selected =
              actor.id === selectedActorId || actor.id === secondaryActorId;
            const col = TEAM_COLORS[actor.team_id];
            const isEstimated =
              actor.position_source === "estimated" ||
              actor.in_supported_area === false;

            return (
              <g
                key={actor.id}
                data-field-actor={actor.id}
                transform={`translate(${actor.position_pitch_m.x}, ${actor.position_pitch_m.y})`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSelectActor(actor.id);
                  if (interactionMode === "move_actor" && onDragActor) {
                    setDraggingId(actor.id);
                  }
                }}
                className="cursor-pointer"
              >
                {selected && (
                  <circle
                    r={2.5}
                    fill="none"
                    stroke="#00D1FF"
                    strokeWidth={0.55}
                  />
                )}
                {isEstimated && !isSimulation && (
                  <circle
                    r={2.15}
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth={0.4}
                    strokeDasharray="0.9 0.7"
                  />
                )}
                {isSimulation && (
                  <polygon
                    points="0,-2.35 2.35,0 0,2.35 -2.35,0"
                    fill="none"
                    stroke="#00D1FF"
                    strokeWidth={0.42}
                    strokeDasharray="0.85 0.55"
                  />
                )}
                <circle
                  r={1.65}
                  fill={col}
                  stroke="#0B0E14"
                  strokeWidth={0.45}
                />
                <text
                  y={3.6}
                  textAnchor="middle"
                  fill="#F8FAFC"
                  fontSize={2.1}
                  fontFamily="monospace"
                  fontWeight={700}
                  paintOrder="stroke"
                  stroke="#0B0E14"
                  strokeWidth={0.7}
                >
                  {actor.label}
                </text>
              </g>
            );
          })}

          {/* Bola hipotética (somente em simulação ativa) */}
          {activeBall && (
            <circle
              cx={activeBall.current_pitch_m.x}
              cy={activeBall.current_pitch_m.y}
              r={0.9 + Math.min(0.6, activeBall.elevation_m * 0.12)}
              fill="#FFFFFF"
              stroke="#0B0E14"
              strokeWidth={0.35}
            />
          )}
        </g>
      </svg>
    </div>
  );
}
