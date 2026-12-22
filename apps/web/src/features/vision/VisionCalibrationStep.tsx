"use client";

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  ShieldCheck,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type {
  PitchCorrespondenceRole,
  PitchReferenceCorrespondence,
} from "@ginga/contracts";
import {
  CALIBRATION_POLICY_CRITERIA,
  computeUsefulVideoRect,
  generateReprojectedPitchLines,
  PITCH_REFERENCE_LANDMARKS,
  pointToNormalizedVideo,
  type PitchLandmarkDef,
  type SolveHomographyResult,
} from "@ginga/domain";
import { Badge, Button } from "@/design-system";

export interface VisionCalibrationStepProps {
  /** Quadro congelado em memória (Object URL efêmera) ou fallback sem imagem */
  frozenFrameUrl: string | null;
  videoWidth: number;
  videoHeight: number;
  correspondences: readonly PitchReferenceCorrespondence[];
  solved: SolveHomographyResult;
  leftGoalLabel: string;
  rightGoalLabel: string;
  scaleConfirmedByUser: boolean;
  visualOverlayConfirmed: boolean;
  onChangeGoalLabels: (left: string, right: string) => void;
  onChangeCorrespondences: (next: PitchReferenceCorrespondence[]) => void;
  onToggleScaleConfirmed: (confirmed: boolean) => void;
  onToggleVisualOverlayConfirmed: (confirmed: boolean) => void;
  onProceedToPlayers: () => void;
  onBackToVideo: () => void;
}

/**
 * Etapa 1 do Modo 02 (Campo 3D): Calibração manual 100% no navegador sem Python.
 * - Trabalha estritamente no retângulo útil do vídeo (`computeUsefulVideoRect` + `pointToNormalizedVideo`).
 * - Separa pares de ajuste (`fit`) e referências de controle independentes (`control`).
 * - Reprojeta ao vivo as linhas do gramado (105 × 68 m) sobre o quadro congelado.
 * - No celular, alterna em abas limpas entre `1. Quadro congelado` e `2. Miniatura do campo`.
 */
export function VisionCalibrationStep({
  frozenFrameUrl,
  videoWidth,
  videoHeight,
  correspondences,
  solved,
  leftGoalLabel,
  rightGoalLabel,
  scaleConfirmedByUser,
  visualOverlayConfirmed,
  onChangeGoalLabels,
  onChangeCorrespondences,
  onToggleScaleConfirmed,
  onToggleVisualOverlayConfirmed,
  onProceedToPlayers,
  onBackToVideo,
}: VisionCalibrationStepProps) {
  const [selectedLandmarkId, setSelectedLandmarkId] = React.useState<string>(
    PITCH_REFERENCE_LANDMARKS[13]!.id // Quina superior grande área esq.
  );
  const [nextRole, setNextRole] =
    React.useState<PitchCorrespondenceRole>("fit");
  const [zoom, setZoom] = React.useState<1 | 1.5 | 2>(1);
  const [selectedCorrId, setSelectedCorrId] = React.useState<string | null>(
    null
  );
  const [mobilePane, setMobilePane] = React.useState<"frame" | "pitch">("frame");

  const frameBoxRef = React.useRef<HTMLDivElement | null>(null);
  const [usefulRect, setUsefulRect] = React.useState({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
  });

  React.useEffect(() => {
    const el = frameBoxRef.current;
    if (!el) return;
    const recompute = () => {
      const box = el.getBoundingClientRect();
      setUsefulRect(
        computeUsefulVideoRect(box.width, box.height, videoWidth, videoHeight)
      );
    };
    recompute();
    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(recompute) : null;
    ro?.observe(el);
    window.addEventListener("resize", recompute);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", recompute);
    };
  }, [videoWidth, videoHeight, zoom, mobilePane]);

  const activeLandmark: PitchLandmarkDef =
    PITCH_REFERENCE_LANDMARKS.find((l) => l.id === selectedLandmarkId) ??
    PITCH_REFERENCE_LANDMARKS[0]!;

  const reprojectedLines = React.useMemo(() => {
    if (!solved.homographyPitchToImg) return [];
    return generateReprojectedPitchLines({
      homographyPitchToImg: solved.homographyPitchToImg,
      videoWidth,
      videoHeight,
    });
  }, [solved.homographyPitchToImg, videoWidth, videoHeight]);

  const usedLandmarkIds = React.useMemo(
    () => new Set(correspondences.map((c) => c.landmark_id)),
    [correspondences]
  );

  const handleClickFrame = (e: React.PointerEvent<SVGSVGElement>) => {
    const el = frameBoxRef.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    const rect = computeUsefulVideoRect(
      box.width,
      box.height,
      videoWidth,
      videoHeight
    );
    const norm = pointToNormalizedVideo(
      e.clientX - box.left,
      e.clientY - box.top,
      rect,
      false
    );
    if (!norm) return; // Ignora cliques fora da imagem útil (barras pretas)

    const imgPx = {
      x: Number((norm.x * videoWidth).toFixed(1)),
      y: Number((norm.y * videoHeight).toFixed(1)),
    };

    const existing = correspondences.find(
      (c) => c.landmark_id === activeLandmark.id
    );
    const nextItem: PitchReferenceCorrespondence = {
      correspondence_id:
        existing?.correspondence_id ??
        `corr_${Date.now().toString(36)}_${correspondences.length + 1}`,
      landmark_id: activeLandmark.id,
      label: activeLandmark.label,
      role: nextRole,
      image_norm: norm,
      image_px: imgPx,
      pitch_m: { x: activeLandmark.x_m, y: activeLandmark.y_m },
      confirmed_by_user: true,
    };

    const nextList = existing
      ? correspondences.map((c) =>
          c.landmark_id === activeLandmark.id ? nextItem : c
        )
      : [...correspondences, nextItem];

    onChangeCorrespondences(nextList);
    setSelectedCorrId(nextItem.correspondence_id);

    // Avança sugestão para próxima referência ainda não marcada
    const nextFitCount = nextList.filter((c) => c.role === "fit").length;
    if (nextFitCount >= 4 && nextRole === "fit") {
      // Sugere automaticamente adicionar controles independentes após 4 pares de ajuste
      setNextRole("control");
    }
    const nextFree = PITCH_REFERENCE_LANDMARKS.find(
      (l) => !nextList.some((c) => c.landmark_id === l.id)
    );
    if (nextFree) {
      setSelectedLandmarkId(nextFree.id);
    }
  };

  const handleNudgeSelected = (dxPx: number, dyPx: number) => {
    if (!selectedCorrId) return;
    const next = correspondences.map((c) => {
      if (c.correspondence_id !== selectedCorrId) return c;
      const nx = Math.max(0, Math.min(videoWidth, c.image_px.x + dxPx));
      const ny = Math.max(0, Math.min(videoHeight, c.image_px.y + dyPx));
      return {
        ...c,
        image_px: { x: Number(nx.toFixed(1)), y: Number(ny.toFixed(1)) },
        image_norm: {
          x: Number((nx / Math.max(1, videoWidth)).toFixed(5)),
          y: Number((ny / Math.max(1, videoHeight)).toFixed(5)),
        },
      };
    });
    onChangeCorrespondences(next);
  };

  const handleUndoPoint = () => {
    if (correspondences.length === 0) return;
    onChangeCorrespondences(correspondences.slice(0, -1));
  };

  const handleRemovePoint = (id: string) => {
    onChangeCorrespondences(
      correspondences.filter((c) => c.correspondence_id !== id)
    );
    if (selectedCorrId === id) setSelectedCorrId(null);
  };

  const vbW = 1000;
  const vbH = Math.max(
    100,
    Math.round(1000 * (videoHeight / Math.max(1, videoWidth)))
  );

  const selectedCorr = correspondences.find(
    (c) => c.correspondence_id === selectedCorrId
  );

  return (
    <div className="flex flex-col gap-3">
      {/* Barra de controle: tipo de ponto, zoom, desfazer e alternador mobile */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Papel da próxima referência"
            className="inline-flex rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] p-0.5"
          >
            <button
              type="button"
              aria-pressed={nextRole === "fit"}
              onClick={() => setNextRole("fit")}
              className={`min-h-[34px] rounded px-2.5 text-xs font-semibold cursor-pointer ${
                nextRole === "fit"
                  ? "bg-[var(--color-primary)] text-white"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              Ajuste ({solved.quality.fit_pair_count}/4+)
            </button>
            <button
              type="button"
              aria-pressed={nextRole === "control"}
              onClick={() => setNextRole("control")}
              className={`min-h-[34px] rounded px-2.5 text-xs font-semibold cursor-pointer ${
                nextRole === "control"
                  ? "bg-[#10B981] text-[#051B11]"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              Controle indep. ({solved.quality.control_pair_count}/2+)
            </button>
          </div>

          <span className="text-xs text-[var(--color-text-secondary)]">
            Ativo:{" "}
            <strong className="text-[var(--color-text-primary)]">{activeLandmark.label}</strong> (
            {activeLandmark.x_m} m, {activeLandmark.y_m} m)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-label="Diminuir zoom do quadro"
            disabled={zoom === 1}
            onClick={() => setZoom(zoom === 2 ? 1.5 : 1)}
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] text-[var(--color-text-secondary)] disabled:opacity-40 cursor-pointer"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="font-mono text-[11px] text-[var(--color-text-muted)] w-8 text-center">
            {zoom}×
          </span>
          <button
            type="button"
            aria-label="Aumentar zoom do quadro"
            disabled={zoom === 2}
            onClick={() => setZoom(zoom === 1 ? 1.5 : 2)}
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] text-[var(--color-text-secondary)] disabled:opacity-40 cursor-pointer"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Desfazer última referência"
            disabled={correspondences.length === 0}
            onClick={handleUndoPoint}
            className="inline-flex min-h-[36px] items-center gap-1 rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-2.5 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="h-3.5 w-3.5" />
            <span>Desfazer</span>
          </button>
        </div>
      </div>

      {/* Alternador de etapas no celular (< lg) */}
      <div className="grid grid-cols-2 gap-1 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-1 lg:hidden">
        <button
          type="button"
          aria-pressed={mobilePane === "frame"}
          onClick={() => setMobilePane("frame")}
          className={`min-h-[40px] rounded text-xs font-semibold cursor-pointer ${
            mobilePane === "frame"
              ? "bg-[var(--color-primary)] text-white"
              : "text-[var(--color-text-secondary)]"
          }`}
        >
          1. Marcar no quadro
        </button>
        <button
          type="button"
          aria-pressed={mobilePane === "pitch"}
          onClick={() => setMobilePane("pitch")}
          className={`min-h-[40px] rounded text-xs font-semibold cursor-pointer ${
            mobilePane === "pitch"
              ? "bg-[var(--color-primary)] text-white"
              : "text-[var(--color-text-secondary)]"
          }`}
        >
          2. Escolher na miniatura
        </button>
      </div>

      {/* Área principal: Quadro congelado com reprojeção + Miniatura FIFA 105×68 m */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Quadro congelado */}
        <div
          className={`lg:col-span-7 flex flex-col gap-2 ${
            mobilePane === "frame" ? "flex" : "hidden lg:flex"
          }`}
        >
          <div className="overflow-auto rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-black">
            <div
              ref={frameBoxRef}
              style={{
                width: `${zoom * 100}%`,
              }}
              className="relative aspect-video bg-black"
            >
              {frozenFrameUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={frozenFrameUrl}
                  alt="Quadro congelado para calibração de referências"
                  className="h-full w-full object-contain pointer-events-none select-none"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-xs text-[var(--color-text-muted)]">
                  Quadro congelado ({videoWidth}×{videoHeight}) pronto para
                  marcação de referências.
                </div>
              )}

              {/* Overlay estritamente alinhado ao retângulo útil */}
              {usefulRect.width > 0 && usefulRect.height > 0 && (
                <div
                  style={{
                    position: "absolute",
                    left: `${usefulRect.left}px`,
                    top: `${usefulRect.top}px`,
                    width: `${usefulRect.width}px`,
                    height: `${usefulRect.height}px`,
                  }}
                >
                  <svg
                    data-vision-calibration-svg="frame"
                    viewBox={`0 0 ${vbW} ${vbH}`}
                    preserveAspectRatio="none"
                    onPointerDown={handleClickFrame}
                    className="h-full w-full cursor-crosshair touch-none"
                    role="application"
                    aria-label="Marcar referências do gramado sobre o quadro congelado"
                  >
                    {/* Linhas do campo reprojetadas ao vivo para conferência visual */}
                    {reprojectedLines.map((poly, idx) => (
                      <polyline
                        key={`reproj-${idx}`}
                        points={poly
                          .map((p) => `${p.x * vbW},${p.y * vbH}`)
                          .join(" ")}
                        fill="none"
                        stroke={
                          solved.status === "valid" ? "#10B981" : "#00D1FF"
                        }
                        strokeWidth={1.8}
                        strokeOpacity={0.78}
                        className="pointer-events-none"
                      />
                    ))}

                    {/* Pontos de ajuste e controle marcados */}
                    {correspondences.map((c, idx) => {
                      const cx = c.image_norm.x * vbW;
                      const cy = c.image_norm.y * vbH;
                      const isSel = c.correspondence_id === selectedCorrId;
                      const col = c.role === "fit" ? "#2F6BFF" : "#10B981";
                      return (
                        <g
                          key={c.correspondence_id}
                          onPointerDown={(ev) => {
                            ev.stopPropagation();
                            setSelectedCorrId(c.correspondence_id);
                          }}
                          className="cursor-pointer"
                        >
                          <circle
                            cx={cx}
                            cy={cy}
                            r={isSel ? 10 : 7}
                            fill={col}
                            fillOpacity={0.9}
                            stroke={isSel ? "#00D1FF" : "#FFFFFF"}
                            strokeWidth={isSel ? 2.5 : 1.5}
                          />
                          <text
                            x={cx + 10}
                            y={cy + 4}
                            fill="#F8FAFC"
                            fontSize={11}
                            fontFamily="monospace"
                            fontWeight={700}
                            paintOrder="stroke"
                            stroke="#0B0E14"
                            strokeWidth={3}
                          >
                            {c.role === "fit" ? `A${idx + 1}` : `C${idx + 1}`}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              )}
            </div>
          </div>

          {/* Ajuste fino (±1 px) do ponto selecionado */}
          {selectedCorr && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-primary-text)]/60 bg-[var(--color-bg-surface)] px-3 py-2 text-xs">
              <div className="flex items-center gap-2">
                <Crosshair className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                <span className="font-semibold text-[var(--color-text-primary)]">
                  {selectedCorr.label}
                </span>
                <span className="font-mono text-[10px] text-[var(--color-text-muted)]">
                  ({selectedCorr.image_px.x}px, {selectedCorr.image_px.y}px)
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Ajustar 1 pixel para esquerda"
                  onClick={() => handleNudgeSelected(-1, 0)}
                  className="min-h-[32px] min-w-[32px] rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] text-xs text-[var(--color-text-primary)] cursor-pointer"
                >
                  ←
                </button>
                <button
                  type="button"
                  aria-label="Ajustar 1 pixel para cima"
                  onClick={() => handleNudgeSelected(0, -1)}
                  className="min-h-[32px] min-w-[32px] rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] text-xs text-[var(--color-text-primary)] cursor-pointer"
                >
                  ↑
                </button>
                <button
                  type="button"
                  aria-label="Ajustar 1 pixel para baixo"
                  onClick={() => handleNudgeSelected(0, 1)}
                  className="min-h-[32px] min-w-[32px] rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] text-xs text-[var(--color-text-primary)] cursor-pointer"
                >
                  ↓
                </button>
                <button
                  type="button"
                  aria-label="Ajustar 1 pixel para direita"
                  onClick={() => handleNudgeSelected(1, 0)}
                  className="min-h-[32px] min-w-[32px] rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] text-xs text-[var(--color-text-primary)] cursor-pointer"
                >
                  →
                </button>
                <button
                  type="button"
                  aria-label="Remover referência selecionada"
                  onClick={() => handleRemovePoint(selectedCorr.correspondence_id)}
                  className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded border border-[var(--color-error-border)] bg-[var(--color-error-soft)] text-[var(--color-error)] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Miniatura selecionável do campo + diagnóstico e confirmações */}
        <div
          className={`lg:col-span-5 flex flex-col gap-2.5 ${
            mobilePane === "pitch" ? "flex" : "hidden lg:flex"
          }`}
        >
          <div className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--color-primary-text)]">
                Modelo de referência 105 × 68 m
              </span>
              <Badge
                tone={
                  solved.status === "valid"
                    ? "success"
                    : solved.status === "degraded"
                      ? "warning"
                      : "error"
                }
              >
                {solved.status === "valid"
                  ? "Válida (metros)"
                  : solved.status === "degraded"
                    ? "Estimada (sem metros)"
                    : "Indisponível"}
              </Badge>
            </div>

            {/* Indicação de em que lado fica cada gol */}
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              <label className="flex flex-col gap-0.5">
                <span className="text-[10px] text-[var(--color-text-muted)]">
                  Gol esquerdo (x = 0 m)
                </span>
                <input
                  type="text"
                  aria-label="Identificação do gol esquerdo"
                  value={leftGoalLabel}
                  onChange={(e) =>
                    onChangeGoalLabels(e.target.value, rightGoalLabel)
                  }
                  className="min-h-[34px] rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-2 text-xs text-[var(--color-text-primary)]"
                />
              </label>
              <label className="flex flex-col gap-0.5">
                <span className="text-[10px] text-[var(--color-text-muted)]">
                  Gol direito (x = 105 m)
                </span>
                <input
                  type="text"
                  aria-label="Identificação do gol direito"
                  value={rightGoalLabel}
                  onChange={(e) =>
                    onChangeGoalLabels(leftGoalLabel, e.target.value)
                  }
                  className="min-h-[34px] rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-2 text-xs text-[var(--color-text-primary)]"
                />
              </label>
            </div>

            {/* Miniatura SVG com 27 referências clicáveis */}
            <svg
              viewBox="-6 -5 117 78"
              role="group"
              aria-label="Miniatura do campo com referências selecionáveis"
              className="w-full h-auto rounded border border-white/10 bg-[#0D1A2B]"
            >
              <rect
                x={0}
                y={0}
                width={105}
                height={68}
                fill="#10253A"
                stroke="#64748B"
                strokeWidth={0.6}
              />
              <line x1={52.5} y1={0} x2={52.5} y2={68} stroke="#64748B" strokeWidth={0.5} />
              <circle cx={52.5} cy={34} r={9.15} fill="none" stroke="#64748B" strokeWidth={0.5} />
              <rect x={0} y={13.84} width={16.5} height={40.32} fill="none" stroke="#64748B" strokeWidth={0.5} />
              <rect x={0} y={24.84} width={5.5} height={18.32} fill="none" stroke="#64748B" strokeWidth={0.5} />
              <rect x={88.5} y={13.84} width={16.5} height={40.32} fill="none" stroke="#64748B" strokeWidth={0.5} />
              <rect x={99.5} y={24.84} width={5.5} height={18.32} fill="none" stroke="#64748B" strokeWidth={0.5} />

              {PITCH_REFERENCE_LANDMARKS.map((lm) => {
                const isSelected = lm.id === selectedLandmarkId;
                const isUsed = usedLandmarkIds.has(lm.id);
                const corr = correspondences.find((c) => c.landmark_id === lm.id);
                const fill = isSelected
                  ? "#00D1FF"
                  : corr?.role === "control"
                    ? "#10B981"
                    : isUsed
                      ? "#2F6BFF"
                      : "#475569";
                return (
                  <g
                    key={lm.id}
                    onClick={() => {
                      setSelectedLandmarkId(lm.id);
                      setMobilePane("frame");
                    }}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={lm.x_m}
                      cy={lm.y_m}
                      r={isSelected ? 2.4 : 1.7}
                      fill={fill}
                      stroke="#0B0E14"
                      strokeWidth={0.45}
                    >
                      <title>
                        {lm.label} ({lm.x_m}m, {lm.y_m}m)
                      </title>
                    </circle>
                  </g>
                );
              })}
            </svg>

            {/* Seletor acessível por teclado da referência */}
            <select
              aria-label="Selecionar referência do gramado"
              value={selectedLandmarkId}
              onChange={(e) => setSelectedLandmarkId(e.target.value)}
              className="min-h-[36px] w-full rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-2 text-xs text-[var(--color-text-primary)]"
            >
              {PITCH_REFERENCE_LANDMARKS.map((lm) => (
                <option key={lm.id} value={lm.id}>
                  {lm.label} ({lm.x_m} m, {lm.y_m} m)
                </option>
              ))}
            </select>
          </div>

          {/* Diagnóstico separado: Ajuste vs Controle Independente */}
          <div className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-3 space-y-2 text-xs">
            <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
              <div className="rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] p-2">
                <p className="text-[10px] text-[var(--color-text-muted)]">
                  Resíduo de ajuste (fit)
                </p>
                <p className="mt-0.5 font-semibold text-[var(--color-text-primary)]">
                  {solved.quality.fit_median_error_m !== null
                    ? `${solved.quality.fit_median_error_m.toFixed(2)} m med.`
                    : "—"}
                </p>
                <p className="text-[10px] text-[var(--color-text-muted)]">
                  {solved.quality.fit_pair_count} par(es) · não comprova metros
                </p>
              </div>
              <div className="rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] p-2">
                <p className="text-[10px] text-[var(--color-text-muted)]">
                  Controle independente
                </p>
                <p className="mt-0.5 font-semibold text-[var(--color-text-primary)]">
                  {solved.quality.control_max_error_m !== null
                    ? `${solved.quality.control_max_error_m.toFixed(2)} m máx.`
                    : "Pendente"}
                </p>
                <p className="text-[10px] text-[var(--color-text-muted)]">
                  Meta: ≥{CALIBRATION_POLICY_CRITERIA.minIndependentControlPairs}{" "}
                  pts ≤ {CALIBRATION_POLICY_CRITERIA.maxControlIndividualErrorM} m
                </p>
              </div>
            </div>

            {solved.failureReason && (
              <div
                role="alert"
                className="flex items-start gap-1.5 rounded border border-[var(--color-error-border)] bg-[var(--color-error-soft)] p-2 text-[11px] text-[var(--color-error)]"
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>{solved.failureReason}</span>
              </div>
            )}

            {!solved.failureReason && solved.quality.metric_eligibility_reason && (
              <div
                role="status"
                className="rounded border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] p-2 text-[11px] text-[var(--color-warning)]"
              >
                {solved.quality.metric_eligibility_reason}
              </div>
            )}

            {/* Confirmações explícitas */}
            <div className="space-y-1.5 pt-1">
              <label className="flex items-start gap-2 text-[11px] text-[var(--color-text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={visualOverlayConfirmed}
                  disabled={solved.homographyImgToPitch === null}
                  onChange={(e) =>
                    onToggleVisualOverlayConfirmed(e.target.checked)
                  }
                  className="mt-0.5 accent-[#2F6BFF]"
                />
                <span>
                  Confirmo visualmente que as linhas reprojetadas acompanham o
                  gramado no vídeo.
                </span>
              </label>

              <label className="flex items-start gap-2 text-[11px] text-[var(--color-text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={scaleConfirmedByUser}
                  disabled={solved.homographyImgToPitch === null}
                  onChange={(e) => onToggleScaleConfirmed(e.target.checked)}
                  className="mt-0.5 accent-[#10B981]"
                />
                <span>
                  Confirmo que o gramado adota o modelo de referência 105 × 68 m
                  (necessário para liberar medidas em metros).
                </span>
              </label>
            </div>

            {/* Lista curta de pontos marcados */}
            {correspondences.length > 0 && (
              <ul className="max-h-[110px] overflow-y-auto space-y-1 border-t border-[var(--color-border-subtle)] pt-2">
                {correspondences.map((c) => {
                  const resItem =
                    c.role === "fit"
                      ? solved.quality.fit_residuals_m.find(
                          (r) => r.correspondence_id === c.correspondence_id
                        )
                      : solved.quality.control_residuals_m.find(
                          (r) => r.correspondence_id === c.correspondence_id
                        );
                  return (
                    <li
                      key={c.correspondence_id}
                      className="flex items-center justify-between gap-1 text-[11px]"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedCorrId(c.correspondence_id)}
                        className="truncate text-left text-[var(--color-text-primary)] hover:text-[var(--color-primary-text)] cursor-pointer"
                      >
                        <span
                          className={`mr-1 font-mono text-[10px] ${
                            c.role === "fit" ? "text-[var(--color-primary-text)]" : "text-[var(--color-success)]"
                          }`}
                        >
                          [{c.role === "fit" ? "FIT" : "CTRL"}]
                        </span>
                        {c.label}
                        {resItem ? ` (${resItem.error_m.toFixed(2)} m)` : ""}
                      </button>
                      <button
                        type="button"
                        aria-label={`Remover ${c.label}`}
                        onClick={() => handleRemovePoint(c.correspondence_id)}
                        className="text-[var(--color-text-muted)] hover:text-[var(--color-error)] cursor-pointer p-1"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {/* Ações da etapa */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                variant="primary"
                size="md"
                className="flex-1"
                disabled={
                  solved.status === "unavailable" || !visualOverlayConfirmed
                }
                leftIcon={
                  solved.status === "valid" ? (
                    <ShieldCheck className="h-4 w-4" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )
                }
                onClick={onProceedToPlayers}
              >
                {solved.status === "valid"
                  ? "Avançar · Revisar jogadores"
                  : "Avançar · Prévia estimada"}
              </Button>
              <Button variant="ghost" size="sm" onClick={onBackToVideo}>
                Voltar ao Vídeo
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
