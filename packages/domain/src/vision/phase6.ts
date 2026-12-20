import type {
  AnalyzedMoment,
  AssistedDetection2D,
  EntityRole,
  FrameTimingPrecision,
  ManualCorrectionAudit,
  MissingObservation,
  MomentCalibration,
  MomentSpatialPlayer,
  MomentSpatialRevision,
  MomentSpatialScope,
  PitchSpec,
  PlayerObservation,
  Point2D,
  PositionSource,
  SimulatedPass,
  TeamId,
  VisionSimulationAction,
  VisionSimulationRecord,
} from "@ginga/contracts";
import {
  assertCalibrationMatchesScope,
  invalidateCalibrationOnCameraChange,
  isMetricMeasurementAllowed,
  isWithinPitchBounds,
} from "./calibration";
import {
  DEFAULT_REFERENCE_PITCH,
  isPointInsideSupportArea,
  projectPointHomography,
} from "./homography";
import {
  addSimulatedPass,
  createSimulationFromMoment,
  moveSimulatedActor,
} from "./simulation";

export interface SpatialScopeCheckTarget {
  clip_id: string;
  clip_fingerprint_hex: string;
  camera_shot_id: string;
  moment_id: string;
  frame_index: number | null;
  presented_time_ms: number;
  timing_precision: FrameTimingPrecision;
  frame_identity_hash?: string | null;
  reopenedWithoutConfirmation?: boolean;
}

export interface SpatialScopeValidationResult {
  compatible: boolean;
  requiresReconfirmation: boolean;
  reason: string | null;
}

/**
 * Valida escopo complementar da Fase 6 sem nunca converter `frame_index: null` em `0`
 * nem assumir correspondência silenciosa em vídeo com tempo aproximado ao reabrir.
 */
export function assertSpatialScopeMatches(
  scope: MomentSpatialScope,
  target: SpatialScopeCheckTarget,
  timeToleranceMs = 45
): SpatialScopeValidationResult {
  if (scope.clip_fingerprint_hex !== target.clip_fingerprint_hex) {
    return {
      compatible: false,
      requiresReconfirmation: false,
      reason:
        "O arquivo de vídeo atual tem impressão digital diferente da calibração salva.",
    };
  }
  if (scope.clip_id !== target.clip_id) {
    return {
      compatible: false,
      requiresReconfirmation: false,
      reason: `Calibração pertence ao clipe '${scope.clip_id}', incompatível com '${target.clip_id}'.`,
    };
  }
  if (scope.camera_shot_id !== target.camera_shot_id) {
    return {
      compatible: false,
      requiresReconfirmation: false,
      reason: `Corte ou troca de câmera detectado ('${scope.camera_shot_id}' → '${target.camera_shot_id}'). Calibração anterior desativada.`,
    };
  }
  if (scope.moment_id !== target.moment_id) {
    return {
      compatible: false,
      requiresReconfirmation: false,
      reason: `Calibração pertence ao momento '${scope.moment_id}', não ao momento '${target.moment_id}'.`,
    };
  }

  // Diferencia estritamente quadro zero (0) de índice ausente (null)!
  if (scope.frame_index !== null && target.frame_index !== null) {
    if (scope.frame_index !== target.frame_index) {
      return {
        compatible: false,
        requiresReconfirmation: false,
        reason: `Quadro divergente (calibrado no quadro #${scope.frame_index}, atual #${target.frame_index}). Homografia não é propagada entre quadros.`,
      };
    }
  } else if (
    (scope.frame_index === null) !== (target.frame_index === null)
  ) {
    // Um lado tem índice confirmado e o outro não -> exige reconfirmação explícita
    return {
      compatible: false,
      requiresReconfirmation: true,
      reason:
        "Precisão de quadro divergente (índice confirmado vs. tempo aproximado). Reconfirme visualmente o instante antes de reutilizar a geometria.",
    };
  } else {
    // Ambos sem frame_index confirmado: checa tempo real apresentado + identidade visual do quadro
    const dt = Math.abs(scope.presented_time_ms - target.presented_time_ms);
    if (dt > timeToleranceMs) {
      return {
        compatible: false,
        requiresReconfirmation: false,
        reason: `Instante divergente (${Math.round(scope.presented_time_ms)} ms vs ${Math.round(target.presented_time_ms)} ms). Homografia não é propagada entre quadros.`,
      };
    }
    if (
      scope.frame_identity_hash &&
      target.frame_identity_hash &&
      scope.frame_identity_hash !== target.frame_identity_hash
    ) {
      return {
        compatible: false,
        requiresReconfirmation: true,
        reason:
          "O quadro exibido não coincide visualmente com o quadro congelado na calibração. Reconfirme antes de reutilizar.",
      };
    }
    if (target.reopenedWithoutConfirmation) {
      return {
        compatible: false,
        requiresReconfirmation: true,
        reason:
          "Este momento foi calibrado sem índice exato de quadro (tempo aproximado). Reconfirme visualmente a sobreposição no vídeo antes de reutilizar a geometria.",
      };
    }
  }

  return { compatible: true, requiresReconfirmation: false, reason: null };
}

/**
 * Converte uma revisão espacial da Fase 6 para o contrato `MomentCalibration` (v1.1.0),
 * permitindo reutilizar `assertCalibrationMatchesScope`, `invalidateCalibrationOnCameraChange`
 * e `isMetricMeasurementAllowed` sem alterar os contratos legados.
 */
export function toLegacyMomentCalibration(
  revision: MomentSpatialRevision
): MomentCalibration {
  const scaleValidated =
    revision.status === "valid" &&
    revision.quality.scale_confirmed_by_user &&
    revision.quality.control_well_distributed;
  const geometryValidated =
    revision.status === "valid" &&
    revision.quality.visual_overlay_confirmed &&
    revision.homography_img_to_pitch !== null;

  return {
    scope: {
      clip_id: revision.scope.clip_id,
      camera_shot_id: revision.scope.camera_shot_id,
      moment_id: revision.scope.moment_id,
      // Apenas ponte para o schema legado (que exige int >= 0); o escopo real em `revision.scope.frame_index` permanece fiel (`null` quando ausente).
      frame_index: revision.scope.frame_index ?? 0,
      timestamp_ms: revision.scope.presented_time_ms,
    },
    status: revision.status,
    homography_img_to_pitch: revision.homography_img_to_pitch,
    reprojection_error_m:
      revision.quality.control_median_error_m ??
      revision.quality.fit_median_error_m,
    scale_validated: scaleValidated,
    geometry_validated: geometryValidated,
    correspondences: revision.correspondences.map((c) => ({
      landmark_id: c.landmark_id,
      image_px: { ...c.image_px },
      pitch_m: { ...c.pitch_m },
      confirmed_by_user: c.confirmed_by_user,
    })),
    invalidated_reason: revision.invalidated_reason,
  };
}

/**
 * Desativa uma revisão espacial em caso de corte de câmera (fail-closed)
 * delegando a política canônica para `invalidateCalibrationOnCameraChange`.
 */
export function invalidateSpatialRevisionOnCameraCut(
  revision: MomentSpatialRevision,
  nextCameraShotId: string,
  reason = "camera_cut_detected"
): MomentSpatialRevision {
  if (revision.scope.camera_shot_id === nextCameraShotId) {
    return revision;
  }
  const invalidatedLegacy = invalidateCalibrationOnCameraChange(
    toLegacyMomentCalibration(revision),
    nextCameraShotId,
    reason
  );
  return {
    ...revision,
    status: invalidatedLegacy.status,
    homography_img_to_pitch: null,
    homography_pitch_to_img: null,
    invalidated_reason: invalidatedLegacy.invalidated_reason,
    players: revision.players.map((p) => ({
      ...p,
      position_pitch_m: null,
      position_source: "unavailable",
      in_supported_area: false,
      uncertainty_reason:
        "Calibração invalidada por troca/corte de câmera.",
    })),
  };
}

export interface SpatialPlayerInput {
  local_player_key: string;
  source_detection_id: string | null;
  source_track_id: string | null;
  team_id: TeamId;
  role: EntityRole;
  label: string;
  origin: MomentSpatialPlayer["origin"];
  foot_point_px: Point2D;
  bbox_px: AssistedDetection2D["bbox_px"] | null;
}

/**
 * Converte detecções 2D aceitas/corrigidas (nunca rejeitadas nem pendentes não aceitas)
 * em candidatos de projeção espacial com chave local única quando `track_id` for nulo.
 */
export function buildSpatialPlayerInputsFrom2D(params: {
  momentId: string;
  detections2D: readonly AssistedDetection2D[];
  existingManualPlayers?: readonly SpatialPlayerInput[];
}): SpatialPlayerInput[] {
  const { momentId, detections2D, existingManualPlayers = [] } = params;
  const acceptedStatuses = new Set([
    "confirmed",
    "reclassified",
    "adjusted",
    "manual_added",
  ]);
  const usedKeys = new Set<string>();
  const out: SpatialPlayerInput[] = [];
  let localCounter = 1;

  for (const det of detections2D) {
    if (!acceptedStatuses.has(det.review_status)) continue;
    // Nunca projeta bola aérea no plano do gramado (defesa em runtime)!
    if ((det.role as string) === "ball") continue;

    let key: string;
    if (det.track_id) {
      key = `trk_${momentId}_${det.track_id}`;
    } else {
      key = `loc_${momentId}_${det.detection_id}`;
    }
    while (usedKeys.has(key)) {
      key = `loc_${momentId}_${det.detection_id}_${localCounter++}`;
    }
    usedKeys.add(key);

    const origin: MomentSpatialPlayer["origin"] =
      det.origin === "manual_user" || det.review_status === "manual_added"
        ? "manual_placement"
        : det.review_status === "adjusted" || det.review_status === "reclassified"
          ? "corrected_detection"
          : "accepted_detection";

    const label = det.track_id
      ? det.track_id.replace(/^shot_\d+_/, "").replace(/^trk_/, "J")
      : `J${out.length + 1}`;

    out.push({
      local_player_key: key,
      source_detection_id: det.detection_id,
      source_track_id: det.track_id,
      team_id: det.team_id,
      role: det.role,
      label,
      origin,
      foot_point_px: {
        x: Number(((det.bbox_px.x1 + det.bbox_px.x2) / 2).toFixed(1)),
        y: Number(det.bbox_px.y2.toFixed(1)),
      },
      bbox_px: { ...det.bbox_px },
    });
  }

  for (const manual of existingManualPlayers) {
    if ((manual.role as string) === "ball") continue;
    let key = manual.local_player_key;
    while (usedKeys.has(key)) {
      key = `${manual.local_player_key}_${localCounter++}`;
    }
    usedKeys.add(key);
    out.push({ ...manual, local_player_key: key });
  }

  return out;
}

/**
 * Projeta o ponto dos pés de cada atleta aceito/manual para o plano do campo (105 × 68 m):
 * - Em estado `unavailable`: nenhuma projeção (`position_pitch_m: null`).
 * - Limites estritos (`isWithinPitchBounds(pt, pitch, 0)`): projeções externas são recusadas.
 * - Fora da área sustentada pelas referências: sinaliza incerteza e marca como `estimated`.
 * - Nunca converte estimativa (`degraded`) em `observed`.
 */
export function projectSpatialPlayers(params: {
  inputs: readonly SpatialPlayerInput[];
  revision: Pick<
    MomentSpatialRevision,
    "status" | "homography_img_to_pitch" | "pitch" | "quality"
  >;
}): MomentSpatialPlayer[] {
  const { inputs, revision } = params;
  const H = revision.homography_img_to_pitch;
  const pitch = revision.pitch ?? DEFAULT_REFERENCE_PITCH;

  return inputs.map((inp) => {
    if (revision.status === "unavailable" || H === null) {
      return {
        ...inp,
        position_pitch_m: null,
        position_source: "unavailable",
        in_supported_area: false,
        uncertainty_reason:
          "Calibração indisponível: nenhuma projeção espacial ativa.",
      };
    }

    const proj = projectPointHomography(H, inp.foot_point_px);
    if (!proj.valid || !proj.point) {
      return {
        ...inp,
        position_pitch_m: null,
        position_source: "unavailable",
        in_supported_area: false,
        uncertainty_reason: proj.reason ?? "Falha numérica ao projetar pés no plano do campo.",
      };
    }

    // Limites estritos (toleranceM = 0) — recusa posições fora do campo sem clamp!
    if (!isWithinPitchBounds(proj.point, pitch, 0)) {
      return {
        ...inp,
        position_pitch_m: null,
        position_source: "unavailable",
        in_supported_area: false,
        uncertainty_reason: `Projeção (${proj.point.x.toFixed(1)} m, ${proj.point.y.toFixed(1)} m) fora dos limites estritos do gramado (${pitch.length_m} × ${pitch.width_m} m).`,
      };
    }

    const inSupported = isPointInsideSupportArea(
      proj.point,
      revision.quality.support_bounds_m
    );

    let source: PositionSource;
    let uncertaintyReason: string | null = null;

    if (revision.status === "degraded") {
      // Em degradado, identificação permanente de estimativa (nunca observed!)
      source = "estimated";
      uncertaintyReason =
        revision.quality.metric_eligibility_reason ??
        "Calibração estimada (sem controle independente validado ou escala confirmada).";
    } else if (!inSupported) {
      // Fora da área sustentada pelas referências: sinaliza incerteza e marca como estimada
      source = "estimated";
      uncertaintyReason =
        "Atleta fora da região sustentada pelas referências confirmadas: extrapolação espacial com medições bloqueadas.";
    } else if (
      inp.origin === "manual_placement" ||
      inp.origin === "corrected_detection"
    ) {
      source = "manually_corrected";
    } else {
      source = "observed";
    }

    return {
      ...inp,
      position_pitch_m: {
        x: Number(proj.point.x.toFixed(2)),
        y: Number(proj.point.y.toFixed(2)),
      },
      position_source: source,
      in_supported_area: inSupported,
      uncertainty_reason: uncertaintyReason,
    };
  });
}

/**
 * Corrige manualmente o ponto dos pés (em pixels no vídeo), equipe ou função de um atleta
 * na revisão espacial, reprojetando e preservando o histórico de auditoria.
 */
export function correctSpatialPlayer(params: {
  revision: MomentSpatialRevision;
  localPlayerKey: string;
  newFootPointPx?: Point2D;
  newTeamId?: TeamId;
  newRole?: EntityRole;
  reason: string;
  correctionId: string;
  timestampUtc?: string;
}): MomentSpatialRevision {
  const {
    revision,
    localPlayerKey,
    newFootPointPx,
    newTeamId,
    newRole,
    reason,
    correctionId,
    timestampUtc = new Date().toISOString(),
  } = params;

  const target = revision.players.find(
    (p) => p.local_player_key === localPlayerKey
  );
  if (!target) {
    throw new Error(`Atleta '${localPlayerKey}' não encontrado na revisão espacial.`);
  }

  const nextInput: SpatialPlayerInput = {
    local_player_key: target.local_player_key,
    source_detection_id: target.source_detection_id,
    source_track_id: target.source_track_id,
    team_id: newTeamId ?? target.team_id,
    role: newRole ?? target.role,
    label: target.label,
    origin: newFootPointPx ? "corrected_detection" : target.origin,
    foot_point_px: newFootPointPx ? { ...newFootPointPx } : { ...target.foot_point_px },
    bbox_px: target.bbox_px ? { ...target.bbox_px } : null,
  };

  const [reprojected] = projectSpatialPlayers({
    inputs: [nextInput],
    revision,
  });

  const audit: ManualCorrectionAudit = {
    correction_id: correctionId,
    created_at_utc: timestampUtc,
    track_id: target.source_track_id ?? target.local_player_key,
    previous_source: target.position_source,
    previous_position_pitch_m: target.position_pitch_m
      ? { ...target.position_pitch_m }
      : null,
    previous_team_id: target.team_id,
    new_position_pitch_m: reprojected!.position_pitch_m
      ? { ...reprojected!.position_pitch_m }
      : null,
    new_team_id: reprojected!.team_id,
    reason,
  };

  return {
    ...revision,
    updated_at_utc: timestampUtc,
    players: revision.players.map((p) =>
      p.local_player_key === localPlayerKey ? reprojected! : p
    ),
    spatial_correction_history: [...revision.spatial_correction_history, audit],
  };
}

export interface SpatialDistanceResult {
  allowed: boolean;
  distance_m: number | null;
  reason: string | null;
}

/**
 * Mede distância em metros entre dois atletas somente quando autorizada por:
 * 1. Escopo complementar (`assertSpatialScopeMatches`),
 * 2. Política canônica (`isMetricMeasurementAllowed` + `assertCalibrationMatchesScope`),
 * 3. Ambos os atletas disponíveis e dentro da área sustentada pelas referências!
 */
export function measureSpatialPlayersDistance(params: {
  revision: MomentSpatialRevision;
  fromLocalKey: string;
  toLocalKey: string;
  currentScope?: SpatialScopeCheckTarget;
}): SpatialDistanceResult {
  const { revision, fromLocalKey, toLocalKey, currentScope } = params;

  if (currentScope) {
    const scopeCheck = assertSpatialScopeMatches(revision.scope, currentScope);
    if (!scopeCheck.compatible) {
      return {
        allowed: false,
        distance_m: null,
        reason: scopeCheck.reason,
      };
    }
  }

  const legacyCal = toLegacyMomentCalibration(revision);
  const scopeMatch = assertCalibrationMatchesScope(legacyCal, {
    clip_id: revision.scope.clip_id,
    camera_shot_id: revision.scope.camera_shot_id,
    moment_id: revision.scope.moment_id,
  });
  if (!scopeMatch.compatible) {
    return { allowed: false, distance_m: null, reason: scopeMatch.reason };
  }

  const metricAuth = isMetricMeasurementAllowed(legacyCal, {
    clip_id: revision.scope.clip_id,
    camera_shot_id: revision.scope.camera_shot_id,
    moment_id: revision.scope.moment_id,
  });
  if (!metricAuth.allowed) {
    return {
      allowed: false,
      distance_m: null,
      reason:
        revision.quality.metric_eligibility_reason ??
        metricAuth.reason ??
        "Medições em metros bloqueadas pelas políticas de calibração.",
    };
  }

  const p1 = revision.players.find((p) => p.local_player_key === fromLocalKey);
  const p2 = revision.players.find((p) => p.local_player_key === toLocalKey);
  if (!p1 || !p2) {
    return {
      allowed: false,
      distance_m: null,
      reason: "Selecione dois atletas válidos para medir a distância.",
    };
  }
  if (
    p1.position_source === "unavailable" ||
    p2.position_source === "unavailable" ||
    !p1.position_pitch_m ||
    !p2.position_pitch_m
  ) {
    return {
      allowed: false,
      distance_m: null,
      reason: "Um dos atletas não possui posição projetada válida no campo.",
    };
  }
  if (!p1.in_supported_area || !p2.in_supported_area) {
    return {
      allowed: false,
      distance_m: null,
      reason:
        "Medição bloqueada: pelo menos um dos atletas está fora da área sustentada pelas referências confirmadas.",
    };
  }
  if (p1.position_source === "estimated" || p2.position_source === "estimated") {
    return {
      allowed: false,
      distance_m: null,
      reason:
        "Medição bloqueada: posição estimada não autoriza distância métrica confirmada.",
    };
  }

  const dist = Math.hypot(
    p1.position_pitch_m.x - p2.position_pitch_m.x,
    p1.position_pitch_m.y - p2.position_pitch_m.y
  );
  if (!Number.isFinite(dist)) {
    return { allowed: false, distance_m: null, reason: "Resultado numérico inválido." };
  }
  return {
    allowed: true,
    distance_m: Number(dist.toFixed(2)),
    reason: null,
  };
}

/**
 * Adapta uma `MomentSpatialRevision` para `AnalyzedMoment` (v1.1.0), atribuindo
 * identificadores únicos locais sem colisão quando `source_track_id` for nulo,
 * para alimentar `createSimulationFromMoment`.
 */
export function toLegacyAnalyzedMoment(
  revision: MomentSpatialRevision
): AnalyzedMoment {
  const players: PlayerObservation[] = revision.players.map((p) => ({
    // `local_player_key` é garantidamente único no momento mesmo quando `source_track_id` é null!
    track_id: p.local_player_key,
    role: p.role,
    team_id: p.team_id,
    team_confidence: p.team_id === "unknown" ? 0 : 1,
    team_source:
      p.team_id === "unknown"
        ? "unknown"
        : p.origin === "accepted_detection"
          ? "auto"
          : "manual_override",
    detection_confidence: null,
    bbox_px: p.bbox_px,
    foot_point_px: { ...p.foot_point_px },
    position_pitch_m: p.position_pitch_m ? { ...p.position_pitch_m } : null,
    position_source: p.position_source,
    availability_reason:
      p.position_source === "unavailable"
        ? p.uncertainty_reason ?? "spatial_unavailable"
        : null,
  }));

  return {
    schema_version: "1.1.0",
    moment_id: revision.scope.moment_id,
    clip_id: revision.scope.clip_id,
    camera_shot_id: revision.scope.camera_shot_id,
    frame_index: revision.scope.frame_index ?? 0,
    timestamp_ms: revision.scope.presented_time_ms,
    pitch: { ...revision.pitch },
    calibration: toLegacyMomentCalibration(revision),
    players,
    missing_observations: revision.missing_observations.map((m) => ({ ...m })),
    correction_history: revision.spatial_correction_history.map((c) => ({ ...c })),
  };
}

/* ============================================================================
 * MODO 03 — SIMULAÇÃO INDEPENDENTE (IMUTÁVEL EM RELAÇÃO AO MOMENTO ORIGINAL)
 * ========================================================================== */

/**
 * Cria uma cópia hipotética estritamente imutável da revisão espacial selecionada.
 * Reutiliza `createSimulationFromMoment`, exige >= 1 atleta projetável,
 * preserva aviso/bloqueio métrico se a base for estimada (`degraded`) e
 * trava o cenário à `base_revision_id` exata (nunca remapeia silenciosamente).
 */
export function createVisionSimulationFromRevision(params: {
  revision: MomentSpatialRevision;
  simulationId: string;
  title: string;
  hypothesisNote?: string;
  createdAtUtc?: string;
}): VisionSimulationRecord {
  const {
    revision,
    simulationId,
    title,
    hypothesisNote = "",
    createdAtUtc = new Date().toISOString(),
  } = params;

  if (revision.status === "unavailable") {
    throw new Error(
      "Não é possível criar simulação a partir de uma revisão sem calibração utilizável."
    );
  }

  const projectableCount = revision.players.filter(
    (p) => p.position_source !== "unavailable" && p.position_pitch_m !== null
  ).length;
  if (projectableCount < 1) {
    throw new Error(
      "É necessário ao menos um atleta projetável no campo para iniciar uma simulação alternativa."
    );
  }

  const legacyMoment = toLegacyAnalyzedMoment(revision);
  const baseScenario = createSimulationFromMoment({
    moment: legacyMoment,
    scenarioId: simulationId,
    title: title.trim() || "Hipótese alternativa",
    hypothesisNote,
    createdAtUtc,
  });

  // Ajusta rótulos legíveis preservando chaves sem colisão
  const labelByKey = new Map(
    revision.players.map((p) => [p.local_player_key, p.label])
  );
  const cleanScenario = {
    ...baseScenario,
    actors: baseScenario.actors.map((a) => ({
      ...a,
      label:
        (a.source_track_id ? labelByKey.get(a.source_track_id) : undefined) ??
        a.label,
    })),
  };

  const legacyCal = toLegacyMomentCalibration(revision);
  const metricAllowed = isMetricMeasurementAllowed(legacyCal).allowed;

  return {
    schema_version: "1.3.0",
    simulation_id: simulationId,
    base_clip_id: revision.scope.clip_id,
    base_camera_shot_id: revision.scope.camera_shot_id,
    base_moment_id: revision.scope.moment_id,
    base_revision_id: revision.revision_id,
    base_calibration_status: revision.status,
    base_scale_validated: legacyCal.scale_validated,
    metric_measurements_allowed: metricAllowed,
    base_support_bounds_m: revision.quality.support_bounds_m
      ? { ...revision.quality.support_bounds_m }
      : null,
    left_goal_label: revision.left_goal_label,
    right_goal_label: revision.right_goal_label,
    updated_at_utc: createdAtUtc,
    is_simulation: true,
    mutates_original_data: false,
    scenario: cleanScenario,
    actions: [],
  };
}

/**
 * Move um atleta na simulação (com waypoints opcionais) usando `moveSimulatedActor`
 * e sincronizando sua ação na sequência temporal editável.
 */
export function applySimulationActorMove(params: {
  record: VisionSimulationRecord;
  actorId: string;
  targetPitchM: Point2D;
  waypoints?: Point2D[];
  startMs?: number;
  durationMs?: number;
  label?: string;
  pitch?: PitchSpec;
}): VisionSimulationRecord {
  const {
    record,
    actorId,
    targetPitchM,
    waypoints,
    startMs = 0,
    durationMs = 2000,
    label = "",
    pitch = DEFAULT_REFERENCE_PITCH,
  } = params;

  // Limite estrito (toleranceM = 0) no campo de simulação
  if (!isWithinPitchBounds(targetPitchM, pitch, 0)) {
    throw new Error("Destino simulado fora dos limites estritos do campo (105 × 68 m).");
  }
  if (waypoints && waypoints.some((pt) => !isWithinPitchBounds(pt, pitch, 0))) {
    throw new Error("Trajetória simulada contém ponto fora dos limites do campo.");
  }

  const actor = record.scenario.actors.find((a) => a.actor_id === actorId);
  if (!actor) {
    throw new Error(`Ator '${actorId}' não encontrado na simulação.`);
  }

  const fullWaypoints: Point2D[] =
    waypoints && waypoints.length >= 2
      ? waypoints.map((p) => ({
          x: Number(p.x.toFixed(2)),
          y: Number(p.y.toFixed(2)),
        }))
      : [
          { ...actor.origin_pitch_m },
          {
            x: Number(targetPitchM.x.toFixed(2)),
            y: Number(targetPitchM.y.toFixed(2)),
          },
        ];

  const nextScenario = moveSimulatedActor({
    scenario: record.scenario,
    actorId,
    targetPitchM: fullWaypoints[fullWaypoints.length - 1]!,
    waypoints: fullWaypoints,
  });

  const existingIdx = record.actions.findIndex(
    (a) => a.kind === "move" && a.actor_id === actorId
  );

  let nextActions: VisionSimulationAction[];
  if (existingIdx >= 0) {
    const prev = record.actions[existingIdx]!;
    nextActions = record.actions.map((a, idx) =>
      idx === existingIdx
        ? {
            ...prev,
            waypoints_m: fullWaypoints,
            start_ms: startMs ?? prev.start_ms,
            duration_ms: durationMs ?? prev.duration_ms,
            label: label || prev.label,
          }
        : { ...a }
    );
  } else {
    nextActions = [
      ...record.actions.map((a) => ({ ...a })),
      {
        action_id: `act_move_${actorId}_${record.actions.length + 1}`,
        order: record.actions.length,
        kind: "move",
        actor_id: actorId,
        start_ms: Math.max(0, startMs),
        duration_ms: Math.max(250, durationMs),
        waypoints_m: fullWaypoints,
        to_pitch_m: null,
        pass_style: null,
        label: label || `Deslocamento ${actor.label}`,
      },
    ];
  }

  return {
    ...record,
    updated_at_utc: new Date().toISOString(),
    scenario: nextScenario,
    actions: nextActions,
  };
}

/**
 * Adiciona um passe hipotético (`ground`, `lofted`, `through_ball`) usando `addSimulatedPass`
 * e o registra na sequência temporal editável.
 */
export function applySimulationPass(params: {
  record: VisionSimulationRecord;
  passId: string;
  fromActorId: string;
  toPitchM: Point2D;
  style: SimulatedPass["style"];
  startMs?: number;
  durationMs?: number;
  label?: string;
  pitch?: PitchSpec;
}): VisionSimulationRecord {
  const {
    record,
    passId,
    fromActorId,
    toPitchM,
    style,
    startMs = 600,
    durationMs = 1400,
    label = "",
    pitch = DEFAULT_REFERENCE_PITCH,
  } = params;

  if (!isWithinPitchBounds(toPitchM, pitch, 0)) {
    throw new Error("Destino do passe fora dos limites estritos do campo (105 × 68 m).");
  }

  const cleanDest = {
    x: Number(toPitchM.x.toFixed(2)),
    y: Number(toPitchM.y.toFixed(2)),
  };

  const nextScenario = addSimulatedPass(record.scenario, {
    pass_id: passId,
    from_actor_id: fromActorId,
    to_pitch_m: cleanDest,
    style,
  });

  const actor = record.scenario.actors.find((a) => a.actor_id === fromActorId);
  const styleLabel =
    style === "through_ball"
      ? "Passe em profundidade"
      : style === "lofted"
        ? "Lançamento"
        : "Passe rasteiro";

  const nextAction: VisionSimulationAction = {
    action_id: passId,
    order: record.actions.length,
    kind: "pass",
    actor_id: fromActorId,
    start_ms: Math.max(0, startMs),
    duration_ms: Math.max(250, durationMs),
    waypoints_m: [],
    to_pitch_m: cleanDest,
    pass_style: style,
    label: label || `${styleLabel} (${actor?.label ?? fromActorId})`,
  };

  return {
    ...record,
    updated_at_utc: new Date().toISOString(),
    scenario: nextScenario,
    actions: [...record.actions.map((a) => ({ ...a })), nextAction],
  };
}

export function getSimulationTotalDurationMs(
  record: VisionSimulationRecord
): number {
  if (record.actions.length === 0) return 3000;
  let maxEnd = 1000;
  for (const act of record.actions) {
    const end = act.start_ms + act.duration_ms;
    if (end > maxEnd) maxEnd = end;
  }
  return Math.round(maxEnd);
}

function interpolatePolyline(waypoints: readonly Point2D[], progress: number): Point2D {
  if (waypoints.length === 0) return { x: 0, y: 0 };
  if (waypoints.length === 1 || progress <= 0) return { ...waypoints[0]! };
  if (progress >= 1) return { ...waypoints[waypoints.length - 1]! };

  const segLengths: number[] = [];
  let total = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    const d = Math.hypot(
      waypoints[i + 1]!.x - waypoints[i]!.x,
      waypoints[i + 1]!.y - waypoints[i]!.y
    );
    segLengths.push(d);
    total += d;
  }
  if (total < 1e-6) return { ...waypoints[waypoints.length - 1]! };

  const targetDist = progress * total;
  let acc = 0;
  for (let i = 0; i < segLengths.length; i++) {
    const seg = segLengths[i]!;
    if (acc + seg >= targetDist || i === segLengths.length - 1) {
      const localT = seg > 1e-6 ? (targetDist - acc) / seg : 1;
      const a = waypoints[i]!;
      const b = waypoints[i + 1]!;
      return {
        x: Number((a.x + (b.x - a.x) * localT).toFixed(2)),
        y: Number((a.y + (b.y - a.y) * localT).toFixed(2)),
      };
    }
    acc += seg;
  }
  return { ...waypoints[waypoints.length - 1]! };
}

export interface EvaluatedSimulationFrame {
  time_ms: number;
  total_duration_ms: number;
  actors: Array<{
    actor_id: string;
    label: string;
    team_id: TeamId;
    origin_pitch_m: Point2D;
    current_pitch_m: Point2D;
    final_pitch_m: Point2D;
    path_waypoints_m: Point2D[];
  }>;
  active_ball: {
    pass_id: string;
    style: SimulatedPass["style"];
    from_pitch_m: Point2D;
    to_pitch_m: Point2D;
    current_pitch_m: Point2D;
    elevation_m: number;
    progress: number;
  } | null;
}

/**
 * Relógio determinístico puro da Simulação (Modo 03).
 * Interpola SOMENTE ações hipotéticas criadas pelo usuário (suportando movimentações
 * simultâneas); nunca inventa reação de adversários, probabilidades ou resultado.
 */
export function evaluateSimulationAtTimeMs(
  record: VisionSimulationRecord,
  timeMs: number
): EvaluatedSimulationFrame {
  const totalDuration = getSimulationTotalDurationMs(record);
  const clamped = Math.max(0, Math.min(totalDuration, timeMs));

  const moveActionsByActor = new Map<string, VisionSimulationAction[]>();
  for (const act of record.actions) {
    if (act.kind === "move") {
      const list = moveActionsByActor.get(act.actor_id) ?? [];
      list.push(act);
      moveActionsByActor.set(act.actor_id, list);
    }
  }

  const actorPosMap = new Map<string, Point2D>();
  const actors = record.scenario.actors.map((actor) => {
    const moves = (moveActionsByActor.get(actor.actor_id) ?? []).sort(
      (a, b) => a.start_ms - b.start_ms || a.order - b.order
    );

    let currentPos: Point2D = { ...actor.origin_pitch_m };
    if (moves.length > 0) {
      for (const mv of moves) {
        if (clamped < mv.start_ms) {
          break;
        }
        const localProgress = Math.max(
          0,
          Math.min(1, (clamped - mv.start_ms) / mv.duration_ms)
        );
        currentPos = interpolatePolyline(mv.waypoints_m, localProgress);
      }
    } else if (actor.path_waypoints_m.length >= 2) {
      // Fallback caso um ator tenha sido movido sem ação explícita
      const progress = totalDuration > 0 ? clamped / totalDuration : 1;
      currentPos = interpolatePolyline(actor.path_waypoints_m, progress);
    }

    actorPosMap.set(actor.actor_id, currentPos);

    return {
      actor_id: actor.actor_id,
      label: actor.label,
      team_id: actor.team_id,
      origin_pitch_m: { ...actor.origin_pitch_m },
      current_pitch_m: currentPos,
      final_pitch_m: { ...actor.simulated_pitch_m },
      path_waypoints_m: actor.path_waypoints_m.map((p) => ({ ...p })),
    };
  });

  // Avalia passes ativos no instante atual (se houver)
  const passActions = record.actions
    .filter((a) => a.kind === "pass" && a.to_pitch_m !== null)
    .sort((a, b) => a.start_ms - b.start_ms || a.order - b.order);

  let activeBall: EvaluatedSimulationFrame["active_ball"] = null;
  for (const pass of passActions) {
    if (clamped < pass.start_ms) continue;
    const end = pass.start_ms + pass.duration_ms;
    const progress = Math.max(0, Math.min(1, (clamped - pass.start_ms) / pass.duration_ms));

    // Origem do passe: posição do atleta passador no instante de início do passe
    const passerActor = record.scenario.actors.find(
      (a) => a.actor_id === pass.actor_id
    );
    const passerMoves = (moveActionsByActor.get(pass.actor_id) ?? []).sort(
      (a, b) => a.start_ms - b.start_ms
    );
    let fromPos: Point2D = passerActor
      ? { ...passerActor.origin_pitch_m }
      : { x: 52.5, y: 34 };
    for (const mv of passerMoves) {
      if (pass.start_ms < mv.start_ms) break;
      const lp = Math.max(
        0,
        Math.min(1, (pass.start_ms - mv.start_ms) / mv.duration_ms)
      );
      fromPos = interpolatePolyline(mv.waypoints_m, lp);
    }

    const dest = pass.to_pitch_m!;
    const currentBall: Point2D = {
      x: Number((fromPos.x + (dest.x - fromPos.x) * progress).toFixed(2)),
      y: Number((fromPos.y + (dest.y - fromPos.y) * progress).toFixed(2)),
    };
    const style = pass.pass_style ?? "ground";
    const elevation =
      style === "lofted" ? Number((Math.sin(progress * Math.PI) * 4.2).toFixed(2)) : 0.22;

    if (clamped <= end || activeBall === null) {
      activeBall = {
        pass_id: pass.action_id,
        style,
        from_pitch_m: fromPos,
        to_pitch_m: { ...dest },
        current_pitch_m: currentBall,
        elevation_m: elevation,
        progress,
      };
    }
  }

  return {
    time_ms: Math.round(clamped),
    total_duration_ms: totalDuration,
    actors,
    active_ball: activeBall,
  };
}
