import type {
  CalibrationScope,
  MomentCalibration,
  PitchSpec,
  Point2D,
} from "@ginga/contracts";

export interface CalibrationMatchResult {
  compatible: boolean;
  reason: string | null;
}

/**
 * Regra 4: Uma calibração pertence exclusivamente ao clipe, plano de câmera e momento correspondentes.
 */
export function assertCalibrationMatchesScope(
  calibration: MomentCalibration,
  target: Pick<CalibrationScope, "clip_id" | "camera_shot_id" | "moment_id">
): CalibrationMatchResult {
  if (calibration.scope.clip_id !== target.clip_id) {
    return {
      compatible: false,
      reason: `Calibração pertence ao clipe '${calibration.scope.clip_id}', incompatível com '${target.clip_id}'.`,
    };
  }
  if (calibration.scope.camera_shot_id !== target.camera_shot_id) {
    return {
      compatible: false,
      reason: `Calibração pertence ao plano de câmera '${calibration.scope.camera_shot_id}', incompatível com '${target.camera_shot_id}'.`,
    };
  }
  if (calibration.scope.moment_id !== target.moment_id) {
    return {
      compatible: false,
      reason: `Calibração pertence ao momento '${calibration.scope.moment_id}', incompatível com '${target.moment_id}'.`,
    };
  }
  return { compatible: true, reason: null };
}

/**
 * Regra 3: Uma troca de câmera deve invalidar imediatamente a calibração incompatível (fail-closed).
 */
export function invalidateCalibrationOnCameraChange(
  calibration: MomentCalibration,
  nextCameraShotId: string,
  reason = "camera_cut_detected"
): MomentCalibration {
  if (calibration.scope.camera_shot_id === nextCameraShotId) {
    return calibration;
  }
  return {
    ...calibration,
    status: "unavailable",
    homography_img_to_pitch: null,
    reprojection_error_m: null,
    scale_validated: false,
    geometry_validated: false,
    invalidated_reason: `${reason}: '${calibration.scope.camera_shot_id}' -> '${nextCameraShotId}'`,
  };
}

/**
 * Verifica se a calibração permite medições métricas em metros (Regra 5).
 */
export function isMetricMeasurementAllowed(
  calibration: MomentCalibration,
  targetScope?: Pick<CalibrationScope, "clip_id" | "camera_shot_id" | "moment_id">
): { allowed: boolean; reason: string | null } {
  if (targetScope) {
    const match = assertCalibrationMatchesScope(calibration, targetScope);
    if (!match.compatible) {
      return { allowed: false, reason: match.reason };
    }
  }
  if (calibration.status !== "valid") {
    return {
      allowed: false,
      reason: `Calibração em estado '${calibration.status}' não autoriza medição métrica confiável.`,
    };
  }
  if (!calibration.geometry_validated || !calibration.scale_validated) {
    return {
      allowed: false,
      reason: "Medições em metros exigem geometria e escala validadas.",
    };
  }
  if (calibration.homography_img_to_pitch === null) {
    return {
      allowed: false,
      reason: "Homografia ausente para medição métrica.",
    };
  }
  return { allowed: true, reason: null };
}

/**
 * Regra 10 (fail-closed): valida se uma coordenada projetada está finita e dentro dos limites físicos do campo.
 */
export function isWithinPitchBounds(
  point: Point2D,
  pitch: PitchSpec = { length_m: 105, width_m: 68, origin: "top_left" },
  toleranceM = 1.5
): boolean {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
    return false;
  }
  if (pitch.origin === "center") {
    const halfLength = pitch.length_m / 2;
    const halfWidth = pitch.width_m / 2;
    return (
      point.x >= -halfLength - toleranceM &&
      point.x <= halfLength + toleranceM &&
      point.y >= -halfWidth - toleranceM &&
      point.y <= halfWidth + toleranceM
    );
  }
  return (
    point.x >= -toleranceM &&
    point.x <= pitch.length_m + toleranceM &&
    point.y >= -toleranceM &&
    point.y <= pitch.width_m + toleranceM
  );
}
