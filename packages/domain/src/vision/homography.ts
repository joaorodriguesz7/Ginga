import type {
  CalibrationQualityReport,
  CalibrationStatus,
  CorrespondenceResidual,
  HomographyMatrix,
  PitchReferenceCorrespondence,
  PitchSpec,
  Point2D,
  SupportBoundsMeters,
} from "@ginga/contracts";

/**
 * Modelo de referência explícito FIFA 105 × 68 m.
 * Convenção de eixos documentada:
 * - Origem (0, 0) no canto superior esquerdo (visto da câmera principal da transmissão).
 * - Eixo X: 0 m (linha de fundo esquerda) → 105 m (linha de fundo direita).
 * - Eixo Y: 0 m (linha lateral superior) → 68 m (linha lateral inferior).
 */
export const DEFAULT_REFERENCE_PITCH: PitchSpec = {
  length_m: 105,
  width_m: 68,
  origin: "top_left",
};

const PENALTY_ARC_DY = Math.sqrt(9.15 * 9.15 - 5.5 * 5.5); // ~7,3125 m

export interface PitchLandmarkDef {
  id: string;
  label: string;
  shortLabel: string;
  x_m: number;
  y_m: number;
  group: "corners" | "center" | "left_box" | "right_box";
}

export const PITCH_REFERENCE_LANDMARKS: readonly PitchLandmarkDef[] = [
  // Cantos e laterais
  { id: "left_top_corner", label: "Canto superior esquerdo", shortLabel: "CE Sup", x_m: 0, y_m: 0, group: "corners" },
  { id: "left_bottom_corner", label: "Canto inferior esquerdo", shortLabel: "CE Inf", x_m: 0, y_m: 68, group: "corners" },
  { id: "right_top_corner", label: "Canto superior direito", shortLabel: "CD Sup", x_m: 105, y_m: 0, group: "corners" },
  { id: "right_bottom_corner", label: "Canto inferior direito", shortLabel: "CD Inf", x_m: 105, y_m: 68, group: "corners" },
  // Linha central e círculo central
  { id: "halfway_top_sideline", label: "Linha central × lateral superior", shortLabel: "MC Sup", x_m: 52.5, y_m: 0, group: "center" },
  { id: "halfway_bottom_sideline", label: "Linha central × lateral inferior", shortLabel: "MC Inf", x_m: 52.5, y_m: 68, group: "center" },
  { id: "center_spot", label: "Ponto central", shortLabel: "Centro", x_m: 52.5, y_m: 34, group: "center" },
  { id: "center_circle_top", label: "Círculo central (topo)", shortLabel: "CC Sup", x_m: 52.5, y_m: 34 - 9.15, group: "center" },
  { id: "center_circle_bottom", label: "Círculo central (base)", shortLabel: "CC Inf", x_m: 52.5, y_m: 34 + 9.15, group: "center" },
  { id: "center_circle_left", label: "Círculo central (esquerda)", shortLabel: "CC Esq", x_m: 52.5 - 9.15, y_m: 34, group: "center" },
  { id: "center_circle_right", label: "Círculo central (direita)", shortLabel: "CC Dir", x_m: 52.5 + 9.15, y_m: 34, group: "center" },
  // Grande área e pequena área esquerda
  { id: "left_penalty_top_goal", label: "Grande área esq. × fundo superior", shortLabel: "GAE F-S", x_m: 0, y_m: 13.84, group: "left_box" },
  { id: "left_penalty_bottom_goal", label: "Grande área esq. × fundo inferior", shortLabel: "GAE F-I", x_m: 0, y_m: 54.16, group: "left_box" },
  { id: "left_penalty_top_corner", label: "Quina superior grande área esq.", shortLabel: "GAE Q-S", x_m: 16.5, y_m: 13.84, group: "left_box" },
  { id: "left_penalty_bottom_corner", label: "Quina inferior grande área esq.", shortLabel: "GAE Q-I", x_m: 16.5, y_m: 54.16, group: "left_box" },
  { id: "left_goal_area_top_corner", label: "Quina superior pequena área esq.", shortLabel: "PAE Q-S", x_m: 5.5, y_m: 24.84, group: "left_box" },
  { id: "left_goal_area_bottom_corner", label: "Quina inferior pequena área esq.", shortLabel: "PAE Q-I", x_m: 5.5, y_m: 43.16, group: "left_box" },
  { id: "left_penalty_spot", label: "Marca do pênalti esquerda", shortLabel: "Pên Esq", x_m: 11.0, y_m: 34.0, group: "left_box" },
  { id: "left_penalty_arc_apex", label: "Ápice da meia-lua esquerda", shortLabel: "ML Esq", x_m: 20.15, y_m: 34.0, group: "left_box" },
  // Grande área e pequena área direita
  { id: "right_penalty_top_goal", label: "Grande área dir. × fundo superior", shortLabel: "GAD F-S", x_m: 105, y_m: 13.84, group: "right_box" },
  { id: "right_penalty_bottom_goal", label: "Grande área dir. × fundo inferior", shortLabel: "GAD F-I", x_m: 105, y_m: 54.16, group: "right_box" },
  { id: "right_penalty_top_corner", label: "Quina superior grande área dir.", shortLabel: "GAD Q-S", x_m: 88.5, y_m: 13.84, group: "right_box" },
  { id: "right_penalty_bottom_corner", label: "Quina inferior grande área dir.", shortLabel: "GAD Q-I", x_m: 88.5, y_m: 54.16, group: "right_box" },
  { id: "right_goal_area_top_corner", label: "Quina superior pequena área dir.", shortLabel: "PAD Q-S", x_m: 99.5, y_m: 24.84, group: "right_box" },
  { id: "right_goal_area_bottom_corner", label: "Quina inferior pequena área dir.", shortLabel: "PAD Q-I", x_m: 99.5, y_m: 43.16, group: "right_box" },
  { id: "right_penalty_spot", label: "Marca do pênalti direita", shortLabel: "Pên Dir", x_m: 94.0, y_m: 34.0, group: "right_box" },
  { id: "right_penalty_arc_apex", label: "Ápice da meia-lua direita", shortLabel: "ML Dir", x_m: 84.85, y_m: 34.0, group: "right_box" },
];

/**
 * Critérios explícitos e testáveis do produto para validação de calibração e
 * liberação de medições em metros (regra conservadora inicial — Fase 6).
 * Documentados como critérios de produto, sem prometer precisão métrica global.
 */
export const CALIBRATION_POLICY_CRITERIA = {
  minFitPairs: 4,
  minDuplicateDistPx: 8.0,
  minDuplicateDistM: 0.5,
  minTriangleAreaRatio: 0.015,
  maxConditionNumber: 250.0,
  minHomogeneousW: 1e-4,
  maxRoundtripErrorPx: 3.0,
  maxFitResidualM: 2.5,
  /** Exigência conservadora para liberar metros: >= 2 controles independentes */
  minIndependentControlPairs: 2,
  /** Erro individual máximo por ponto de controle independente: <= 1,5 m */
  maxControlIndividualErrorM: 1.5,
  /** Distância mínima entre controles independentes para evitar agrupamento */
  minControlSpreadM: 8.0,
  /** Margem (m) além da caixa das referências para considerar a área sustentada */
  supportAreaMarginM: 2.5,
} as const;

type Mat3 = [
  [number, number, number],
  [number, number, number],
  [number, number, number],
];

function mat3Mul(A: Mat3, B: Mat3): Mat3 {
  const out: Mat3 = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (let i = 0; i < 3; i++) {
    const aRow = A[i]!;
    const outRow = out[i]!;
    for (let j = 0; j < 3; j++) {
      outRow[j] =
        aRow[0] * B[0][j]! + aRow[1] * B[1][j]! + aRow[2] * B[2][j]!;
    }
  }
  return out;
}

export function invertMat3(m: HomographyMatrix): Mat3 | null {
  const r0 = m[0];
  const r1 = m[1];
  const r2 = m[2];
  if (!r0 || !r1 || !r2) return null;
  const a = r0[0]!,
    b = r0[1]!,
    c = r0[2]!;
  const d = r1[0]!,
    e = r1[1]!,
    f = r1[2]!;
  const g = r2[0]!,
    h = r2[1]!,
    i = r2[2]!;

  const c00 = e * i - f * h;
  const c01 = -(d * i - f * g);
  const c02 = d * h - e * g;
  const c10 = -(b * i - c * h);
  const c11 = a * i - c * g;
  const c12 = -(a * h - b * g);
  const c20 = b * f - c * e;
  const c21 = -(a * f - c * d);
  const c22 = a * e - b * d;

  const det = a * c00 + b * c01 + c * c02;
  if (!Number.isFinite(det) || Math.abs(det) < 1e-14) {
    return null;
  }
  const invDet = 1 / det;
  const inv: Mat3 = [
    [c00 * invDet, c10 * invDet, c20 * invDet],
    [c01 * invDet, c11 * invDet, c21 * invDet],
    [c02 * invDet, c12 * invDet, c22 * invDet],
  ];
  for (let r = 0; r < 3; r++) {
    for (let k = 0; k < 3; k++) {
      if (!Number.isFinite(inv[r]![k]!)) return null;
    }
  }
  return inv;
}

/**
 * Autodecomposição de Jacobi cíclica para matriz real simétrica N×N.
 * Determinística, estável e sem pivoteamento instável; usada para obter
 * o vetor singular mínimo de A (via M = A^T A, 9×9) e o número de condicionamento (3×3).
 */
function jacobiSymmetricEigen(
  matrix: Float64Array,
  n: number,
  maxSweeps = 40
): { eigenvalues: Float64Array; eigenvectors: Float64Array } {
  const A = new Float64Array(matrix);
  const V = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    V[i * n + i] = 1.0;
  }

  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    let maxOff = 0;
    for (let p = 0; p < n - 1; p++) {
      for (let q = p + 1; q < n; q++) {
        const val = Math.abs(A[p * n + q]!);
        if (val > maxOff) maxOff = val;
      }
    }
    if (maxOff < 1e-14) break;

    for (let p = 0; p < n - 1; p++) {
      for (let q = p + 1; q < n; q++) {
        const apq = A[p * n + q]!;
        if (Math.abs(apq) < 1e-15) continue;
        const app = A[p * n + p]!;
        const aqq = A[q * n + q]!;
        const tau = (aqq - app) / (2 * apq);
        const t =
          tau >= 0
            ? 1 / (tau + Math.sqrt(1 + tau * tau))
            : -1 / (-tau + Math.sqrt(1 + tau * tau));
        const c = 1 / Math.sqrt(1 + t * t);
        const s = t * c;

        A[p * n + p] = app - t * apq;
        A[q * n + q] = aqq + t * apq;
        A[p * n + q] = 0;
        A[q * n + p] = 0;

        for (let r = 0; r < n; r++) {
          if (r === p || r === q) continue;
          const arp = A[r * n + p]!;
          const arq = A[r * n + q]!;
          const nrp = c * arp - s * arq;
          const nrq = s * arp + c * arq;
          A[r * n + p] = nrp;
          A[p * n + r] = nrp;
          A[r * n + q] = nrq;
          A[q * n + r] = nrq;
        }

        for (let r = 0; r < n; r++) {
          const vrp = V[r * n + p]!;
          const vrq = V[r * n + q]!;
          V[r * n + p] = c * vrp - s * vrq;
          V[r * n + q] = s * vrp + c * vrq;
        }
      }
    }
  }

  const eigenvalues = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    eigenvalues[i] = A[i * n + i]!;
  }
  return { eigenvalues, eigenvectors: V };
}

function computeHartleyNormalization(pts: readonly Point2D[]): {
  T: Mat3;
  Tinv: Mat3;
  normPts: Point2D[];
} | null {
  if (pts.length === 0) return null;
  let mx = 0;
  let my = 0;
  for (const p of pts) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
    mx += p.x;
    my += p.y;
  }
  mx /= pts.length;
  my /= pts.length;

  let meanDist = 0;
  for (const p of pts) {
    meanDist += Math.hypot(p.x - mx, p.y - my);
  }
  meanDist /= pts.length;
  if (!Number.isFinite(meanDist) || meanDist < 1e-6) {
    return null;
  }
  const scale = Math.SQRT2 / meanDist;
  const T: Mat3 = [
    [scale, 0, -scale * mx],
    [0, scale, -scale * my],
    [0, 0, 1],
  ];
  const invScale = 1 / scale;
  const Tinv: Mat3 = [
    [invScale, 0, mx],
    [0, invScale, my],
    [0, 0, 1],
  ];
  const normPts = pts.map((p) => ({
    x: (p.x - mx) * scale,
    y: (p.y - my) * scale,
  }));
  return { T, Tinv, normPts };
}

function triangleArea(a: Point2D, b: Point2D, c: Point2D): number {
  return Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) * 0.5;
}

function checkNonDegeneratePointSet(
  pts: readonly Point2D[],
  minDist: number,
  label: string
): string | null {
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    if (!Number.isFinite(a.x) || !Number.isFinite(a.y)) {
      return `Coordenadas não finitas detectadas (${label}).`;
    }
    for (let j = i + 1; j < pts.length; j++) {
      const b = pts[j]!;
      if (Math.hypot(a.x - b.x, a.y - b.y) < minDist) {
        return `Pontos repetidos ou excessivamente próximos (${label}). Selecione referências bem separadas.`;
      }
    }
  }

  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const spanDiag = Math.hypot(maxX - minX, maxY - minY);
  const refArea = spanDiag * spanDiag;
  if (refArea < 1e-6) {
    return `Configuração degenerada (${label}): pontos colapsados.`;
  }

  // Em 4 pontos exatos, nenhum trio pode ser colinear; em > 4 pontos, verifica boa distribuição 2D
  let maxTriArea = 0;
  let minTriArea = Infinity;
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      for (let k = j + 1; k < pts.length; k++) {
        const area = triangleArea(pts[i]!, pts[j]!, pts[k]!);
        if (area > maxTriArea) maxTriArea = area;
        if (area < minTriArea) minTriArea = area;
      }
    }
  }

  if (maxTriArea / refArea < CALIBRATION_POLICY_CRITERIA.minTriangleAreaRatio) {
    return `Pontos quase colineares (${label}): distribua as referências em duas dimensões do gramado.`;
  }
  if (
    pts.length === 4 &&
    minTriArea / refArea < CALIBRATION_POLICY_CRITERIA.minTriangleAreaRatio * 0.5
  ) {
    return `Três dos quatro pontos de ajuste estão quase alinhados (${label}), tornando a homografia instável.`;
  }
  return null;
}

function computeMatrix3ConditionNumber(H: Mat3): number {
  const M = new Float64Array(9);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      let sum = 0;
      for (let k = 0; k < 3; k++) {
        sum += H[k]![i]! * H[k]![j]!;
      }
      M[i * 3 + j] = sum;
    }
  }
  const { eigenvalues } = jacobiSymmetricEigen(M, 3, 25);
  const ev = [
    Math.max(0, eigenvalues[0]!),
    Math.max(0, eigenvalues[1]!),
    Math.max(0, eigenvalues[2]!),
  ].sort((a, b) => a - b);
  const sMin = Math.sqrt(ev[0]!);
  const sMax = Math.sqrt(ev[2]!);
  if (sMin < 1e-12) return Number.POSITIVE_INFINITY;
  return sMax / sMin;
}

export interface ProjectPointResult {
  point: Point2D | null;
  w: number;
  valid: boolean;
  reason: string | null;
}

/**
 * Projeta um ponto 2D usando homografia 3×3 sem jamais ajustar (clamp) falhas.
 * Rejeita denominadores próximos de zero ou valores não-finitos.
 */
export function projectPointHomography(
  H: HomographyMatrix,
  pt: Point2D,
  minW = CALIBRATION_POLICY_CRITERIA.minHomogeneousW
): ProjectPointResult {
  if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) {
    return { point: null, w: 0, valid: false, reason: "Ponto de entrada não finito." };
  }
  const r0 = H[0];
  const r1 = H[1];
  const r2 = H[2];
  if (!r0 || !r1 || !r2) {
    return { point: null, w: 0, valid: false, reason: "Matriz homográfica incompleta." };
  }
  const x = r0[0]! * pt.x + r0[1]! * pt.y + r0[2]!;
  const y = r1[0]! * pt.x + r1[1]! * pt.y + r1[2]!;
  const w = r2[0]! * pt.x + r2[1]! * pt.y + r2[2]!;

  if (!Number.isFinite(w) || Math.abs(w) < minW) {
    return {
      point: null,
      w: Number.isFinite(w) ? w : 0,
      valid: false,
      reason: "Denominador projetivo próximo de zero (horizonte/singularidade).",
    };
  }
  if (w < 0) {
    return {
      point: null,
      w,
      valid: false,
      reason: "Inversão de perspectiva atrás do plano da câmera (w < 0).",
    };
  }
  const px = x / w;
  const py = y / w;
  if (!Number.isFinite(px) || !Number.isFinite(py)) {
    return {
      point: null,
      w,
      valid: false,
      reason: "Coordenada projetada não finita.",
    };
  }
  return { point: { x: px, y: py }, w, valid: true, reason: null };
}

function normalizeHomographySign(H: Mat3, sampleImgPts: readonly Point2D[]): Mat3 {
  let negCount = 0;
  for (const p of sampleImgPts) {
    const w = H[2][0] * p.x + H[2][1] * p.y + H[2][2];
    if (w < 0) negCount++;
  }
  if (negCount > sampleImgPts.length / 2) {
    return [
      [-H[0][0], -H[0][1], -H[0][2]],
      [-H[1][0], -H[1][1], -H[1][2]],
      [-H[2][0], -H[2][1], -H[2][2]],
    ];
  }
  return H;
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid]!;
  return (sorted[mid - 1]! + sorted[mid]!) / 2;
}

export function computeSupportBoundsMeters(
  correspondences: readonly PitchReferenceCorrespondence[]
): SupportBoundsMeters | null {
  if (correspondences.length === 0) return null;
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  for (const c of correspondences) {
    if (c.pitch_m.x < minX) minX = c.pitch_m.x;
    if (c.pitch_m.x > maxX) maxX = c.pitch_m.x;
    if (c.pitch_m.y < minY) minY = c.pitch_m.y;
    if (c.pitch_m.y > maxY) maxY = c.pitch_m.y;
  }
  return {
    min_x: Number(minX.toFixed(2)),
    max_x: Number(maxX.toFixed(2)),
    min_y: Number(minY.toFixed(2)),
    max_y: Number(maxY.toFixed(2)),
  };
}

export function isPointInsideSupportArea(
  pt: Point2D,
  bounds: SupportBoundsMeters | null,
  marginM = CALIBRATION_POLICY_CRITERIA.supportAreaMarginM
): boolean {
  if (!bounds) return false;
  return (
    pt.x >= bounds.min_x - marginM &&
    pt.x <= bounds.max_x + marginM &&
    pt.y >= bounds.min_y - marginM &&
    pt.y <= bounds.max_y + marginM
  );
}

export interface SolveHomographyResult {
  status: CalibrationStatus;
  homographyImgToPitch: HomographyMatrix | null;
  homographyPitchToImg: HomographyMatrix | null;
  quality: CalibrationQualityReport;
  failureReason: string | null;
}

/**
 * Calcula e valida a homografia imagem (pixels intrínsecos) → plano do campo (metros)
 * usando DLT normalizado (Hartley) + SVD via Jacobi simétrico sobre A^T A.
 *
 * Separa rigorosamente:
 * - Pares de ajuste (`role === "fit"`): entram no cálculo da homografia.
 * - Controles independentes (`role === "control"`): excluídos do cálculo e usados para
 *   validar erro real fora da amostra.
 *
 * Política de estados:
 * - `unavailable`: < 4 pares de ajuste, degenerado/colinear, instável, inversão ou falha ida-e-volta.
 * - `degraded`: geometria plausível e estável (permite prévia estimada no Campo 3D), porém sem
 *   confirmação visual ou sem >= 2 controles independentes bem distribuídos <= 1,5 m ou sem escala confirmada.
 * - `valid`: geometria + sobreposição visual confirmada + escala confirmada + >= 2 controles
 *   independentes bem distribuídos com erro individual <= 1,5 m.
 */
export function solveAndEvaluateMomentHomography(params: {
  correspondences: readonly PitchReferenceCorrespondence[];
  scaleConfirmedByUser: boolean;
  visualOverlayConfirmed: boolean;
  pitch?: PitchSpec;
}): SolveHomographyResult {
  const {
    correspondences,
    scaleConfirmedByUser,
    visualOverlayConfirmed,
    pitch = DEFAULT_REFERENCE_PITCH,
  } = params;

  const fitPairs = correspondences.filter((c) => c.role === "fit");
  const controlPairs = correspondences.filter((c) => c.role === "control");

  const emptyQuality = (reason: string): CalibrationQualityReport => ({
    fit_pair_count: fitPairs.length,
    control_pair_count: controlPairs.length,
    fit_residuals_m: [],
    fit_max_error_m: null,
    fit_median_error_m: null,
    control_residuals_m: [],
    control_max_error_m: null,
    control_median_error_m: null,
    control_well_distributed: false,
    condition_number: null,
    roundtrip_max_error_px: null,
    support_bounds_m: computeSupportBoundsMeters(correspondences),
    scale_confirmed_by_user: scaleConfirmedByUser,
    visual_overlay_confirmed: visualOverlayConfirmed,
    pitch_model_note: `Modelo de referência ${pitch.length_m} × ${pitch.width_m} m; dimensões reais do gramado só são assumidas mediante confirmação.`,
    metric_eligibility_reason: reason,
  });

  if (fitPairs.length < CALIBRATION_POLICY_CRITERIA.minFitPairs) {
    const missing = CALIBRATION_POLICY_CRITERIA.minFitPairs - fitPairs.length;
    const reason = `Faltam ${missing} referência(s) de ajuste bem distribuída(s) (mínimo 4 pares distintos).`;
    return {
      status: "unavailable",
      homographyImgToPitch: null,
      homographyPitchToImg: null,
      quality: emptyQuality(reason),
      failureReason: reason,
    };
  }

  const imgPts = fitPairs.map((c) => c.image_px);
  const pitchPts = fitPairs.map((c) => c.pitch_m);

  const imgDeg = checkNonDegeneratePointSet(
    imgPts,
    CALIBRATION_POLICY_CRITERIA.minDuplicateDistPx,
    "imagem em pixels"
  );
  if (imgDeg) {
    return {
      status: "unavailable",
      homographyImgToPitch: null,
      homographyPitchToImg: null,
      quality: emptyQuality(imgDeg),
      failureReason: imgDeg,
    };
  }

  const pitchDeg = checkNonDegeneratePointSet(
    pitchPts,
    CALIBRATION_POLICY_CRITERIA.minDuplicateDistM,
    "plano do campo"
  );
  if (pitchDeg) {
    return {
      status: "unavailable",
      homographyImgToPitch: null,
      homographyPitchToImg: null,
      quality: emptyQuality(pitchDeg),
      failureReason: pitchDeg,
    };
  }

  // Checa se algum controle repete ponto de ajuste (controle deve ser independente!)
  for (const ctrl of controlPairs) {
    for (const fit of fitPairs) {
      if (
        ctrl.landmark_id === fit.landmark_id ||
        Math.hypot(
          ctrl.pitch_m.x - fit.pitch_m.x,
          ctrl.pitch_m.y - fit.pitch_m.y
        ) < CALIBRATION_POLICY_CRITERIA.minDuplicateDistM
      ) {
        const reason = `Referência de controle '${ctrl.label}' coincide com um ponto de ajuste; controles precisam ser independentes.`;
        return {
          status: "unavailable",
          homographyImgToPitch: null,
          homographyPitchToImg: null,
          quality: emptyQuality(reason),
          failureReason: reason,
        };
      }
    }
  }

  // 1. Normalização de Hartley
  const normImg = computeHartleyNormalization(imgPts);
  const normPitch = computeHartleyNormalization(pitchPts);
  if (!normImg || !normPitch) {
    const reason = "Falha na normalização numérica dos pontos selecionados.";
    return {
      status: "unavailable",
      homographyImgToPitch: null,
      homographyPitchToImg: null,
      quality: emptyQuality(reason),
      failureReason: reason,
    };
  }

  // 2. Montar M = A^T A (9x9) para DLT normalizado
  const M = new Float64Array(81);
  for (let k = 0; k < fitPairs.length; k++) {
    const u = normImg.normPts[k]!.x;
    const v = normImg.normPts[k]!.y;
    const X = normPitch.normPts[k]!.x;
    const Y = normPitch.normPts[k]!.y;

    const r1 = [u, v, 1, 0, 0, 0, -X * u, -X * v, -X];
    const r2 = [0, 0, 0, u, v, 1, -Y * u, -Y * v, -Y];

    for (let i = 0; i < 9; i++) {
      for (let j = i; j < 9; j++) {
        const inc = r1[i]! * r1[j]! + r2[i]! * r2[j]!;
        M[i * 9 + j] = M[i * 9 + j]! + inc;
        if (i !== j) M[j * 9 + i] = M[i * 9 + j]!;
      }
    }
  }

  const { eigenvalues, eigenvectors } = jacobiSymmetricEigen(M, 9, 45);
  let minIdx = 0;
  let minVal = eigenvalues[0]!;
  for (let i = 1; i < 9; i++) {
    if (eigenvalues[i]! < minVal) {
      minVal = eigenvalues[i]!;
      minIdx = i;
    }
  }

  const hVec: number[] = [];
  for (let r = 0; r < 9; r++) {
    const v = eigenvectors[r * 9 + minIdx]!;
    if (!Number.isFinite(v)) {
      const reason = "Solução SVD produziu coeficientes não finitos.";
      return {
        status: "unavailable",
        homographyImgToPitch: null,
        homographyPitchToImg: null,
        quality: emptyQuality(reason),
        failureReason: reason,
      };
    }
    hVec.push(v);
  }

  const Hnorm: Mat3 = [
    [hVec[0]!, hVec[1]!, hVec[2]!],
    [hVec[3]!, hVec[4]!, hVec[5]!],
    [hVec[6]!, hVec[7]!, hVec[8]!],
  ];

  const cond = computeMatrix3ConditionNumber(Hnorm);
  if (!Number.isFinite(cond) || cond > CALIBRATION_POLICY_CRITERIA.maxConditionNumber) {
    const reason = `Matriz homográfica mal condicionada (cond=${Number.isFinite(cond) ? cond.toFixed(1) : "∞"}). Melhore a distribuição dos pontos.`;
    return {
      status: "unavailable",
      homographyImgToPitch: null,
      homographyPitchToImg: null,
      quality: emptyQuality(reason),
      failureReason: reason,
    };
  }

  // 3. Desnormalizar H = T_pitch^{-1} * H_norm * T_img
  const rawH = mat3Mul(normPitch.Tinv, mat3Mul(Hnorm, normImg.T));
  const signedH = normalizeHomographySign(rawH, imgPts);
  const scaleFactor =
    Math.abs(signedH[2][2]) > 1e-9
      ? Math.abs(signedH[2][2])
      : Math.hypot(
          signedH[0][0],
          signedH[0][1],
          signedH[1][0],
          signedH[1][1],
          signedH[2][0],
          signedH[2][1]
        );
  if (!Number.isFinite(scaleFactor) || scaleFactor < 1e-12) {
    const reason = "Homografia colapsada em escala nula.";
    return {
      status: "unavailable",
      homographyImgToPitch: null,
      homographyPitchToImg: null,
      quality: emptyQuality(reason),
      failureReason: reason,
    };
  }

  const H: Mat3 = [
    [
      signedH[0][0] / scaleFactor,
      signedH[0][1] / scaleFactor,
      signedH[0][2] / scaleFactor,
    ],
    [
      signedH[1][0] / scaleFactor,
      signedH[1][1] / scaleFactor,
      signedH[1][2] / scaleFactor,
    ],
    [
      signedH[2][0] / scaleFactor,
      signedH[2][1] / scaleFactor,
      signedH[2][2] / scaleFactor,
    ],
  ];

  const HinvRaw = invertMat3(H);
  if (!HinvRaw) {
    const reason = "Homografia não invertível (determinante degenerado).";
    return {
      status: "unavailable",
      homographyImgToPitch: null,
      homographyPitchToImg: null,
      quality: emptyQuality(reason),
      failureReason: reason,
    };
  }
  const Hinv = normalizeHomographySign(HinvRaw, pitchPts);

  // 4. Checar inversão de orientação (espelhamento/dobra de horizonte) no centro dos pontos de ajuste
  const cxImg = imgPts.reduce((acc, p) => acc + p.x, 0) / imgPts.length;
  const cyImg = imgPts.reduce((acc, p) => acc + p.y, 0) / imgPts.length;
  const eps = 10;
  const q0 = projectPointHomography(H, { x: cxImg, y: cyImg });
  const qx = projectPointHomography(H, { x: cxImg + eps, y: cyImg });
  const qy = projectPointHomography(H, { x: cxImg, y: cyImg + eps });
  if (!q0.valid || !qx.valid || !qy.valid || !q0.point || !qx.point || !qy.point) {
    const reason =
      "Projeção no centro das referências cruzou o horizonte (denominador negativo ou próximo de zero).";
    return {
      status: "unavailable",
      homographyImgToPitch: null,
      homographyPitchToImg: null,
      quality: emptyQuality(reason),
      failureReason: reason,
    };
  }
  // Jacobiano positivo preserva orientação (x imagem direita -> x campo crescente; y imagem baixo -> y campo crescente)
  const jacDet =
    (qx.point.x - q0.point.x) * (qy.point.y - q0.point.y) -
    (qx.point.y - q0.point.y) * (qy.point.x - q0.point.x);
  if (!Number.isFinite(jacDet) || jacDet <= 1e-8) {
    const reason =
      "Inversão/espelhamento geométrico incoerente detectado. Verifique se os lados esquerdo e direito do campo foram marcados corretamente.";
    return {
      status: "unavailable",
      homographyImgToPitch: null,
      homographyPitchToImg: null,
      quality: emptyQuality(reason),
      failureReason: reason,
    };
  }

  // 5. Avaliar resíduos dos pares de ajuste + teste ida e volta (img -> pitch -> img)
  const fitResiduals: CorrespondenceResidual[] = [];
  let maxRoundtripPx = 0;

  for (const pair of fitPairs) {
    const fwd = projectPointHomography(H, pair.image_px);
    if (!fwd.valid || !fwd.point) {
      const reason = `Ponto de ajuste '${pair.label}' falhou na projeção direta (${fwd.reason ?? "inválido"}).`;
      return {
        status: "unavailable",
        homographyImgToPitch: null,
        homographyPitchToImg: null,
        quality: emptyQuality(reason),
        failureReason: reason,
      };
    }
    const bwd = projectPointHomography(Hinv, fwd.point);
    if (!bwd.valid || !bwd.point) {
      const reason = `Ponto de ajuste '${pair.label}' falhou no teste de ida e volta.`;
      return {
        status: "unavailable",
        homographyImgToPitch: null,
        homographyPitchToImg: null,
        quality: emptyQuality(reason),
        failureReason: reason,
      };
    }
    const errM = Math.hypot(
      fwd.point.x - pair.pitch_m.x,
      fwd.point.y - pair.pitch_m.y
    );
    const rtPx = Math.hypot(
      bwd.point.x - pair.image_px.x,
      bwd.point.y - pair.image_px.y
    );
    if (rtPx > maxRoundtripPx) maxRoundtripPx = rtPx;
    fitResiduals.push({
      correspondence_id: pair.correspondence_id,
      landmark_id: pair.landmark_id,
      label: pair.label,
      role: "fit",
      error_m: Number(errM.toFixed(3)),
      roundtrip_error_px: Number(rtPx.toFixed(3)),
    });
  }

  if (maxRoundtripPx > CALIBRATION_POLICY_CRITERIA.maxRoundtripErrorPx) {
    const reason = `Erro de ida e volta excessivo (${maxRoundtripPx.toFixed(2)} px). Geometria rejeitada.`;
    return {
      status: "unavailable",
      homographyImgToPitch: null,
      homographyPitchToImg: null,
      quality: emptyQuality(reason),
      failureReason: reason,
    };
  }

  const fitErrs = fitResiduals.map((r) => r.error_m);
  const fitMaxM = Math.max(...fitErrs);
  const fitMedM = median(fitErrs);

  if (fitMaxM > CALIBRATION_POLICY_CRITERIA.maxFitResidualM) {
    const reason = `Resíduo de ajuste alto (${fitMaxM.toFixed(2)} m > ${CALIBRATION_POLICY_CRITERIA.maxFitResidualM} m). Revise se há referência trocada.`;
    return {
      status: "unavailable",
      homographyImgToPitch: null,
      homographyPitchToImg: null,
      quality: {
        ...emptyQuality(reason),
        fit_residuals_m: fitResiduals,
        fit_max_error_m: Number(fitMaxM.toFixed(3)),
        fit_median_error_m: fitMedM !== null ? Number(fitMedM.toFixed(3)) : null,
        condition_number: Number(cond.toFixed(2)),
        roundtrip_max_error_px: Number(maxRoundtripPx.toFixed(3)),
      },
      failureReason: reason,
    };
  }

  // 6. Avaliar referências de controle INDEPENDENTES (excluídas do cálculo DLT/SVD!)
  const controlResiduals: CorrespondenceResidual[] = [];
  let controlProjectionFailed = false;
  for (const ctrl of controlPairs) {
    const fwd = projectPointHomography(H, ctrl.image_px);
    if (!fwd.valid || !fwd.point) {
      controlProjectionFailed = true;
      break;
    }
    const bwd = projectPointHomography(Hinv, ctrl.pitch_m);
    const rtPx =
      bwd.valid && bwd.point
        ? Math.hypot(
            bwd.point.x - ctrl.image_px.x,
            bwd.point.y - ctrl.image_px.y
          )
        : 999;
    const errM = Math.hypot(
      fwd.point.x - ctrl.pitch_m.x,
      fwd.point.y - ctrl.pitch_m.y
    );
    controlResiduals.push({
      correspondence_id: ctrl.correspondence_id,
      landmark_id: ctrl.landmark_id,
      label: ctrl.label,
      role: "control",
      error_m: Number(errM.toFixed(3)),
      roundtrip_error_px: Number(rtPx.toFixed(3)),
    });
  }

  const ctrlErrs = controlResiduals.map((r) => r.error_m);
  const ctrlMaxM = ctrlErrs.length > 0 ? Math.max(...ctrlErrs) : null;
  const ctrlMedM = median(ctrlErrs);

  // Controles precisam estar bem distribuídos (distância máxima entre controles >= minControlSpreadM)
  let maxCtrlSpread = 0;
  for (let i = 0; i < controlPairs.length; i++) {
    for (let j = i + 1; j < controlPairs.length; j++) {
      const d = Math.hypot(
        controlPairs[i]!.pitch_m.x - controlPairs[j]!.pitch_m.x,
        controlPairs[i]!.pitch_m.y - controlPairs[j]!.pitch_m.y
      );
      if (d > maxCtrlSpread) maxCtrlSpread = d;
    }
  }
  const controlWellDistributed =
    controlPairs.length >= CALIBRATION_POLICY_CRITERIA.minIndependentControlPairs &&
    maxCtrlSpread >= CALIBRATION_POLICY_CRITERIA.minControlSpreadM;

  // 7. Decisão final entre `valid` (metros liberados) e `degraded` (prévia estimada sem metros)
  let metricBlockReason: string | null = null;
  if (!visualOverlayConfirmed) {
    metricBlockReason =
      "Confirme visualmente a sobreposição das linhas do campo sobre o vídeo antes de liberar medidas.";
  } else if (!scaleConfirmedByUser) {
    metricBlockReason =
      "Escala real (modelo 105 × 68 m) não confirmada: projeção liberada apenas como estimativa sem medições em metros.";
  } else if (controlProjectionFailed) {
    metricBlockReason =
      "Uma referência de controle independente falhou na projeção; medições em metros bloqueadas.";
  } else if (
    controlPairs.length < CALIBRATION_POLICY_CRITERIA.minIndependentControlPairs
  ) {
    metricBlockReason = `Adicione ao menos ${CALIBRATION_POLICY_CRITERIA.minIndependentControlPairs} referências de controle independentes (excluídas do ajuste) para liberar medições em metros. Quatro pares de ajuste não comprovam precisão métrica.`;
  } else if (!controlWellDistributed) {
    metricBlockReason = `As referências de controle independentes estão muito próximas entre si (dispersão < ${CALIBRATION_POLICY_CRITERIA.minControlSpreadM} m). Distribua controles em regiões distintas do campo.`;
  } else if (
    ctrlMaxM === null ||
    ctrlMaxM > CALIBRATION_POLICY_CRITERIA.maxControlIndividualErrorM
  ) {
    metricBlockReason = `Controle independente excedeu o limite conservador de ${CALIBRATION_POLICY_CRITERIA.maxControlIndividualErrorM} m (máximo medido: ${ctrlMaxM?.toFixed(2) ?? "—"} m). Medições em metros bloqueadas.`;
  }

  const status: CalibrationStatus = metricBlockReason === null ? "valid" : "degraded";

  return {
    status,
    homographyImgToPitch: H,
    homographyPitchToImg: Hinv,
    quality: {
      fit_pair_count: fitPairs.length,
      control_pair_count: controlPairs.length,
      fit_residuals_m: fitResiduals,
      fit_max_error_m: Number(fitMaxM.toFixed(3)),
      fit_median_error_m: fitMedM !== null ? Number(fitMedM.toFixed(3)) : null,
      control_residuals_m: controlResiduals,
      control_max_error_m: ctrlMaxM !== null ? Number(ctrlMaxM.toFixed(3)) : null,
      control_median_error_m:
        ctrlMedM !== null ? Number(ctrlMedM.toFixed(3)) : null,
      control_well_distributed: controlWellDistributed,
      condition_number: Number(cond.toFixed(2)),
      roundtrip_max_error_px: Number(maxRoundtripPx.toFixed(3)),
      support_bounds_m: computeSupportBoundsMeters(correspondences),
      scale_confirmed_by_user: scaleConfirmedByUser,
      visual_overlay_confirmed: visualOverlayConfirmed,
      pitch_model_note: `Modelo de referência ${pitch.length_m} × ${pitch.width_m} m; dimensões reais do gramado só são assumidas mediante confirmação.`,
      metric_eligibility_reason: metricBlockReason,
    },
    failureReason: null,
  };
}

/**
 * Gera segmentos das linhas oficiais do gramado (105 × 68 m) reprojetados em
 * coordenadas normalizadas [0..1] da imagem útil para verificação visual sobre o vídeo.
 */
export function generateReprojectedPitchLines(params: {
  homographyPitchToImg: HomographyMatrix;
  videoWidth: number;
  videoHeight: number;
  pitch?: PitchSpec;
}): Array<Array<{ x: number; y: number }>> {
  const {
    homographyPitchToImg,
    videoWidth,
    videoHeight,
    pitch = DEFAULT_REFERENCE_PITCH,
  } = params;
  const L = pitch.length_m;
  const W = pitch.width_m;
  const halfX = L / 2;
  const halfY = W / 2;

  const sampleSegment = (a: Point2D, b: Point2D, steps = 16): Point2D[] => {
    const out: Point2D[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
    return out;
  };

  const sampleCircle = (
    cx: number,
    cy: number,
    r: number,
    steps = 40,
    startAng = 0,
    endAng = Math.PI * 2
  ): Point2D[] => {
    const out: Point2D[] = [];
    for (let i = 0; i <= steps; i++) {
      const a = startAng + (endAng - startAng) * (i / steps);
      out.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }
    return out;
  };

  const arcAngle = Math.atan2(PENALTY_ARC_DY, 5.5);

  const pitchPolylines: Point2D[][] = [
    // Retângulo externo
    sampleSegment({ x: 0, y: 0 }, { x: L, y: 0 }, 24),
    sampleSegment({ x: 0, y: W }, { x: L, y: W }, 24),
    sampleSegment({ x: 0, y: 0 }, { x: 0, y: W }, 16),
    sampleSegment({ x: L, y: 0 }, { x: L, y: W }, 16),
    // Linha central e círculo central
    sampleSegment({ x: halfX, y: 0 }, { x: halfX, y: W }, 16),
    sampleCircle(halfX, halfY, 9.15, 44),
    // Grande área esquerda
    sampleSegment({ x: 0, y: 13.84 }, { x: 16.5, y: 13.84 }, 10),
    sampleSegment({ x: 16.5, y: 13.84 }, { x: 16.5, y: 54.16 }, 14),
    sampleSegment({ x: 16.5, y: 54.16 }, { x: 0, y: 54.16 }, 10),
    // Pequena área esquerda
    sampleSegment({ x: 0, y: 24.84 }, { x: 5.5, y: 24.84 }, 6),
    sampleSegment({ x: 5.5, y: 24.84 }, { x: 5.5, y: 43.16 }, 8),
    sampleSegment({ x: 5.5, y: 43.16 }, { x: 0, y: 43.16 }, 6),
    // Meia-lua esquerda
    sampleCircle(11.0, halfY, 9.15, 18, -arcAngle, arcAngle),
    // Grande área direita
    sampleSegment({ x: L, y: 13.84 }, { x: L - 16.5, y: 13.84 }, 10),
    sampleSegment({ x: L - 16.5, y: 13.84 }, { x: L - 16.5, y: 54.16 }, 14),
    sampleSegment({ x: L - 16.5, y: 54.16 }, { x: L, y: 54.16 }, 10),
    // Pequena área direita
    sampleSegment({ x: L, y: 24.84 }, { x: L - 5.5, y: 24.84 }, 6),
    sampleSegment({ x: L - 5.5, y: 24.84 }, { x: L - 5.5, y: 43.16 }, 8),
    sampleSegment({ x: L - 5.5, y: 43.16 }, { x: L, y: 43.16 }, 6),
    // Meia-lua direita
    sampleCircle(L - 11.0, halfY, 9.15, 18, Math.PI - arcAngle, Math.PI + arcAngle),
  ];

  const projected: Array<Array<{ x: number; y: number }>> = [];
  for (const poly of pitchPolylines) {
    let segment: Array<{ x: number; y: number }> = [];
    for (const pt of poly) {
      const res = projectPointHomography(homographyPitchToImg, pt);
      if (res.valid && res.point) {
        const nx = res.point.x / Math.max(1, videoWidth);
        const ny = res.point.y / Math.max(1, videoHeight);
        // Descarta extremos absurdos fora de [-0.5, 1.5] para manter overlay limpo
        if (nx >= -0.5 && nx <= 1.5 && ny >= -0.5 && ny <= 1.5) {
          segment.push({ x: nx, y: ny });
          continue;
        }
      }
      if (segment.length >= 2) {
        projected.push(segment);
      }
      segment = [];
    }
    if (segment.length >= 2) {
      projected.push(segment);
    }
  }
  return projected;
}
