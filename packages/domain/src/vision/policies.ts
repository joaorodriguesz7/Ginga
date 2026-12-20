import {
  type AnalyzedMoment,
  type EngineHealthState,
  type ManualCorrectionAudit,
  type MissingObservation,
  type MomentCalibration,
  type PitchSpec,
  type PlayerObservation,
  type Point2D,
  type PositionSource,
  type TeamId,
} from "@ginga/contracts";
import {
  assertCalibrationMatchesScope,
  isMetricMeasurementAllowed,
  isWithinPitchBounds,
} from "./calibration";

export interface SpatialResolutionResult {
  position_pitch_m: Point2D | null;
  position_source: PositionSource;
  availability_reason: string | null;
}

export interface MetricDistanceResult {
  status: "valid" | "unavailable";
  distance_m: number | null;
  reason: string | null;
}

export interface VisionEditorEffectiveAiFlags {
  detectMoment?: boolean;
  trackSegment?: boolean;
  teamClassification?: boolean;
  assistedCalibrationSuggestion?: boolean;
  reason?: string | null;
}

export interface VisionEditorCapabilities {
  engineState: EngineHealthState;
  manualToolsAvailable: {
    videoPlaybackAndFrameStep: true;
    freezeFrame: true;
    manualAnnotationsAndDrawings: true;
    arrowsAndPassLines: true;
    compactnessPolygons: true;
    spaceHighlightsAndDimming: true;
    manualPlayerSelectionAndCorrection: true;
    manualSimulationScenario: true;
  };
  aiAssistedToolsAvailable: {
    autoPlayerDetection: boolean;
    autoTeamClassification: boolean;
    assistedCalibrationSuggestion: boolean;
    trackSegment: boolean;
  };
  degradedBannerMessage: string | null;
}

/**
 * Regra 1, 6 e 10: Resolve a procedência espacial de um jogador em política fail-closed.
 * - Jogador fora do enquadramento (inFrame=false) nunca recebe posição `observed` nem `estimated`.
 * - Calibração degradada mantém obrigatoriamente procedência `estimated` (nunca promovida para `observed`).
 * - Qualquer incerteza espacial ou coordenada fora do campo resulta em `unavailable` com `position_pitch_m = null`.
 */
export function resolvePlayerSpatialObservation(params: {
  inFrame: boolean;
  projectedPointM: Point2D | null;
  calibration: MomentCalibration;
  targetScope: { clip_id: string; camera_shot_id: string; moment_id: string };
  pitch?: PitchSpec;
}): SpatialResolutionResult {
  const { inFrame, projectedPointM, calibration, targetScope, pitch } = params;

  // Regra 1: jogador fora do enquadramento nunca recebe posição observada inventada
  if (!inFrame) {
    return {
      position_pitch_m: null,
      position_source: "unavailable",
      availability_reason: "player_out_of_frame",
    };
  }

  // Regra 4: calibração precisa pertencer ao mesmo clipe/plano/momento
  const scopeCheck = assertCalibrationMatchesScope(calibration, targetScope);
  if (!scopeCheck.compatible) {
    return {
      position_pitch_m: null,
      position_source: "unavailable",
      availability_reason: scopeCheck.reason ?? "calibration_scope_mismatch",
    };
  }

  // Regra 10: fail-closed para calibração indisponível, homografia nula ou projeção ausente/inválida
  if (
    calibration.status === "unavailable" ||
    calibration.homography_img_to_pitch === null ||
    projectedPointM === null
  ) {
    return {
      position_pitch_m: null,
      position_source: "unavailable",
      availability_reason:
        calibration.homography_img_to_pitch === null
          ? calibration.invalidated_reason ?? "homography_missing"
          : calibration.invalidated_reason ?? "calibration_unavailable",
    };
  }

  if (!isWithinPitchBounds(projectedPointM, pitch)) {
    return {
      position_pitch_m: null,
      position_source: "unavailable",
      availability_reason: "projected_outside_pitch_bounds",
    };
  }

  // Regra 6: calibração degradada produz obrigatoriamente posição 'estimated'
  if (calibration.status === "degraded") {
    return {
      position_pitch_m: {
        x: Number(projectedPointM.x.toFixed(3)),
        y: Number(projectedPointM.y.toFixed(3)),
      },
      position_source: "estimated",
      availability_reason: calibration.invalidated_reason ?? "degraded_calibration",
    };
  }

  // Calibração valid exige geometria e escala validadas (Regra 10)
  if (!calibration.geometry_validated || !calibration.scale_validated) {
    return {
      position_pitch_m: null,
      position_source: "unavailable",
      availability_reason: "unvalidated_geometry_or_scale",
    };
  }

  return {
    position_pitch_m: {
      x: Number(projectedPointM.x.toFixed(3)),
      y: Number(projectedPointM.y.toFixed(3)),
    },
    position_source: "observed",
    availability_reason: null,
  };
}

/**
 * Regra 2: Ausência de informação nunca pode ser convertida automaticamente em posição válida.
 * Converte um registro ausente em uma representação estritamente `unavailable` (sem coordenadas).
 */
export function representMissingPlayerFailClosed(
  missing: MissingObservation
): PlayerObservation {
  return {
    track_id: missing.track_id,
    role: "unknown",
    team_id: "unknown",
    team_confidence: 0,
    team_source: "unknown",
    detection_confidence: null,
    bbox_px: null,
    foot_point_px: null,
    position_pitch_m: null,
    position_source: "unavailable",
    availability_reason: missing.reason,
  };
}

/**
 * Regra 6: Impede promoção silenciosa de uma posição `estimated` para `observed`.
 */
export function preserveEstimatedProvenance(
  observation: PlayerObservation
): PlayerObservation {
  if (observation.position_source === "estimated") {
    return {
      ...observation,
      position_source: "estimated",
    };
  }
  return observation;
}

/**
 * Regra 5: Medições em metros exigem geometria e escala validadas e posições disponíveis.
 */
export function measureDistanceMeters(params: {
  from: PlayerObservation;
  to: PlayerObservation;
  calibration: MomentCalibration;
  targetScope?: { clip_id: string; camera_shot_id: string; moment_id: string };
}): MetricDistanceResult {
  const { from, to, calibration, targetScope } = params;
  const check = isMetricMeasurementAllowed(calibration, targetScope);
  if (!check.allowed) {
    return {
      status: "unavailable",
      distance_m: null,
      reason: check.reason,
    };
  }

  if (
    from.position_source === "unavailable" ||
    to.position_source === "unavailable" ||
    from.position_pitch_m === null ||
    to.position_pitch_m === null
  ) {
    return {
      status: "unavailable",
      distance_m: null,
      reason: "Uma ou mais posições envolvidas estão indisponíveis.",
    };
  }

  if (
    from.position_source === "estimated" ||
    to.position_source === "estimated"
  ) {
    return {
      status: "unavailable",
      distance_m: null,
      reason: "Posições estimadas não autorizam medição métrica validada sem confirmação.",
    };
  }

  const dx = from.position_pitch_m.x - to.position_pitch_m.x;
  const dy = from.position_pitch_m.y - to.position_pitch_m.y;
  const dist = Math.hypot(dx, dy);

  if (!Number.isFinite(dist)) {
    return {
      status: "unavailable",
      distance_m: null,
      reason: "Resultado numérico inválido.",
    };
  }

  return {
    status: "valid",
    distance_m: Number(dist.toFixed(2)),
    reason: null,
  };
}

/**
 * Regra 8: Correções manuais preservam a procedência e o histórico original de forma imutável.
 */
export function applyManualPlayerCorrection(params: {
  moment: AnalyzedMoment;
  trackId: string;
  newPositionPitchM?: Point2D | null;
  newTeamId?: TeamId;
  reason: string;
  correctionId: string;
  timestampUtc?: string;
}): AnalyzedMoment {
  const {
    moment,
    trackId,
    newPositionPitchM,
    newTeamId,
    reason,
    correctionId,
    timestampUtc = new Date().toISOString(),
  } = params;

  const target = moment.players.find((p) => p.track_id === trackId);
  if (!target) {
    throw new Error(`Track '${trackId}' não encontrado no momento '${moment.moment_id}'.`);
  }

  const positionWasEdited = newPositionPitchM !== undefined;
  const resolvedPos = positionWasEdited
    ? newPositionPitchM
    : target.position_pitch_m;
  const resolvedTeam = newTeamId ?? target.team_id;

  if (resolvedPos !== null && !isWithinPitchBounds(resolvedPos, moment.pitch)) {
    throw new Error("Coordenada manual fora dos limites físicos do campo.");
  }

  const auditEntry: ManualCorrectionAudit = {
    correction_id: correctionId,
    created_at_utc: timestampUtc,
    track_id: trackId,
    previous_source: target.position_source,
    previous_position_pitch_m: target.position_pitch_m
      ? { ...target.position_pitch_m }
      : null,
    previous_team_id: target.team_id,
    new_position_pitch_m: resolvedPos ? { ...resolvedPos } : null,
    new_team_id: resolvedTeam,
    reason,
  };

  const nextPlayers: PlayerObservation[] = moment.players.map((p) => {
    if (p.track_id !== trackId) {
      return {
        ...p,
        position_pitch_m: p.position_pitch_m ? { ...p.position_pitch_m } : null,
      };
    }
    const nextPositionSource: PositionSource = positionWasEdited
      ? resolvedPos
        ? "manually_corrected"
        : "unavailable"
      : p.position_source;
    const nextAvailabilityReason = positionWasEdited
      ? resolvedPos
        ? null
        : "manually_marked_unavailable"
      : p.availability_reason;

    return {
      ...p,
      team_id: resolvedTeam,
      team_source: newTeamId ? "manual_override" : p.team_source,
      team_confidence: newTeamId ? 1.0 : p.team_confidence,
      position_pitch_m: resolvedPos ? { ...resolvedPos } : null,
      position_source: nextPositionSource,
      availability_reason: nextAvailabilityReason,
    };
  });

  return {
    ...moment,
    players: nextPlayers,
    correction_history: [...moment.correction_history, auditEntry],
  };
}

/**
 * Regra 9: Falhas do motor computacional local nunca podem inutilizar o editor manual do Vision.
 * Quando `effectiveFlags` é informado (ex.: pesos ausentes ou modo degradado), nunca anuncia
 * capacidades efetivamente ausentes.
 */
export function resolveVisionEditorCapabilities(
  engineState: EngineHealthState,
  effectiveFlags?: VisionEditorEffectiveAiFlags
): VisionEditorCapabilities {
  const aiOnline = engineState === "available" || engineState === "degraded";
  const autoPlayerDetection = aiOnline && (effectiveFlags?.detectMoment ?? true);
  const trackSegment = aiOnline && (effectiveFlags?.trackSegment ?? aiOnline);
  const autoTeamClassification =
    aiOnline && (effectiveFlags?.teamClassification ?? true);
  const assistedCalibrationSuggestion =
    engineState === "available" &&
    (effectiveFlags?.assistedCalibrationSuggestion ?? true);

  let degradedBannerMessage: string | null = null;
  if (engineState === "offline" || engineState === "error") {
    degradedBannerMessage =
      effectiveFlags?.reason ??
      "Motor computacional local indisponível. Ferramentas manuais de vídeo, anotações e simulação seguem ativas.";
  } else if (engineState === "degraded" || !autoPlayerDetection) {
    degradedBannerMessage =
      effectiveFlags?.reason ??
      "Motor computacional operando em modo reduzido. Revise manualmente calibrações e classificações.";
  }

  return {
    engineState,
    manualToolsAvailable: {
      videoPlaybackAndFrameStep: true,
      freezeFrame: true,
      manualAnnotationsAndDrawings: true,
      arrowsAndPassLines: true,
      compactnessPolygons: true,
      spaceHighlightsAndDimming: true,
      manualPlayerSelectionAndCorrection: true,
      manualSimulationScenario: true,
    },
    aiAssistedToolsAvailable: {
      autoPlayerDetection,
      autoTeamClassification,
      assistedCalibrationSuggestion,
      trackSegment,
    },
    degradedBannerMessage,
  };
}
