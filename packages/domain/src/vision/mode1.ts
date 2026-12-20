import type {
  AssistedDetection2D,
  BBoxPx,
  ClipFingerprint,
  Detection2DCorrectionAudit,
  EntityRole,
  NormalizedPoint,
  TeamId,
  VideoAnnotation,
} from "@ginga/contracts";

export const VISION_MAX_CLIP_BYTES = 512 * 1024 * 1024; // 512 MiB limite seguro em M1 8 GiB
export const VISION_MAX_CLIP_DURATION_S = 180; // 3 min máximo no editor; recomendado 30–60 s
export const VISION_RECOMMENDED_MIN_S = 30;
export const VISION_RECOMMENDED_MAX_S = 60;

export interface UsefulVideoRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Calcula exatamente o retângulo útil da imagem de vídeo dentro de um container
 * `object-contain`, excluindo barras pretas (letterbox/pillarbox).
 */
export function computeUsefulVideoRect(
  containerWidth: number,
  containerHeight: number,
  videoWidth: number,
  videoHeight: number
): UsefulVideoRect {
  if (
    containerWidth <= 0 ||
    containerHeight <= 0 ||
    videoWidth <= 0 ||
    videoHeight <= 0
  ) {
    return { left: 0, top: 0, width: 0, height: 0 };
  }

  const containerAspect = containerWidth / containerHeight;
  const videoAspect = videoWidth / videoHeight;

  if (videoAspect > containerAspect) {
    // Letterbox (barras pretas em cima e embaixo)
    const width = containerWidth;
    const height = containerWidth / videoAspect;
    const top = (containerHeight - height) / 2;
    return { left: 0, top, width, height };
  }

  // Pillarbox (barras pretas nas laterais) ou encaixe exato
  const height = containerHeight;
  const width = containerHeight * videoAspect;
  const left = (containerWidth - width) / 2;
  return { left, top: 0, width, height };
}

/**
 * Converte coordenadas locais do container para coordenadas normalizadas [0..1]
 * da imagem útil. Retorna `null` se o clique cair fora da área útil (nas barras pretas),
 * a menos que `clamp=true`.
 */
export function pointToNormalizedVideo(
  localX: number,
  localY: number,
  rect: UsefulVideoRect,
  clamp = false
): NormalizedPoint | null {
  if (
    rect.width <= 0 ||
    rect.height <= 0 ||
    !Number.isFinite(localX) ||
    !Number.isFinite(localY)
  ) {
    return null;
  }
  const rx = (localX - rect.left) / rect.width;
  const ry = (localY - rect.top) / rect.height;
  if (!clamp && (rx < 0 || rx > 1 || ry < 0 || ry > 1)) {
    return null;
  }
  return {
    x: Number(Math.max(0, Math.min(1, rx)).toFixed(5)),
    y: Number(Math.max(0, Math.min(1, ry)).toFixed(5)),
  };
}

export interface VideoValidationResult {
  valid: boolean;
  error: string | null;
  advisories: string[];
}

/**
 * Valida metadados de vídeo local antes de abrir no editor, priorizando MP4 1080p
 * de 30–60 s mas aceitando clipes curtos (inclusive os clipes reais da Fase 0).
 */
export function validateLocalVideoMetadata(input: {
  sizeBytes: number;
  durationS: number;
  width: number;
  height: number;
  mimeType: string;
}): VideoValidationResult {
  const advisories: string[] = [];

  if (input.sizeBytes <= 0) {
    return {
      valid: false,
      error: "O arquivo selecionado está vazio ou não pôde ser lido.",
      advisories,
    };
  }
  if (input.sizeBytes > VISION_MAX_CLIP_BYTES) {
    return {
      valid: false,
      error:
        "Arquivo acima do limite seguro de 512 MiB para processamento local em 8 GiB de RAM. Recorte um trecho entre 30 e 60 segundos.",
      advisories,
    };
  }
  if (!Number.isFinite(input.width) || !Number.isFinite(input.height) || input.width < 160 || input.height < 90) {
    return {
      valid: false,
      error: "Não foi possível decodificar as dimensões do vídeo. Use um arquivo MP4 (H.264) válido.",
      advisories,
    };
  }
  if (!Number.isFinite(input.durationS) || input.durationS <= 0.1) {
    return {
      valid: false,
      error: "A duração do vídeo é inválida ou o arquivo está corrompido.",
      advisories,
    };
  }
  if (input.durationS > VISION_MAX_CLIP_DURATION_S) {
    return {
      valid: false,
      error:
        "Clipe acima de 3 minutos. O GINGA Vision prioriza trechos curtos de 30 a 60 segundos para preservar fluidez e memória.",
      advisories,
    };
  }

  if (input.mimeType && !input.mimeType.includes("mp4")) {
    advisories.push("Formato diferente de MP4: priorize MP4 H.264 1080p para melhor precisão de quadro.");
  }
  if (input.durationS < VISION_RECOMMENDED_MIN_S) {
    advisories.push(
      `Clipe curto (${input.durationS.toFixed(1)} s) aceito normalmente (faixa recomendada: 30–60 s).`
    );
  } else if (input.durationS > VISION_RECOMMENDED_MAX_S) {
    advisories.push(
      `Clipe com ${input.durationS.toFixed(1)} s (acima dos 60 s recomendados). Para assistência local, selecione trechos curtos.`
    );
  }
  if (input.height < 720) {
    advisories.push(
      `Resolução ${input.width}×${input.height} abaixo de 1080p; a precisão visual de jogadores distantes pode cair.`
    );
  }

  return { valid: true, error: null, advisories };
}

/**
 * Decide se uma anotação manual deve ser exibida no instante atual:
 * - Por padrão (sem `interval_ms`), pertence apenas ao momento/instante selecionado (tolerância de quadro).
 * - Com `interval_ms` explícito, respeita `[start_ms, end_ms]` E o `camera_shot_id` ativo.
 */
export function isAnnotationVisibleAtTime(params: {
  annotation: VideoAnnotation;
  currentTimeMs: number;
  activeMomentId: string | null;
  activeCameraShotId: string;
  frameToleranceMs?: number;
}): boolean {
  const {
    annotation,
    currentTimeMs,
    activeMomentId,
    activeCameraShotId,
    frameToleranceMs = 60,
  } = params;

  if (annotation.camera_shot_id !== activeCameraShotId) {
    return false;
  }

  if (annotation.interval_ms) {
    return (
      currentTimeMs >= annotation.interval_ms.start_ms &&
      currentTimeMs <= annotation.interval_ms.end_ms
    );
  }

  if (activeMomentId && annotation.moment_id) {
    return annotation.moment_id === activeMomentId;
  }

  return Math.abs(currentTimeMs - annotation.timestamp_ms) <= frameToleranceMs;
}

/**
 * Compara impressões digitais locais de conteúdo antes de associar momentos salvos
 * ao arquivo reaberto pelo usuário (impede misturar dados de clipes diferentes).
 */
export function fingerprintsMatch(
  expected: ClipFingerprint,
  actual: ClipFingerprint
): boolean {
  return (
    expected.sha256_prefix_hex === actual.sha256_prefix_hex &&
    expected.size_bytes === actual.size_bytes &&
    expected.width === actual.width &&
    expected.height === actual.height &&
    Math.abs(expected.duration_ms - actual.duration_ms) <= 150
  );
}

/**
 * Sanitiza o nome exibido do arquivo removendo qualquer caminho de diretórios pessoais.
 */
export function sanitizeClipDisplayName(rawName: string): string {
  const base = rawName.split(/[\\/]/).pop()?.trim() || "clipe-local.mp4";
  return base.slice(0, 180);
}

/* --- Revisão e correção 2D (Bloco B) preservando resultado bruto e auditoria --- */

export interface ReviewDetection2DResult {
  reviewed: AssistedDetection2D[];
  history: Detection2DCorrectionAudit[];
}

export function applyDetection2DReview(params: {
  reviewed: readonly AssistedDetection2D[];
  history: readonly Detection2DCorrectionAudit[];
  detectionId: string;
  action: "confirm" | "reclassify" | "adjust_box" | "reject";
  newTeamId?: TeamId;
  newRole?: EntityRole;
  newBboxPx?: BBoxPx;
  reason: string;
  correctionId: string;
  timestampUtc?: string;
}): ReviewDetection2DResult {
  const {
    reviewed,
    history,
    detectionId,
    action,
    newTeamId,
    newRole,
    newBboxPx,
    reason,
    correctionId,
    timestampUtc = new Date().toISOString(),
  } = params;

  const target = reviewed.find((d) => d.detection_id === detectionId);
  if (!target) {
    throw new Error(`Detecção 2D '${detectionId}' não encontrada.`);
  }

  const nextBbox = newBboxPx ?? target.bbox_px;
  if (nextBbox.x2 <= nextBbox.x1 || nextBbox.y2 <= nextBbox.y1) {
    throw new Error("Caixa delimitadora inválida (x2 > x1 e y2 > y1 obrigatórios).");
  }

  const nextFoot = {
    x: Number(((nextBbox.x1 + nextBbox.x2) / 2).toFixed(2)),
    y: Number(nextBbox.y2.toFixed(2)),
  };

  const nextStatus: AssistedDetection2D["review_status"] =
    action === "confirm"
      ? "confirmed"
      : action === "reclassify"
        ? "reclassified"
        : action === "adjust_box"
          ? "adjusted"
          : "rejected";

  const nextTeam = newTeamId ?? target.team_id;
  const nextRole = newRole ?? target.role;

  const updated: AssistedDetection2D = {
    ...target,
    team_id: nextTeam,
    role: nextRole,
    team_source: newTeamId ? "manual_override" : target.team_source,
    team_confidence: newTeamId ? 1.0 : target.team_confidence,
    bbox_px: { ...nextBbox },
    foot_point_px: nextFoot,
    // Invariante do Modo 01 sem calibração: nunca preenche position_pitch_m!
    position_pitch_m: null,
    position_source: "unavailable",
    review_status: nextStatus,
  };

  const audit: Detection2DCorrectionAudit = {
    correction_id: correctionId,
    created_at_utc: timestampUtc,
    detection_id: detectionId,
    action,
    origin: "manual_user",
    before: {
      team_id: target.team_id,
      role: target.role,
      bbox_px: { ...target.bbox_px },
      review_status: target.review_status,
    },
    after: {
      team_id: updated.team_id,
      role: updated.role,
      bbox_px: { ...updated.bbox_px },
      review_status: updated.review_status,
    },
    reason,
  };

  return {
    reviewed: reviewed.map((d) => (d.detection_id === detectionId ? updated : d)),
    history: [...history, audit],
  };
}

export function addManualPlayerDetection2D(params: {
  reviewed: readonly AssistedDetection2D[];
  history: readonly Detection2DCorrectionAudit[];
  detectionId: string;
  bboxPx: BBoxPx;
  teamId?: TeamId;
  role?: EntityRole;
  reason?: string;
  correctionId: string;
  timestampUtc?: string;
}): ReviewDetection2DResult {
  const {
    reviewed,
    history,
    detectionId,
    bboxPx,
    teamId = "unknown",
    role = "player",
    reason = "Jogador visível incluído manualmente pelo analista",
    correctionId,
    timestampUtc = new Date().toISOString(),
  } = params;

  if (bboxPx.x2 <= bboxPx.x1 || bboxPx.y2 <= bboxPx.y1) {
    throw new Error("Caixa manual inválida (x2 > x1 e y2 > y1 obrigatórios).");
  }

  const added: AssistedDetection2D = {
    detection_id: detectionId,
    track_id: null,
    role,
    team_id: teamId,
    team_confidence: teamId === "unknown" ? 0 : 1,
    team_source: teamId === "unknown" ? "unknown" : "manual_override",
    detection_confidence: null,
    bbox_px: { ...bboxPx },
    foot_point_px: {
      x: Number(((bboxPx.x1 + bboxPx.x2) / 2).toFixed(2)),
      y: Number(bboxPx.y2.toFixed(2)),
    },
    position_pitch_m: null,
    position_source: "unavailable",
    availability_reason: "uncalibrated_mode1_pixel_only",
    review_status: "manual_added",
    origin: "manual_user",
  };

  const audit: Detection2DCorrectionAudit = {
    correction_id: correctionId,
    created_at_utc: timestampUtc,
    detection_id: detectionId,
    action: "add_manual",
    origin: "manual_user",
    before: null,
    after: {
      team_id: added.team_id,
      role: added.role,
      bbox_px: { ...added.bbox_px },
      review_status: added.review_status,
    },
    reason,
  };

  return {
    reviewed: [...reviewed, added],
    history: [...history, audit],
  };
}

/* --- Pilha pura de Desfazer / Refazer limitada --- */

export interface UndoStack<T> {
  past: T[];
  present: T;
  future: T[];
}

export function createUndoStack<T>(initial: T): UndoStack<T> {
  return { past: [], present: initial, future: [] };
}

export function pushUndoState<T>(
  stack: UndoStack<T>,
  next: T,
  maxDepth = 50
): UndoStack<T> {
  const past = [...stack.past, stack.present];
  if (past.length > maxDepth) {
    past.splice(0, past.length - maxDepth);
  }
  return { past, present: next, future: [] };
}

export function undoStackStep<T>(stack: UndoStack<T>): UndoStack<T> {
  if (stack.past.length === 0) return stack;
  const previous = stack.past[stack.past.length - 1]!;
  return {
    past: stack.past.slice(0, -1),
    present: previous,
    future: [stack.present, ...stack.future],
  };
}

export function redoStackStep<T>(stack: UndoStack<T>): UndoStack<T> {
  if (stack.future.length === 0) return stack;
  const next = stack.future[0]!;
  return {
    past: [...stack.past, stack.present],
    present: next,
    future: stack.future.slice(1),
  };
}
