"use client";

import * as React from "react";
import type {
  AssistedDetection2D,
  BBoxPx,
  NormalizedPoint,
  TeamId,
  VideoAnnotation,
  VideoAnnotationKind,
} from "@ginga/contracts";
import {
  computeUsefulVideoRect,
  pointToNormalizedVideo,
  type UsefulVideoRect,
} from "@ginga/domain";

export type VisionEditorTool = "select" | VideoAnnotationKind | "add_manual_box";

export interface VideoAnnotationCanvasProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  videoWidth: number;
  videoHeight: number;
  activeTool: VisionEditorTool;
  activeColor: string;
  activeStrokeWidth: number;
  activeTeamId: TeamId;
  activeCameraShotId: string;
  activeMomentId: string | null;
  currentTimeMs: number;
  annotations: readonly VideoAnnotation[];
  selectedAnnotationId: string | null;
  showAnnotations: boolean;
  /** Detecções 2D assistidas (Bloco B) do momento/quadro atual */
  assistedDetections: readonly AssistedDetection2D[];
  selectedDetectionId: string | null;
  showAssistedLayer: boolean;
  onSelectAnnotation: (id: string | null) => void;
  onSelectDetection: (id: string | null) => void;
  onCreateAnnotation: (annotation: VideoAnnotation) => void;
  onMoveAnnotation: (id: string, deltaXNorm: number, deltaYNorm: number) => void;
  onAdjustDetectionBox?: (detectionId: string, nextBboxPx: BBoxPx) => void;
  onAddManualDetectionBox?: (bboxPx: BBoxPx) => void;
  onCancelTool: () => void;
}

const TEAM_COLORS: Record<TeamId, string> = {
  team_a: "#2F6BFF",
  team_b: "#F59E0B",
  goalkeeper: "#10B981",
  referee: "#E2E8F0",
  unknown: "#94A3B8",
};

const TEAM_SHORT_LABELS: Record<TeamId, string> = {
  team_a: "Time A",
  team_b: "Time B",
  goalkeeper: "Goleiro",
  referee: "Árbitro",
  unknown: "Desconhecida",
};

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Sobreposição vetorial SVG estritamente alinhada ao retângulo útil da imagem de vídeo
 * (excluindo barras pretas letterbox/pillarbox). Guarda geometria normalizada [0..1]
 * e suporta mouse, toque, redimensionamento, orientação e tela cheia.
 */
export function VideoAnnotationCanvas({
  containerRef,
  videoWidth,
  videoHeight,
  activeTool,
  activeColor,
  activeStrokeWidth,
  activeTeamId,
  activeCameraShotId,
  activeMomentId,
  currentTimeMs,
  annotations,
  selectedAnnotationId,
  showAnnotations,
  assistedDetections,
  selectedDetectionId,
  showAssistedLayer,
  onSelectAnnotation,
  onSelectDetection,
  onCreateAnnotation,
  onMoveAnnotation,
  onAdjustDetectionBox,
  onAddManualDetectionBox,
  onCancelTool,
}: VideoAnnotationCanvasProps) {
  const uid = React.useId().replace(/:/g, "");
  const [usefulRect, setUsefulRect] = React.useState<UsefulVideoRect>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
  });

  // Rascunho durante arraste (seta, linha de passe, círculo, zona, rastro, caixa manual)
  const [draftPoints, setDraftPoints] = React.useState<NormalizedPoint[]>([]);
  const [polygonVertices, setPolygonVertices] = React.useState<NormalizedPoint[]>(
    []
  );
  const [cursorNorm, setCursorNorm] = React.useState<NormalizedPoint | null>(
    null
  );

  // Arraste de movimentação de anotação existente
  const dragAnnRef = React.useRef<{
    id: string;
    lastX: number;
    lastY: number;
  } | null>(null);

  // Ajuste de caixa assistida (arraste de canto inferior direito)
  const resizeDetRef = React.useRef<{
    detectionId: string;
    origBox: BBoxPx;
  } | null>(null);

  // Mantém retângulo útil sincronizado com redimensionamento, orientação e tela cheia
  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const recompute = () => {
      const box = el.getBoundingClientRect();
      setUsefulRect(
        computeUsefulVideoRect(box.width, box.height, videoWidth, videoHeight)
      );
    };

    recompute();
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(recompute)
        : null;
    ro?.observe(el);
    window.addEventListener("resize", recompute);
    window.addEventListener("orientationchange", recompute);
    document.addEventListener("fullscreenchange", recompute);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", recompute);
      window.removeEventListener("orientationchange", recompute);
      document.removeEventListener("fullscreenchange", recompute);
    };
  }, [containerRef, videoWidth, videoHeight]);

  // Limpa rascunho se trocar ferramenta
  React.useEffect(() => {
    setDraftPoints([]);
    setPolygonVertices([]);
  }, [activeTool]);

  const finishPolygon = React.useCallback(() => {
    if (polygonVertices.length < 3 || videoWidth <= 0 || videoHeight <= 0) {
      setPolygonVertices([]);
      return;
    }
    onCreateAnnotation({
      id: makeId("ann"),
      kind: "compactness_polygon",
      moment_id: activeMomentId,
      camera_shot_id: activeCameraShotId,
      timestamp_ms: Math.round(currentTimeMs),
      interval_ms: null,
      source_width_px: videoWidth,
      source_height_px: videoHeight,
      points: polygonVertices,
      color: activeColor,
      stroke_width: activeStrokeWidth,
      opacity: 0.9,
      created_at_utc: new Date().toISOString(),
    });
    setPolygonVertices([]);
  }, [
    polygonVertices,
    videoWidth,
    videoHeight,
    onCreateAnnotation,
    activeMomentId,
    activeCameraShotId,
    currentTimeMs,
    activeColor,
    activeStrokeWidth,
  ]);

  // Atalhos Escape (cancela ferramenta/polígono) e Enter (fecha polígono) fora de inputs
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "Escape") {
        setDraftPoints([]);
        setPolygonVertices([]);
        onSelectAnnotation(null);
        onSelectDetection(null);
        onCancelTool();
      } else if (e.key === "Enter" && activeTool === "compactness_polygon") {
        e.preventDefault();
        finishPolygon();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTool, finishPolygon, onCancelTool, onSelectAnnotation, onSelectDetection]);

  const getLocalNorm = (
    e: React.PointerEvent<SVGSVGElement>,
    clamp: boolean
  ): NormalizedPoint | null => {
    const el = containerRef.current;
    if (!el) return null;
    const box = el.getBoundingClientRect();
    return pointToNormalizedVideo(
      e.clientX - box.left,
      e.clientY - box.top,
      usefulRect,
      clamp
    );
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (usefulRect.width <= 0 || usefulRect.height <= 0) return;

    const pt = getLocalNorm(e, false);
    if (!pt) return; // Ignora cliques sobre barras pretas

    if (activeTool === "select") {
      onSelectAnnotation(null);
      onSelectDetection(null);
      return;
    }

    if (activeTool === "player_marker" || activeTool === "text") {
      const defaultLabel =
        activeTool === "text" ? "Nota tática" : "Jogador";
      onCreateAnnotation({
        id: makeId("ann"),
        kind: activeTool,
        moment_id: activeMomentId,
        camera_shot_id: activeCameraShotId,
        timestamp_ms: Math.round(currentTimeMs),
        interval_ms: null,
        source_width_px: videoWidth,
        source_height_px: videoHeight,
        points: [pt],
        radius_norm: activeTool === "player_marker" ? 0.022 : undefined,
        color:
          activeTool === "player_marker"
            ? TEAM_COLORS[activeTeamId]
            : activeColor,
        stroke_width: activeStrokeWidth,
        opacity: 0.96,
        label: defaultLabel,
        team_id: activeTool === "player_marker" ? activeTeamId : undefined,
        created_at_utc: new Date().toISOString(),
      });
      return;
    }

    if (activeTool === "compactness_polygon") {
      setPolygonVertices((prev) => [...prev, pt]);
      return;
    }

    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDraftPoints([pt, pt]);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const pt = getLocalNorm(e, true);
    if (!pt) return;
    setCursorNorm(pt);

    if (resizeDetRef.current && onAdjustDetectionBox && videoWidth > 0 && videoHeight > 0) {
      const { detectionId, origBox } = resizeDetRef.current;
      const nx2 = Math.max(origBox.x1 + 14, Math.min(videoWidth, pt.x * videoWidth));
      const ny2 = Math.max(origBox.y1 + 20, Math.min(videoHeight, pt.y * videoHeight));
      onAdjustDetectionBox(detectionId, {
        x1: origBox.x1,
        y1: origBox.y1,
        x2: Number(nx2.toFixed(1)),
        y2: Number(ny2.toFixed(1)),
      });
      return;
    }

    if (dragAnnRef.current) {
      const dx = pt.x - dragAnnRef.current.lastX;
      const dy = pt.y - dragAnnRef.current.lastY;
      if (Math.abs(dx) > 0.001 || Math.abs(dy) > 0.001) {
        onMoveAnnotation(dragAnnRef.current.id, dx, dy);
        dragAnnRef.current.lastX = pt.x;
        dragAnnRef.current.lastY = pt.y;
      }
      return;
    }

    if (draftPoints.length === 0) return;

    if (activeTool === "manual_trail") {
      const last = draftPoints[draftPoints.length - 1]!;
      const dist = Math.hypot(pt.x - last.x, pt.y - last.y);
      if (dist >= 0.012 && draftPoints.length < 80) {
        setDraftPoints((prev) => [...prev, pt]);
      }
    } else {
      setDraftPoints((prev) => (prev.length >= 1 ? [prev[0]!, pt] : prev));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (resizeDetRef.current) {
      resizeDetRef.current = null;
      return;
    }
    if (dragAnnRef.current) {
      dragAnnRef.current = null;
      return;
    }
    if (draftPoints.length === 0) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);

    const start = draftPoints[0]!;
    const end = draftPoints[draftPoints.length - 1]!;
    const dist = Math.hypot(end.x - start.x, end.y - start.y);

    if (activeTool === "add_manual_box" && onAddManualDetectionBox) {
      const x1 = Math.min(start.x, end.x) * videoWidth;
      const y1 = Math.min(start.y, end.y) * videoHeight;
      const x2 = Math.max(start.x, end.x) * videoWidth;
      const y2 = Math.max(start.y, end.y) * videoHeight;
      if (x2 - x1 >= 12 && y2 - y1 >= 16) {
        onAddManualDetectionBox({
          x1: Number(x1.toFixed(1)),
          y1: Number(y1.toFixed(1)),
          x2: Number(x2.toFixed(1)),
          y2: Number(y2.toFixed(1)),
        });
      }
      setDraftPoints([]);
      return;
    }

    if (
      activeTool === "spotlight" ||
      activeTool === "circle" ||
      activeTool === "selective_dimming"
    ) {
      const radius = Math.max(0.032, Math.min(0.28, dist > 0.01 ? dist : 0.055));
      onCreateAnnotation({
        id: makeId("ann"),
        kind: activeTool,
        moment_id: activeMomentId,
        camera_shot_id: activeCameraShotId,
        timestamp_ms: Math.round(currentTimeMs),
        interval_ms: null,
        source_width_px: videoWidth,
        source_height_px: videoHeight,
        points: [start],
        radius_norm: Number(radius.toFixed(4)),
        color: activeColor,
        stroke_width: activeStrokeWidth,
        opacity: 0.92,
        created_at_utc: new Date().toISOString(),
      });
    } else if (
      (activeTool === "arrow" ||
        activeTool === "pass_line" ||
        activeTool === "free_zone") &&
      dist >= 0.015
    ) {
      onCreateAnnotation({
        id: makeId("ann"),
        kind: activeTool,
        moment_id: activeMomentId,
        camera_shot_id: activeCameraShotId,
        timestamp_ms: Math.round(currentTimeMs),
        interval_ms: null,
        source_width_px: videoWidth,
        source_height_px: videoHeight,
        points: [start, end],
        color: activeTool === "pass_line" ? "#00D1FF" : activeColor,
        stroke_width: activeStrokeWidth,
        opacity: 0.95,
        created_at_utc: new Date().toISOString(),
      });
    } else if (activeTool === "manual_trail" && draftPoints.length >= 2) {
      onCreateAnnotation({
        id: makeId("ann"),
        kind: "manual_trail",
        moment_id: activeMomentId,
        camera_shot_id: activeCameraShotId,
        timestamp_ms: Math.round(currentTimeMs),
        interval_ms: null,
        source_width_px: videoWidth,
        source_height_px: videoHeight,
        points: draftPoints,
        color: activeColor,
        stroke_width: activeStrokeWidth,
        opacity: 0.92,
        label: "Rastro manual",
        created_at_utc: new Date().toISOString(),
      });
    }

    setDraftPoints([]);
  };

  if (usefulRect.width <= 0 || usefulRect.height <= 0) {
    return null;
  }

  const vbW = 1000;
  const vbH = Math.max(
    100,
    Math.round(1000 * (videoHeight / Math.max(1, videoWidth)))
  );

  const dimmingItems = showAnnotations
    ? annotations.filter((a) => a.kind === "selective_dimming")
    : [];
  const visibleDetections = showAssistedLayer
    ? assistedDetections.filter((d) => d.review_status !== "rejected")
    : [];

  return (
    <div
      data-vision-overlay-rect="useful"
      style={{
        position: "absolute",
        left: `${usefulRect.left}px`,
        top: `${usefulRect.top}px`,
        width: `${usefulRect.width}px`,
        height: `${usefulRect.height}px`,
      }}
      className="pointer-events-none select-none overflow-hidden"
    >
      <svg
        data-vision-svg="annotations"
        viewBox={`0 0 ${vbW} ${vbH}`}
        preserveAspectRatio="none"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={() => {
          if (activeTool === "compactness_polygon") {
            finishPolygon();
          }
        }}
        className={`pointer-events-auto block h-full w-full touch-none ${
          activeTool === "select" ? "cursor-default" : "cursor-crosshair"
        }`}
        role="application"
        aria-label="Camada vetorial tática sobre a área útil do vídeo"
      >
        <defs>
          <marker
            id={`v-arrow-${uid}`}
            viewBox="0 0 10 10"
            refX="7.5"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="context-stroke" />
          </marker>
          <radialGradient id={`v-spot-${uid}`}>
            <stop offset="0%" stopColor="#00D1FF" stopOpacity="0.45" />
            <stop offset="65%" stopColor="#2F6BFF" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#2F6BFF" stopOpacity="0" />
          </radialGradient>
          <pattern
            id={`v-zone-hatch-${uid}`}
            width="14"
            height="14"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(35)"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="14"
              stroke="rgba(0, 209, 255, 0.4)"
              strokeWidth="3"
            />
          </pattern>

          {/* Máscara para escurecimento seletivo (mantém regiões destacadas claras) */}
          {dimmingItems.length > 0 && (
            <mask id={`v-dim-${uid}`}>
              <rect x="0" y="0" width={vbW} height={vbH} fill="white" />
              {dimmingItems.map((item) => {
                const c = item.points[0]!;
                const r = (item.radius_norm ?? 0.08) * vbW;
                return (
                  <circle
                    key={item.id}
                    cx={c.x * vbW}
                    cy={c.y * vbH}
                    r={r}
                    fill="black"
                  />
                );
              })}
            </mask>
          )}
        </defs>

        {/* Escurecimento seletivo */}
        {dimmingItems.length > 0 && (
          <rect
            x="0"
            y="0"
            width={vbW}
            height={vbH}
            fill="rgba(7, 10, 16, 0.64)"
            mask={`url(#v-dim-${uid})`}
            className="pointer-events-none"
          />
        )}

        {/* Camada opcional de detecções 2D assistidas (pixels; sem posição métrica!) */}
        {visibleDetections.map((det) => {
          const x = (det.bbox_px.x1 / videoWidth) * vbW;
          const y = (det.bbox_px.y1 / videoHeight) * vbH;
          const w = ((det.bbox_px.x2 - det.bbox_px.x1) / videoWidth) * vbW;
          const h = ((det.bbox_px.y2 - det.bbox_px.y1) / videoHeight) * vbH;
          const col = TEAM_COLORS[det.team_id];
          const selected = selectedDetectionId === det.detection_id;
          const confPct =
            det.detection_confidence !== null
              ? `${Math.round(det.detection_confidence * 100)}%`
              : "manual";
          const tag = `${det.track_id ? `${det.track_id} · ` : ""}${TEAM_SHORT_LABELS[det.team_id]} (${confPct})`;

          return (
            <g
              key={det.detection_id}
              data-assisted-box={det.detection_id}
              onPointerDown={(ev) => {
                if (activeTool !== "select") return;
                ev.stopPropagation();
                onSelectAnnotation(null);
                onSelectDetection(det.detection_id);
              }}
              className="cursor-pointer"
            >
              <rect
                x={x}
                y={y}
                width={Math.max(6, w)}
                height={Math.max(8, h)}
                fill={selected ? "rgba(0, 209, 255, 0.14)" : "transparent"}
                stroke={selected ? "#00D1FF" : col}
                strokeWidth={selected ? 2.8 : 1.8}
                strokeDasharray={
                  det.review_status === "pending" ? "5 3" : undefined
                }
              />
              {/* Ponto do pé (em pixels, sem inferência de campo) */}
              <circle
                cx={(det.foot_point_px.x / videoWidth) * vbW}
                cy={(det.foot_point_px.y / videoHeight) * vbH}
                r={3.5}
                fill={col}
                stroke="#0B0E14"
                strokeWidth={1.2}
              />
              {/* Rótulo da detecção */}
              <rect
                x={x}
                y={Math.max(2, y - 16)}
                width={Math.min(200, Math.max(72, tag.length * 5.4))}
                height={14}
                rx={2.5}
                fill="rgba(11, 14, 20, 0.88)"
                stroke={col}
                strokeWidth={0.9}
              />
              <text
                x={x + 4}
                y={Math.max(12, y - 5.5)}
                fill="#F8FAFC"
                fontSize={9.5}
                fontFamily="monospace"
                fontWeight={600}
              >
                {tag}
              </text>

              {/* Alça de redimensionamento da caixa quando selecionada */}
              {selected && onAdjustDetectionBox && (
                <rect
                  x={x + w - 5.5}
                  y={y + h - 5.5}
                  width={11}
                  height={11}
                  rx={2}
                  fill="#00D1FF"
                  stroke="#0B0E14"
                  strokeWidth={1.5}
                  className="cursor-nwse-resize"
                  onPointerDown={(ev) => {
                    ev.stopPropagation();
                    resizeDetRef.current = {
                      detectionId: det.detection_id,
                      origBox: det.bbox_px,
                    };
                  }}
                />
              )}
            </g>
          );
        })}

        {/* Camada de anotações manuais */}
        {showAnnotations &&
          annotations.map((ann) => {
            const selected = selectedAnnotationId === ann.id;
            const sw = ann.stroke_width * 1.3;
            const startDrag = (ev: React.PointerEvent<SVGGElement>) => {
              if (activeTool !== "select") return;
              ev.stopPropagation();
              onSelectDetection(null);
              onSelectAnnotation(ann.id);
              const el = containerRef.current;
              if (!el) return;
              const box = el.getBoundingClientRect();
              const p = pointToNormalizedVideo(
                ev.clientX - box.left,
                ev.clientY - box.top,
                usefulRect,
                true
              );
              if (p) {
                dragAnnRef.current = { id: ann.id, lastX: p.x, lastY: p.y };
              }
            };

            const p0 = ann.points[0]!;
            const p1 = ann.points[1];

            return (
              <g
                key={ann.id}
                data-annotation-id={ann.id}
                data-annotation-kind={ann.kind}
                opacity={ann.opacity}
                onPointerDown={startDrag}
                className={activeTool === "select" ? "cursor-move" : ""}
              >
                {ann.kind === "player_marker" && (
                  <>
                    <circle
                      cx={p0.x * vbW}
                      cy={p0.y * vbH}
                      r={(ann.radius_norm ?? 0.018) * vbW}
                      fill={ann.color}
                      fillOpacity={0.85}
                      stroke={selected ? "#00D1FF" : "#F8FAFC"}
                      strokeWidth={selected ? 3 : 2}
                    />
                    {ann.label && (
                      <text
                        x={p0.x * vbW}
                        y={p0.y * vbH + (ann.radius_norm ?? 0.018) * vbW + 14}
                        textAnchor="middle"
                        fill="#F8FAFC"
                        fontSize={12}
                        fontWeight={700}
                        paintOrder="stroke"
                        stroke="#0B0E14"
                        strokeWidth={3}
                      >
                        {ann.label}
                      </text>
                    )}
                  </>
                )}

                {ann.kind === "spotlight" && (
                  <>
                    <circle
                      cx={p0.x * vbW}
                      cy={p0.y * vbH}
                      r={(ann.radius_norm ?? 0.05) * vbW}
                      fill={`url(#v-spot-${uid})`}
                      stroke={selected ? "#00D1FF" : ann.color}
                      strokeWidth={selected ? 3 : 1.8}
                    />
                  </>
                )}

                {(ann.kind === "circle" || ann.kind === "selective_dimming") && (
                  <circle
                    cx={p0.x * vbW}
                    cy={p0.y * vbH}
                    r={(ann.radius_norm ?? 0.05) * vbW}
                    fill="none"
                    stroke={selected ? "#00D1FF" : ann.color}
                    strokeWidth={sw}
                    strokeDasharray={
                      ann.kind === "selective_dimming" ? "7 4" : undefined
                    }
                  />
                )}

                {(ann.kind === "arrow" || ann.kind === "pass_line") && p1 && (
                  <line
                    x1={p0.x * vbW}
                    y1={p0.y * vbH}
                    x2={p1.x * vbW}
                    y2={p1.y * vbH}
                    stroke={selected ? "#FFFFFF" : ann.color}
                    strokeWidth={sw}
                    strokeLinecap="round"
                    strokeDasharray={
                      ann.kind === "pass_line" ? "10 6" : undefined
                    }
                    markerEnd={`url(#v-arrow-${uid})`}
                  />
                )}

                {ann.kind === "free_zone" && p1 && (
                  <>
                    <rect
                      x={Math.min(p0.x, p1.x) * vbW}
                      y={Math.min(p0.y, p1.y) * vbH}
                      width={Math.abs(p1.x - p0.x) * vbW}
                      height={Math.abs(p1.y - p0.y) * vbH}
                      rx={6}
                      fill={`url(#v-zone-hatch-${uid})`}
                      stroke={selected ? "#FFFFFF" : ann.color}
                      strokeWidth={sw}
                      strokeDasharray="8 5"
                    />
                    {ann.label && (
                      <text
                        x={((p0.x + p1.x) / 2) * vbW}
                        y={Math.min(p0.y, p1.y) * vbH - 6}
                        textAnchor="middle"
                        fill="#E2E8F0"
                        fontSize={12}
                        fontFamily="monospace"
                        fontWeight={700}
                        paintOrder="stroke"
                        stroke="#0B0E14"
                        strokeWidth={3}
                      >
                        {ann.label}
                      </text>
                    )}
                  </>
                )}

                {ann.kind === "compactness_polygon" && ann.points.length >= 3 && (
                  <polygon
                    points={ann.points
                      .map((p) => `${p.x * vbW},${p.y * vbH}`)
                      .join(" ")}
                    fill={ann.color}
                    fillOpacity={0.22}
                    stroke={selected ? "#FFFFFF" : ann.color}
                    strokeWidth={sw}
                    strokeLinejoin="round"
                  />
                )}

                {ann.kind === "manual_trail" && ann.points.length >= 2 && (
                  <polyline
                    points={ann.points
                      .map((p) => `${p.x * vbW},${p.y * vbH}`)
                      .join(" ")}
                    fill="none"
                    stroke={selected ? "#FFFFFF" : ann.color}
                    strokeWidth={sw}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray="6 5"
                    markerEnd={`url(#v-arrow-${uid})`}
                  />
                )}

                {ann.kind === "text" && (
                  <g transform={`translate(${p0.x * vbW}, ${p0.y * vbH})`}>
                    <rect
                      x={-6}
                      y={-16}
                      width={Math.max(82, (ann.label?.length ?? 8) * 7.5 + 16)}
                      height={22}
                      rx={5}
                      fill="rgba(11, 14, 20, 0.88)"
                      stroke={selected ? "#00D1FF" : ann.color}
                      strokeWidth={selected ? 2.5 : 1.5}
                    />
                    <text
                      x={3}
                      y={-1}
                      fill="#F8FAFC"
                      fontSize={12}
                      fontWeight={600}
                    >
                      {ann.label || "Nota"}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

        {/* Prévia ao vivo durante arraste */}
        {draftPoints.length >= 2 && (
          <g opacity={0.85} className="pointer-events-none">
            {(activeTool === "arrow" || activeTool === "pass_line") && (
              <line
                x1={draftPoints[0]!.x * vbW}
                y1={draftPoints[0]!.y * vbH}
                x2={draftPoints[1]!.x * vbW}
                y2={draftPoints[1]!.y * vbH}
                stroke={activeTool === "pass_line" ? "#00D1FF" : activeColor}
                strokeWidth={activeStrokeWidth * 1.1}
                strokeDasharray={activeTool === "pass_line" ? "10 6" : undefined}
              />
            )}
            {(activeTool === "circle" ||
              activeTool === "spotlight" ||
              activeTool === "selective_dimming") && (
              <circle
                cx={draftPoints[0]!.x * vbW}
                cy={draftPoints[0]!.y * vbH}
                r={
                  Math.max(
                    0.032,
                    Math.hypot(
                      draftPoints[1]!.x - draftPoints[0]!.x,
                      draftPoints[1]!.y - draftPoints[0]!.y
                    )
                  ) * vbW
                }
                fill="none"
                stroke={activeColor}
                strokeWidth={2.5}
                strokeDasharray="6 4"
              />
            )}
            {(activeTool === "free_zone" || activeTool === "add_manual_box") && (
              <rect
                x={Math.min(draftPoints[0]!.x, draftPoints[1]!.x) * vbW}
                y={Math.min(draftPoints[0]!.y, draftPoints[1]!.y) * vbH}
                width={Math.abs(draftPoints[1]!.x - draftPoints[0]!.x) * vbW}
                height={Math.abs(draftPoints[1]!.y - draftPoints[0]!.y) * vbH}
                fill="rgba(0, 209, 255, 0.14)"
                stroke="#00D1FF"
                strokeWidth={2}
                strokeDasharray="7 4"
              />
            )}
            {activeTool === "manual_trail" && (
              <polyline
                points={draftPoints
                  .map((p) => `${p.x * vbW},${p.y * vbH}`)
                  .join(" ")}
                fill="none"
                stroke={activeColor}
                strokeWidth={activeStrokeWidth * 1.1}
                strokeDasharray="6 5"
              />
            )}
          </g>
        )}

        {/* Prévia de vértices do polígono de compactação em construção */}
        {polygonVertices.length > 0 && (
          <g className="pointer-events-none">
            <polyline
              points={[
                ...polygonVertices,
                ...(cursorNorm ? [cursorNorm] : []),
              ]
                .map((p) => `${p.x * vbW},${p.y * vbH}`)
                .join(" ")}
              fill="none"
              stroke={activeColor}
              strokeWidth={2.5}
              strokeDasharray="7 4"
            />
            {polygonVertices.map((v, i) => (
              <circle
                key={i}
                cx={v.x * vbW}
                cy={v.y * vbH}
                r={5.5}
                fill="#00D1FF"
                stroke="#0B0E14"
                strokeWidth={1.6}
              />
            ))}
          </g>
        )}
      </svg>

      {/* Ação rápida acessível para fechar polígono no toque/mouse */}
      {activeTool === "compactness_polygon" && polygonVertices.length >= 3 && (
        <div className="pointer-events-auto absolute top-2 right-2 z-20 flex items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-primary)] bg-[#10110F]/92 px-2.5 py-1.5 text-xs text-[#F4F1E8] shadow-lg">
          <span>{polygonVertices.length} vértices</span>
          <button
            type="button"
            onClick={finishPolygon}
            className="min-h-[32px] rounded bg-[var(--color-primary)] px-2.5 font-semibold text-white cursor-pointer"
          >
            Fechar polígono
          </button>
        </div>
      )}
    </div>
  );
}
