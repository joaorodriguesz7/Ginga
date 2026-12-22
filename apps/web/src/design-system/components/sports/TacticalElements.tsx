"use client";

import * as React from "react";
import { FlaskConical, ShieldCheck, AlertTriangle, HelpCircle, PencilLine } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { PositionSource, TeamId } from "@ginga/contracts";
import { cn } from "@/lib/cn";
import { GINGA_TRANSITIONS } from "../../motion";
import { Badge, NumberDisplay } from "../primitives/Feedback";
import { pitchMetersToPercent } from "./Pitch2D";

/* --- 1. PlayerAvatar --- */
export interface PlayerAvatarProps {
  name: string;
  number?: number | string;
  teamColor?: string;
  roleLabel?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const PLAYER_AVATAR_SIZES = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-12 w-12 text-base",
} as const;

export function PlayerAvatar({
  name,
  number,
  teamColor = "var(--color-team-home)",
  roleLabel,
  size = "md",
  className,
}: PlayerAvatarProps) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        role="img"
        aria-label={number !== undefined ? `${name} camisa ${number}` : name}
        className={cn(
          "relative inline-flex items-center justify-center rounded-full shrink-0 font-mono font-semibold tabular-nums border-2 bg-[var(--color-bg-surface-elevated)] text-[var(--color-text-primary)]",
          PLAYER_AVATAR_SIZES[size]
        )}
        style={{ borderColor: teamColor }}
      >
        {number !== undefined ? number : initials}
      </span>
      {roleLabel && (
        <span className="flex flex-col leading-tight">
          <span className="text-sm font-medium text-[var(--color-text-primary)]">
            {name}
          </span>
          <span className="text-[11px] font-mono text-[var(--color-text-secondary)]">
            {roleLabel}
          </span>
        </span>
      )}
    </div>
  );
}

/* --- 2. TeamIndicator --- */
export interface TeamIndicatorProps {
  name: string;
  shortName?: string;
  color: string;
  playerCount?: number;
  align?: "left" | "right";
  className?: string;
}

export function TeamIndicator({
  name,
  shortName,
  color,
  playerCount,
  align = "left",
  className,
}: TeamIndicatorProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-2.5 min-w-0",
        align === "right" && "flex-row-reverse text-right",
        className
      )}
    >
      <span
        aria-hidden="true"
        className="h-3.5 w-3.5 rounded-[4px] shrink-0 border border-white/25"
        style={{ backgroundColor: color }}
      />
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-xs sm:text-sm font-semibold text-[var(--color-text-primary)]">
            {name}
          </span>
          {shortName && (
            <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
              {shortName}
            </span>
          )}
        </div>
        {playerCount !== undefined && (
          <span className="block font-mono text-[11px] text-[var(--color-text-secondary)] tabular-nums">
            {playerCount} jogadores
          </span>
        )}
      </div>
    </div>
  );
}

/* --- 3. ScoreDisplay --- */
export interface ScoreDisplayProps {
  homeName: string;
  homeColor: string;
  homeScore: number;
  awayName: string;
  awayColor: string;
  awayScore: number;
  statusLabel?: string;
  className?: string;
}

export function ScoreDisplay({
  homeName,
  homeColor,
  homeScore,
  awayName,
  awayColor,
  awayScore,
  statusLabel,
  className,
}: ScoreDisplayProps) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius-lg)] bg-[var(--color-bg-canvas)] border border-[var(--color-border-default)] p-4",
        className
      )}
    >
      {statusLabel && (
        <div className="mb-3 flex justify-center">
          <Badge tone="primary" dot>
            {statusLabel}
          </Badge>
        </div>
      )}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3">
        <TeamIndicator name={homeName} color={homeColor} align="left" />
        <div className="flex items-center gap-1.5 sm:gap-2.5 px-2.5 sm:px-3 py-1.5 rounded-[var(--radius-md)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] shrink-0">
          <NumberDisplay value={homeScore} size="lg" />
          <span className="font-mono text-base sm:text-lg text-[var(--color-text-muted)]">:</span>
          <NumberDisplay value={awayScore} size="lg" />
        </div>
        <TeamIndicator name={awayName} color={awayColor} align="right" />
      </div>
    </div>
  );
}

/* --- 4. MatchTimer --- */
export interface MatchTimerProps {
  seconds: number;
  periodLabel?: string;
  running?: boolean;
  className?: string;
}

export function formatMatchClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function MatchTimer({
  seconds,
  periodLabel = "1º TEMPO",
  running = false,
  className,
}: MatchTimerProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-2.5 rounded-[var(--radius-md)] bg-[var(--color-bg-canvas)] border border-[var(--color-border-default)] px-3 py-1.5",
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "h-2 w-2 rounded-full",
          running
            ? "bg-[var(--color-success)] animate-pulse motion-reduce:animate-none"
            : "bg-[var(--color-text-muted)]"
        )}
      />
      <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--color-text-secondary)]">
        {periodLabel}
      </span>
      <span className="font-mono text-base font-semibold tabular-nums text-[var(--color-text-primary)]">
        {formatMatchClock(seconds)}
      </span>
    </div>
  );
}

/* --- 5. FormationBadge --- */
export interface FormationBadgeProps {
  formation: string;
  phase?: string;
  className?: string;
}

export function FormationBadge({
  formation,
  phase,
  className,
}: FormationBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--color-bg-surface-elevated)] border border-[var(--color-border-default)] px-2.5 py-1",
        className
      )}
    >
      <span className="font-mono text-xs font-semibold tabular-nums text-[var(--color-text-primary)]">
        {formation}
      </span>
      {phase && (
        <span className="text-[11px] text-[var(--color-text-secondary)] border-l border-[var(--color-border-subtle)] pl-2">
          {phase}
        </span>
      )}
    </span>
  );
}

/* --- 6. TacticalMarker (posicionado em metros sobre Pitch2D) --- */
export interface TacticalMarkerProps {
  xM: number;
  yM: number;
  label: string;
  teamId?: TeamId;
  color?: string;
  selected?: boolean;
  isSimulation?: boolean;
  isGhostOrigin?: boolean;
  onClick?: () => void;
  title?: string;
}

const TEAM_COLOR_DEFAULTS: Record<TeamId, string> = {
  team_a: "var(--color-team-home)",
  team_b: "var(--color-team-away)",
  referee: "var(--color-team-referee)",
  goalkeeper: "var(--color-team-goalkeeper)",
  unknown: "var(--color-team-unknown)",
};

export function TacticalMarker({
  xM,
  yM,
  label,
  teamId = "team_a",
  color,
  selected = false,
  isSimulation = false,
  isGhostOrigin = false,
  onClick,
  title,
}: TacticalMarkerProps) {
  const reducedMotion = useReducedMotion();
  const { leftPct, topPct } = pitchMetersToPercent(xM, yM);
  const bgColor = color ?? TEAM_COLOR_DEFAULTS[teamId];
  const darkText = teamId === "team_b";

  const sharedClassName = cn(
    "absolute -translate-x-1/2 -translate-y-1/2 flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full font-mono text-[10px] sm:text-[11px] font-bold tabular-nums shadow-md",
    onClick ? "pointer-events-auto cursor-pointer" : "pointer-events-none select-none",
    isGhostOrigin
      ? "opacity-40 border border-dashed border-white/60"
      : isSimulation
        ? "ring-2 ring-[var(--color-simulation)] ring-offset-2 ring-offset-[#0F231A]"
        : selected
          ? "ring-2 ring-white ring-offset-2 ring-offset-[#0F231A]"
          : "border border-white/35"
  );

  const sharedStyle = {
    backgroundColor: bgColor,
    color: darkText ? "#0B0E14" : "#F8FAFC",
  };
  const sharedTransition = reducedMotion
    ? { duration: 0 }
    : GINGA_TRANSITIONS.tacticalSpring;
  const accessibleLabel = title ?? `Marcador tático ${label}`;
  const tooltipText = title ?? `Marcador ${label} (${xM.toFixed(1)}m, ${yM.toFixed(1)}m)`;

  if (!onClick) {
    return (
      <motion.div
        role="img"
        aria-label={accessibleLabel}
        title={tooltipText}
        animate={{ left: `${leftPct}%`, top: `${topPct}%` }}
        transition={sharedTransition}
        className={sharedClassName}
        style={sharedStyle}
      >
        {label}
      </motion.div>
    );
  }

  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={accessibleLabel}
      title={tooltipText}
      animate={{ left: `${leftPct}%`, top: `${topPct}%` }}
      transition={sharedTransition}
      className={sharedClassName}
      style={sharedStyle}
    >
      {label}
    </motion.button>
  );
}

/* --- 7. ConfidenceIndicator --- */
export interface ConfidenceIndicatorProps {
  /** Valor normalizado entre 0 e 1 */
  confidence: number;
  label?: string;
  className?: string;
}

export function ConfidenceIndicator({
  confidence,
  label = "Confiança",
  className,
}: ConfidenceIndicatorProps) {
  const pct = Math.round(Math.max(0, Math.min(1, confidence)) * 100);
  const toneColor =
    pct >= 80
      ? "bg-[var(--color-success)] text-[var(--color-success)]"
      : pct >= 55
        ? "bg-[var(--color-warning)] text-[var(--color-warning)]"
        : "bg-[var(--color-error)] text-[var(--color-error)]";

  return (
    <div className={cn("inline-flex items-center gap-2", className)}>
      <span className="text-xs text-[var(--color-text-secondary)]">{label}</span>
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)]">
        <div
          className={cn("h-full rounded-full", toneColor.split(" ")[0])}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span
        className={cn(
          "font-mono text-xs font-medium tabular-nums",
          toneColor.split(" ")[1]
        )}
      >
        {pct}%
      </span>
    </div>
  );
}

/* --- 8. ObservationStatus (preserva procedência obrigatória da Fase 0/1) --- */
export interface ObservationStatusProps {
  source: PositionSource;
  className?: string;
}

const OBSERVATION_META: Record<
  PositionSource,
  {
    label: string;
    tone: "success" | "warning" | "primary" | "error";
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  observed: { label: "OBSERVADO", tone: "success", Icon: ShieldCheck },
  estimated: { label: "ESTIMADO", tone: "warning", Icon: AlertTriangle },
  manually_corrected: {
    label: "CORRIGIDO MANUALMENTE",
    tone: "primary",
    Icon: PencilLine,
  },
  unavailable: { label: "INDISPONÍVEL", tone: "error", Icon: HelpCircle },
};

export function ObservationStatus({ source, className }: ObservationStatusProps) {
  const meta = OBSERVATION_META[source];
  const Icon = meta.Icon;
  return (
    <Badge tone={meta.tone} className={className}>
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </Badge>
  );
}

/* --- 9. SimulationBadge (identificação obrigatória de hipótese simulada) --- */
export interface SimulationBadgeProps {
  label?: string;
  className?: string;
}

export function SimulationBadge({
  label = "SIMULAÇÃO · HIPÓTESE",
  className,
}: SimulationBadgeProps) {
  return (
    <Badge tone="accent" className={className}>
      <FlaskConical className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}
