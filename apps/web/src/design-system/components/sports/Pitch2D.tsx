"use client";

import * as React from "react";
import { cn } from "@/lib/cn";

export interface PitchVectorOverlay {
  id: string;
  from: { x: number; y: number };
  to: { x: number; y: number };
  color?: string;
  dashed?: boolean;
  label?: string;
}

export interface PitchZoneOverlay {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color?: string;
  label?: string;
}

export interface Pitch2DProps {
  /** Comprimento regulamentar em metros (padrão FIFA: 105m) */
  lengthM?: number;
  /** Largura regulamentar em metros (padrão FIFA: 68m) */
  widthM?: number;
  /** Exibe grade tática sutil de terços e corredores */
  showTacticalGrid?: boolean;
  /** Vetores de passe ou trajetória sobre o campo (em metros FIFA) */
  vectors?: PitchVectorOverlay[];
  /** Zonas/espaços destacados sobre o campo (em metros FIFA) */
  zones?: PitchZoneOverlay[];
  /** Rótulo acessível da prancheta */
  ariaLabel?: string;
  className?: string;
  /** Marcadores táticos posicionados sobre o campo */
  children?: React.ReactNode;
}

/**
 * Converte coordenadas em metros FIFA (0..105 x 0..68) em porcentagens CSS para overlays HTML/Motion.
 */
export function pitchMetersToPercent(
  x: number,
  y: number,
  lengthM = 105,
  widthM = 68
): { leftPct: number; topPct: number } {
  return {
    leftPct: Math.max(0, Math.min(100, (x / lengthM) * 100)),
    topPct: Math.max(0, Math.min(100, (y / widthM) * 100)),
  };
}

export function Pitch2D({
  lengthM = 105,
  widthM = 68,
  showTacticalGrid = false,
  vectors = [],
  zones = [],
  ariaLabel = "Campo tático 2D proporcional FIFA 105 por 68 metros",
  className,
  children,
}: Pitch2DProps) {
  const markerId = React.useId();
  const halfX = lengthM / 2;
  const halfY = widthM / 2;

  // Meia-lua da área (interseção do círculo de raio 9.15 centrado na marca do pênalti a 11m com x=16.5m)
  const arcDy = Math.sqrt(9.15 * 9.15 - 5.5 * 5.5); // ~7.3125m
  const leftArcTopY = halfY - arcDy;
  const leftArcBottomY = halfY + arcDy;

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-pitch-turf-dark)] shadow-[var(--shadow-md)] select-none",
        className
      )}
      style={{ aspectRatio: `${lengthM} / ${widthM}` }}
    >
      <svg
        data-ginga-pitch="2d"
        viewBox={`0 0 ${lengthM} ${widthM}`}
        className="block h-full w-full"
        role="img"
        aria-label={ariaLabel}
      >
        <defs>
          <marker
            id={`arrow-${markerId}`}
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="4.5"
            markerHeight="4.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="context-stroke" />
          </marker>
        </defs>

        {/* Faixas alternadas sutis de gramado */}
        {Array.from({ length: 12 }, (_, idx) => {
          const w = lengthM / 12;
          return (
            <rect
              key={idx}
              x={idx * w}
              y={0}
              width={w}
              height={widthM}
              fill={
                idx % 2 === 0
                  ? "var(--color-pitch-turf-dark)"
                  : "var(--color-pitch-turf-light)"
              }
            />
          );
        })}

        {/* Grade tática opcional (terços + corredores) */}
        {showTacticalGrid && (
          <g
            stroke="rgba(148, 163, 184, 0.16)"
            strokeWidth="0.22"
            strokeDasharray="1.2 1.2"
          >
            <line x1={lengthM / 3} y1={0} x2={lengthM / 3} y2={widthM} />
            <line x1={(lengthM * 2) / 3} y1={0} x2={(lengthM * 2) / 3} y2={widthM} />
            <line x1={0} y1={13.84} x2={lengthM} y2={13.84} />
            <line x1={0} y1={24.84} x2={lengthM} y2={24.84} />
            <line x1={0} y1={43.16} x2={lengthM} y2={43.16} />
            <line x1={0} y1={54.16} x2={lengthM} y2={54.16} />
          </g>
        )}

        {/* Zonas de destaque espacial */}
        {zones.map((z) => (
          <g key={z.id}>
            <rect
              x={z.x}
              y={z.y}
              width={z.width}
              height={z.height}
              rx={1.2}
              fill={z.color ?? "rgba(0, 209, 255, 0.14)"}
              stroke="rgba(0, 209, 255, 0.45)"
              strokeWidth="0.3"
              strokeDasharray="1.1 0.9"
            />
            {z.label && (
              <text
                x={z.x + z.width / 2}
                y={z.y + 3.2}
                textAnchor="middle"
                fill="rgba(226, 232, 240, 0.8)"
                fontSize="2.3"
                fontFamily="monospace"
              >
                {z.label}
              </text>
            )}
          </g>
        ))}

        {/* Marcações regulamentares FIFA */}
        <g fill="none" stroke="var(--color-pitch-line)" strokeWidth="0.32">
          {/* Perímetro externo */}
          <rect x={0.4} y={0.4} width={lengthM - 0.8} height={widthM - 0.8} />
          {/* Linha central e círculo central */}
          <line x1={halfX} y1={0.4} x2={halfX} y2={widthM - 0.4} />
          <circle cx={halfX} cy={halfY} r={9.15} />
          <circle cx={halfX} cy={halfY} r={0.45} fill="var(--color-pitch-line)" />

          {/* Grande e pequena áreas esquerdas */}
          <rect x={0.4} y={halfY - 20.16} width={16.1} height={40.32} />
          <rect x={0.4} y={halfY - 9.16} width={5.1} height={18.32} />
          <circle cx={11} cy={halfY} r={0.38} fill="var(--color-pitch-line)" />
          <path
            d={`M 16.5 ${leftArcTopY} A 9.15 9.15 0 0 1 16.5 ${leftArcBottomY}`}
          />

          {/* Grande e pequena áreas direitas */}
          <rect x={lengthM - 16.5} y={halfY - 20.16} width={16.1} height={40.32} />
          <rect x={lengthM - 5.5} y={halfY - 9.16} width={5.1} height={18.32} />
          <circle cx={lengthM - 11} cy={halfY} r={0.38} fill="var(--color-pitch-line)" />
          <path
            d={`M ${lengthM - 16.5} ${leftArcTopY} A 9.15 9.15 0 0 0 ${lengthM - 16.5} ${leftArcBottomY}`}
          />
        </g>

        {/* Vetores táticos (passes, infiltrações e trajetórias) */}
        {vectors.map((vec) => (
          <g key={vec.id}>
            <line
              x1={vec.from.x}
              y1={vec.from.y}
              x2={vec.to.x}
              y2={vec.to.y}
              stroke={vec.color ?? "#00D1FF"}
              strokeWidth="0.55"
              strokeDasharray={vec.dashed ? "1.6 1.2" : undefined}
              strokeLinecap="round"
              markerEnd={`url(#arrow-${markerId})`}
            />
            {vec.label && (
              <text
                x={(vec.from.x + vec.to.x) / 2}
                y={(vec.from.y + vec.to.y) / 2 - 1.4}
                textAnchor="middle"
                fill="#E2E8F0"
                fontSize="2.4"
                fontFamily="monospace"
              >
                {vec.label}
              </text>
            )}
          </g>
        ))}
      </svg>

      {/* Camada de marcadores táticos posicionados em metros */}
      <div className="pointer-events-none absolute inset-0">{children}</div>
    </div>
  );
}
