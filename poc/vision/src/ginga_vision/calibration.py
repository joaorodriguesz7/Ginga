"""Etapa 0.4 — Calibração espacial (manual de referência, dinâmica por câmera e validação geométrica)."""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import cv2
import numpy as np

from ginga_vision.contracts import (
    CalibrationSegmentSummary,
    CalibrationStatus,
    FrameCalibrationState,
)
from ginga_vision.detection import estimate_pitch_mask

# Pontos canônicos do campo padrão FIFA (105,0 m x 68,0 m)
# Origem: canto superior esquerdo na câmera principal (0, 0)
# x: 0 -> 105 (esquerda -> direita), y: 0 -> 68 (lateral superior -> lateral inferior)
_ARC_DY = float(np.sqrt(9.15**2 - 5.5**2))  # ~7.3125 m

FIFA_PITCH_LANDMARKS_M: dict[str, tuple[float, float]] = {
    "left_top_corner": (0.0, 0.0),
    "left_bottom_corner": (0.0, 68.0),
    "halfway_top_sideline": (52.5, 0.0),
    "halfway_bottom_sideline": (52.5, 68.0),
    "right_top_corner": (105.0, 0.0),
    "right_bottom_corner": (105.0, 68.0),
    "center_spot": (52.5, 34.0),
    "center_circle_top": (52.5, 34.0 - 9.15),
    "center_circle_bottom": (52.5, 34.0 + 9.15),
    "center_circle_left": (52.5 - 9.15, 34.0),
    "center_circle_right": (52.5 + 9.15, 34.0),
    "left_penalty_top_goal_line": (0.0, 13.84),
    "left_penalty_bottom_goal_line": (0.0, 54.16),
    "left_penalty_top_corner": (16.5, 13.84),
    "left_penalty_bottom_corner": (16.5, 54.16),
    "left_goal_area_top_goal_line": (0.0, 24.84),
    "left_goal_area_bottom_goal_line": (0.0, 43.16),
    "left_goal_area_top_corner": (5.5, 24.84),
    "left_goal_area_bottom_corner": (5.5, 43.16),
    "left_penalty_spot": (11.0, 34.0),
    "left_penalty_arc_top": (16.5, 34.0 - _ARC_DY),
    "left_penalty_arc_bottom": (16.5, 34.0 + _ARC_DY),
    "left_penalty_arc_apex": (11.0 + 9.15, 34.0),
    "left_goal_top_post": (0.0, 30.34),
    "left_goal_bottom_post": (0.0, 37.66),
    "right_penalty_top_goal_line": (105.0, 13.84),
    "right_penalty_bottom_goal_line": (105.0, 54.16),
    "right_penalty_top_corner": (88.5, 13.84),
    "right_penalty_bottom_corner": (88.5, 54.16),
    "right_goal_area_top_goal_line": (105.0, 24.84),
    "right_goal_area_bottom_goal_line": (105.0, 43.16),
    "right_goal_area_top_corner": (99.5, 24.84),
    "right_goal_area_bottom_corner": (99.5, 43.16),
    "right_penalty_spot": (94.0, 34.0),
    "right_penalty_arc_top": (88.5, 34.0 - _ARC_DY),
    "right_penalty_arc_bottom": (88.5, 34.0 + _ARC_DY),
    "right_penalty_arc_apex": (94.0 - 9.15, 34.0),
}


@dataclass
class KeyframeAnchor:
    """Âncora manual de calibração para um frame específico."""

    frame_index: int
    image_points_px: np.ndarray  # (N, 2) float64
    pitch_points_m: np.ndarray  # (N, 2) float64
    point_names: list[str] = field(default_factory=list)
    note: str = ""

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "KeyframeAnchor":
        img_pts = []
        pitch_pts = []
        names = []
        for item in data["correspondences"]:
            names.append(item.get("name", ""))
            img_pts.append([float(item["image_px"][0]), float(item["image_px"][1])])
            if "pitch_m" in item and item["pitch_m"] is not None:
                pitch_pts.append([float(item["pitch_m"][0]), float(item["pitch_m"][1])])
            elif item.get("landmark") in FIFA_PITCH_LANDMARKS_M:
                lx, ly = FIFA_PITCH_LANDMARKS_M[item["landmark"]]
                pitch_pts.append([lx, ly])
            else:
                raise ValueError(f"Correspondência sem pitch_m nem landmark válido: {item}")
        return cls(
            frame_index=int(data["frame_index"]),
            image_points_px=np.asarray(img_pts, dtype=np.float64),
            pitch_points_m=np.asarray(pitch_pts, dtype=np.float64),
            point_names=names,
            note=str(data.get("note", "")),
        )


def load_calibration_anchors(config_path: Path) -> list[KeyframeAnchor]:
    payload = json.loads(Path(config_path).read_text(encoding="utf-8"))
    anchors = [KeyframeAnchor.from_dict(a) for a in payload.get("anchors", [])]
    anchors.sort(key=lambda a: a.frame_index)
    return anchors


def project_points(H: np.ndarray, pts_2d: np.ndarray) -> np.ndarray:
    """Projeta pontos 2D (N, 2) usando homografia 3x3."""
    if len(pts_2d) == 0:
        return np.zeros((0, 2), dtype=np.float64)
    pts = np.asarray(pts_2d, dtype=np.float64).reshape(-1, 1, 2)
    out = cv2.perspectiveTransform(pts, H).reshape(-1, 2)
    return out


def compute_manual_homography(
    anchor: KeyframeAnchor,
    ransac_reproj_thresh_m: float = 1.5,
) -> tuple[np.ndarray, dict[str, float]]:
    """Calcula homografia imagem->campo a partir de correspondências manuais de referência."""
    if len(anchor.image_points_px) < 4:
        raise ValueError("São necessários no mínimo 4 pontos não colineares para homografia.")

    H, mask = cv2.findHomography(
        anchor.image_points_px,
        anchor.pitch_points_m,
        method=cv2.RANSAC if len(anchor.image_points_px) > 12 else 0,
        ransacReprojThreshold=ransac_reproj_thresh_m,
    )
    if H is None:
        raise RuntimeError(f"Falha ao estimar homografia manual no frame {anchor.frame_index}.")

    H = H / H[2, 2]
    pred_m = project_points(H, anchor.image_points_px)
    err_m = np.linalg.norm(pred_m - anchor.pitch_points_m, axis=1)

    H_inv = np.linalg.inv(H)
    pred_px = project_points(H_inv, anchor.pitch_points_m)
    err_px = np.linalg.norm(pred_px - anchor.image_points_px, axis=1)

    inliers = int(np.sum(mask)) if mask is not None else len(anchor.image_points_px)
    metrics = {
        "reproj_error_m_mean": float(np.mean(err_m)),
        "reproj_error_m_median": float(np.median(err_m)),
        "reproj_error_m_max": float(np.max(err_m)),
        "reproj_error_px_mean": float(np.mean(err_px)),
        "reproj_error_px_median": float(np.median(err_px)),
        "inlier_count": float(inliers),
        "inlier_ratio": float(inliers / len(anchor.image_points_px)),
    }
    return H, metrics


def build_static_pitch_feature_mask(
    frame_bgr: np.ndarray,
    person_boxes_xyxy: np.ndarray | None = None,
    pitch_mask: np.ndarray | None = None,
) -> np.ndarray:
    """Constrói máscara binária apenas do plano do campo sem jogadores e sem overlays de TV."""
    h, w = frame_bgr.shape[:2]
    mask = (pitch_mask.copy() if pitch_mask is not None else estimate_pitch_mask(frame_bgr))

    # Erodindo ligeiramente para evitar bordas de placas LED publicitárias na linha superior
    k_erode = cv2.getStructuringElement(cv2.MORPH_RECT, (11, 21))
    mask = cv2.erode(mask, k_erode, iterations=1)

    # Mascarar regiões típicas de overlays fixos de transmissão (placar, canal, logo)
    cv2.rectangle(mask, (0, 0), (int(0.22 * w), int(0.22 * h)), 0, -1)  # placar superior esquerdo
    cv2.rectangle(mask, (int(0.76 * w), 0), (w, int(0.18 * h)), 0, -1)  # logo canal superior direito
    cv2.rectangle(mask, (0, int(0.80 * h)), (int(0.18 * w), h), 0, -1)  # logo inferior esquerdo ("ge")
    cv2.rectangle(mask, (0, int(0.95 * h)), (w, h), 0, -1)  # margem inferior extrema

    # Mascarar jogadores detectados (com margem de segurança) para impedir rastreamento de foreground móvel
    if person_boxes_xyxy is not None and len(person_boxes_xyxy) > 0:
        for box in person_boxes_xyxy:
            x1, y1, x2, y2 = [int(round(v)) for v in box]
            pad = 14
            cv2.rectangle(
                mask,
                (max(0, x1 - pad), max(0, y1 - pad)),
                (min(w - 1, x2 + pad), min(h - 1, y2 + pad)),
                0,
                -1,
            )

    return mask


def validate_homography_geometry(
    H_img_to_pitch: np.ndarray,
    frame_width: int,
    frame_height: int,
    prev_center_m: np.ndarray | None = None,
    max_center_jump_m: float = 4.5,
) -> tuple[bool, float, str | None, np.ndarray | None]:
    """Valida se a homografia imagem->campo é fisicamente consistente e não degenerada.

    Retorna: (is_valid, condition_number, failure_reason, center_pitch_m).
    """
    if H_img_to_pitch is None or not np.all(np.isfinite(H_img_to_pitch)):
        return False, float("inf"), "homography_non_finite", None

    # Normalizar coordenadas de imagem para medir condicionamento numérico sem viés de escala (1920x1080)
    T_norm = np.array(
        [
            [2.0 / frame_width, 0.0, -1.0],
            [0.0, 2.0 / frame_height, -1.0],
            [0.0, 0.0, 1.0],
        ],
        dtype=np.float64,
    )
    S_pitch = np.array([[1.0 / 105.0, 0.0, 0.0], [0.0, 1.0 / 68.0, 0.0], [0.0, 0.0, 1.0]], dtype=np.float64)
    H_norm = S_pitch @ H_img_to_pitch @ np.linalg.inv(T_norm)
    svals = np.linalg.svd(H_norm, compute_uv=False)
    cond = float(svals[0] / max(svals[-1], 1e-12))
    if cond > 250.0:
        return False, cond, f"ill_conditioned_homography(cond={cond:.1f})", None

    # Verificar que a região central do campo projeta com orientação positiva e área plausível
    cx, cy = frame_width * 0.5, frame_height * 0.55
    quad_img = np.array(
        [
            [cx - 120.0, cy - 80.0],
            [cx + 120.0, cy - 80.0],
            [cx + 120.0, cy + 80.0],
            [cx - 120.0, cy + 80.0],
        ],
        dtype=np.float64,
    )
    # Checar que nenhum ponto cruza a linha do infinito (w <= 0)
    hom = np.concatenate([quad_img, np.ones((4, 1))], axis=1)
    proj = (H_img_to_pitch @ hom.T).T
    if np.any(proj[:, 2] <= 1e-6):
        return False, cond, "perspective_horizon_inversion", None

    quad_m = proj[:, :2] / proj[:, 2:3]
    # Área orientada (shoelace) deve ser positiva (sem espelhamento) e fisicamente razoável
    x, y = quad_m[:, 0], quad_m[:, 1]
    signed_area = 0.5 * float(np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y))
    if signed_area <= 2.0 or signed_area > 2500.0:
        return False, cond, f"invalid_projected_area({signed_area:.1f}m2)", None

    center_m = project_points(H_img_to_pitch, np.array([[cx, cy]]))[0]
    if not (-20.0 <= center_m[0] <= 125.0 and -20.0 <= center_m[1] <= 88.0):
        return False, cond, f"center_out_of_stadium_bounds({center_m[0]:.1f},{center_m[1]:.1f})", None

    if prev_center_m is not None:
        jump = float(np.linalg.norm(center_m - prev_center_m))
        if jump > max_center_jump_m:
            return False, cond, f"unphysical_camera_jump({jump:.2f}m/frame)", center_m

    return True, cond, None, center_m


class DynamicFieldCalibrator:
    """Calibrador espacial com referência manual, propagação dinâmica por fluxo óptico/features e detecção de cortes."""

    METHOD_NAME = "manual-anchor+clahe-masked-lk-ransac-homography-v1.1"

    def __init__(
        self,
        anchors: list[KeyframeAnchor],
        use_all_anchors: bool = True,
        scene_cut_grid_corr_threshold: float = 0.90,
        scene_cut_mad_threshold: float = 18.0,
        min_inliers_valid: int = 24,
        min_inliers_degraded: int = 12,
        max_reproj_px_valid: float = 2.5,
        max_reproj_px_degraded: float = 5.0,
        drift_degrade_after_frames: int = 75,
    ) -> None:
        if not anchors:
            raise ValueError("DynamicFieldCalibrator requer pelo menos uma âncora manual de referência.")
        self.anchors_by_frame: dict[int, KeyframeAnchor] = {}
        selected = anchors if use_all_anchors else [anchors[0]]
        for anc in selected:
            self.anchors_by_frame[anc.frame_index] = anc

        self.scene_cut_grid_corr_threshold = scene_cut_grid_corr_threshold
        self.scene_cut_mad_threshold = scene_cut_mad_threshold
        self.min_inliers_valid = min_inliers_valid
        self.min_inliers_degraded = min_inliers_degraded
        self.max_reproj_px_valid = max_reproj_px_valid
        self.max_reproj_px_degraded = max_reproj_px_degraded
        self.drift_degrade_after_frames = drift_degrade_after_frames
        self._clahe = cv2.createCLAHE(clipLimit=3.0, tileGridSize=(8, 8))

        self._prev_gray: np.ndarray | None = None
        self._prev_small_bgr: np.ndarray | None = None
        self._prev_grid_hists: list[np.ndarray] | None = None
        self._prev_mask: np.ndarray | None = None
        self._prev_H: np.ndarray | None = None
        self._prev_center_m: np.ndarray | None = None
        self._frames_since_anchor: int = 0
        self._calibration_lost: bool = False

    @staticmethod
    def _compute_grid_hists(small_bgr: np.ndarray) -> list[np.ndarray]:
        hsv = cv2.cvtColor(small_bgr, cv2.COLOR_BGR2HSV)
        h, w = hsv.shape[:2]
        gh, gw = h // 4, w // 4
        hists: list[np.ndarray] = []
        for gy in range(4):
            for gx in range(4):
                patch = hsv[gy * gh : (gy + 1) * gh, gx * gw : (gx + 1) * gw]
                hist = cv2.calcHist([patch], [0, 1], None, [16, 8], [0, 180, 0, 256])
                cv2.normalize(hist, hist)
                hists.append(hist)
        return hists

    def _detect_scene_cut(self, small_bgr: np.ndarray, grid_hists: list[np.ndarray]) -> tuple[bool, float, float]:
        if self._prev_small_bgr is None or self._prev_grid_hists is None:
            return False, 1.0, 0.0
        corrs = [
            float(cv2.compareHist(h1, h2, cv2.HISTCMP_CORREL))
            for h1, h2 in zip(self._prev_grid_hists, grid_hists)
        ]
        grid_corr_med = float(np.median(corrs))
        mad = float(np.mean(np.abs(small_bgr.astype(np.float32) - self._prev_small_bgr.astype(np.float32))))
        is_cut = (grid_corr_med < self.scene_cut_grid_corr_threshold) or (mad > self.scene_cut_mad_threshold)
        return is_cut, grid_corr_med, mad

    @staticmethod
    def _estimate_interframe_homography(
        prev_gray: np.ndarray,
        curr_gray: np.ndarray,
        prev_mask: np.ndarray,
        curr_mask: np.ndarray,
    ) -> tuple[np.ndarray | None, int, float, float]:
        """Estima delta_H (prev -> curr) via fluxo óptico bidirecional Lucas-Kanade + RANSAC.

        Fallback para ORB se Lucas-Kanade não encontrar features suficientes.
        Retorna: (delta_H, inlier_count, inlier_ratio, median_reproj_px).
        """
        pts_prev = cv2.goodFeaturesToTrack(
            prev_gray,
            maxCorners=600,
            qualityLevel=0.004,
            minDistance=12,
            mask=prev_mask,
            blockSize=7,
        )

        src_pts = np.zeros((0, 2), dtype=np.float32)
        dst_pts = np.zeros((0, 2), dtype=np.float32)

        if pts_prev is not None and len(pts_prev) >= 16:
            lk_params = dict(
                winSize=(25, 25),
                maxLevel=4,
                criteria=(cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 30, 0.01),
            )
            pts_curr, st_fwd, _ = cv2.calcOpticalFlowPyrLK(prev_gray, curr_gray, pts_prev, None, **lk_params)
            pts_back, st_bwd, _ = cv2.calcOpticalFlowPyrLK(curr_gray, prev_gray, pts_curr, None, **lk_params)

            if pts_curr is not None and pts_back is not None and st_fwd is not None and st_bwd is not None:
                fb_err = np.linalg.norm(pts_prev - pts_back, axis=2).reshape(-1)
                valid = (st_fwd.reshape(-1) == 1) & (st_bwd.reshape(-1) == 1) & (fb_err < 1.5)
                p0 = pts_prev.reshape(-1, 2)[valid]
                p1 = pts_curr.reshape(-1, 2)[valid]

                # Manter apenas pontos cujo destino também está dentro da máscara do plano do campo
                h, w = curr_mask.shape[:2]
                in_bounds = (p1[:, 0] >= 0) & (p1[:, 0] < w) & (p1[:, 1] >= 0) & (p1[:, 1] < h)
                p0, p1 = p0[in_bounds], p1[in_bounds]
                if len(p1) > 0:
                    on_pitch = curr_mask[p1[:, 1].astype(int), p1[:, 0].astype(int)] > 0
                    src_pts = p0[on_pitch]
                    dst_pts = p1[on_pitch]

        # Fallback com ORB caso fluxo óptico retorne poucos pontos
        if len(src_pts) < 20:
            orb = cv2.ORB_create(nfeatures=800)
            kp1, des1 = orb.detectAndCompute(prev_gray, prev_mask)
            kp2, des2 = orb.detectAndCompute(curr_gray, curr_mask)
            if des1 is not None and des2 is not None and len(kp1) >= 12 and len(kp2) >= 12:
                bf = cv2.BFMatcher(cv2.NORM_HAMMING)
                matches = bf.knnMatch(des1, des2, k=2)
                good = [m for pair in matches if len(pair) == 2 for m, n in [pair] if m.distance < 0.75 * n.distance]
                if len(good) >= 12:
                    src_pts = np.float32([kp1[m.queryIdx].pt for m in good])
                    dst_pts = np.float32([kp2[m.trainIdx].pt for m in good])

        if len(src_pts) < 10:
            return None, 0, 0.0, float("inf")

        dH, mask = cv2.findHomography(src_pts, dst_pts, cv2.USAC_MAGSAC, ransacReprojThreshold=2.5)
        if dH is None or mask is None:
            return None, 0, 0.0, float("inf")

        inlier_mask = mask.reshape(-1).astype(bool)
        inliers = int(np.sum(inlier_mask))
        ratio = float(inliers / max(1, len(src_pts)))
        if inliers < 8:
            return None, inliers, ratio, float("inf")

        pred_dst = project_points(dH, src_pts[inlier_mask])
        reproj_err = float(np.median(np.linalg.norm(pred_dst - dst_pts[inlier_mask], axis=1)))
        return dH, inliers, ratio, reproj_err

    def step(
        self,
        frame_index: int,
        frame_bgr: np.ndarray,
        person_boxes_xyxy: np.ndarray | None = None,
        pitch_mask: np.ndarray | None = None,
    ) -> FrameCalibrationState:
        h, w = frame_bgr.shape[:2]
        gray_raw = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2GRAY)
        gray = self._clahe.apply(gray_raw)
        small_bgr = cv2.resize(frame_bgr, (160, 90), interpolation=cv2.INTER_AREA)
        grid_hists = self._compute_grid_hists(small_bgr)
        static_mask = build_static_pitch_feature_mask(frame_bgr, person_boxes_xyxy=person_boxes_xyxy, pitch_mask=pitch_mask)

        is_cut, hist_corr, frame_mad = self._detect_scene_cut(small_bgr, grid_hists)

        # Caso 1: frame possui âncora manual direta -> calibração de referência ou reancoragem
        if frame_index in self.anchors_by_frame:
            anchor = self.anchors_by_frame[frame_index]
            H, m = compute_manual_homography(anchor)
            is_valid, cond, fail_reason, center_m = validate_homography_geometry(
                H, w, h, prev_center_m=None
            )
            self._prev_gray = gray
            self._prev_small_bgr = small_bgr
            self._prev_grid_hists = grid_hists
            self._prev_mask = static_mask
            if is_valid:
                self._prev_H = H
                self._prev_center_m = center_m
                self._frames_since_anchor = 0
                self._calibration_lost = False
                method = "manual_reference" if frame_index == min(self.anchors_by_frame) else "keyframe_reanchored"
                return FrameCalibrationState(
                    status="valid",
                    method=method,
                    reprojection_error_px=round(m["reproj_error_px_median"], 3),
                    inlier_count=int(m["inlier_count"]),
                    inlier_ratio=round(m["inlier_ratio"], 3),
                    condition_number=round(cond, 2),
                    scene_cut_detected=is_cut,
                    homography_img_to_pitch=H.tolist(),
                    failure_reason=None,
                )
            else:
                self._prev_H = None
                self._prev_center_m = None
                self._calibration_lost = True
                return FrameCalibrationState(
                    status="unavailable",
                    method="none",
                    condition_number=round(cond, 2) if np.isfinite(cond) else None,
                    scene_cut_detected=is_cut,
                    homography_img_to_pitch=None,
                    failure_reason=fail_reason or "invalid_manual_anchor",
                )

        # Caso 2: corte de cena detectado sem nova âncora -> invalidar imediatamente
        if is_cut:
            self._prev_gray = gray
            self._prev_small_bgr = small_bgr
            self._prev_grid_hists = grid_hists
            self._prev_mask = static_mask
            self._prev_H = None
            self._prev_center_m = None
            self._calibration_lost = True
            return FrameCalibrationState(
                status="unavailable",
                method="none",
                scene_cut_detected=True,
                homography_img_to_pitch=None,
                failure_reason=f"scene_cut_detected(grid_corr={hist_corr:.2f},mad={frame_mad:.1f})",
            )

        # Caso 3: calibração já estava perdida ou ainda não inicializada
        if self._calibration_lost or self._prev_H is None or self._prev_gray is None or self._prev_mask is None:
            self._prev_gray = gray
            self._prev_small_bgr = small_bgr
            self._prev_grid_hists = grid_hists
            self._prev_mask = static_mask
            return FrameCalibrationState(
                status="unavailable",
                method="none",
                scene_cut_detected=False,
                homography_img_to_pitch=None,
                failure_reason="awaiting_calibration_anchor",
            )

        # Caso 4: propagação dinâmica frame-a-frame
        dH, inliers, ratio, reproj_px = self._estimate_interframe_homography(
            self._prev_gray, gray, self._prev_mask, static_mask
        )

        self._prev_gray = gray
        self._prev_small_bgr = small_bgr
        self._prev_grid_hists = grid_hists
        self._prev_mask = static_mask

        if dH is None or inliers < self.min_inliers_degraded or reproj_px > self.max_reproj_px_degraded:
            self._prev_H = None
            self._prev_center_m = None
            self._calibration_lost = True
            return FrameCalibrationState(
                status="unavailable",
                method="none",
                reprojection_error_px=round(reproj_px, 3) if np.isfinite(reproj_px) else None,
                inlier_count=inliers,
                inlier_ratio=round(ratio, 3),
                scene_cut_detected=False,
                homography_img_to_pitch=None,
                failure_reason=f"interframe_tracking_failed(inliers={inliers},reproj={reproj_px:.2f}px)",
            )

        try:
            dH_inv = np.linalg.inv(dH)
            H_curr = self._prev_H @ dH_inv
            H_curr = H_curr / H_curr[2, 2]
        except np.linalg.LinAlgError:
            self._prev_H = None
            self._prev_center_m = None
            self._calibration_lost = True
            return FrameCalibrationState(
                status="unavailable",
                method="none",
                inlier_count=inliers,
                inlier_ratio=round(ratio, 3),
                scene_cut_detected=False,
                homography_img_to_pitch=None,
                failure_reason="singular_interframe_homography",
            )

        is_valid, cond, fail_reason, center_m = validate_homography_geometry(
            H_curr, w, h, prev_center_m=self._prev_center_m
        )
        if not is_valid:
            self._prev_H = None
            self._prev_center_m = None
            self._calibration_lost = True
            return FrameCalibrationState(
                status="unavailable",
                method="none",
                reprojection_error_px=round(reproj_px, 3),
                inlier_count=inliers,
                inlier_ratio=round(ratio, 3),
                condition_number=round(cond, 2) if np.isfinite(cond) else None,
                scene_cut_detected=False,
                homography_img_to_pitch=None,
                failure_reason=fail_reason,
            )

        self._prev_H = H_curr
        self._prev_center_m = center_m
        self._frames_since_anchor += 1

        status: CalibrationStatus = "valid"
        warn_reason: str | None = None
        if inliers < self.min_inliers_valid or reproj_px > self.max_reproj_px_valid:
            status = "degraded"
            warn_reason = f"low_inliers_or_reproj(inliers={inliers},reproj={reproj_px:.2f}px)"
        elif self._frames_since_anchor > self.drift_degrade_after_frames:
            status = "degraded"
            warn_reason = f"long_unanchored_propagation({self._frames_since_anchor}_frames)"

        return FrameCalibrationState(
            status=status,
            method="dynamic_homography",
            reprojection_error_px=round(reproj_px, 3),
            inlier_count=inliers,
            inlier_ratio=round(ratio, 3),
            condition_number=round(cond, 2),
            scene_cut_detected=False,
            homography_img_to_pitch=H_curr.tolist(),
            failure_reason=warn_reason,
        )


def summarize_calibration_segments(states: list[FrameCalibrationState]) -> list[CalibrationSegmentSummary]:
    """Agrupa frames contíguos pelo estado de calibração para auditoria e UI."""
    if not states:
        return []
    segments: list[CalibrationSegmentSummary] = []
    start = 0
    cur_status = states[0].status
    cur_reason = states[0].failure_reason

    for idx in range(1, len(states)):
        st = states[idx]
        if st.status != cur_status:
            segments.append(
                CalibrationSegmentSummary(
                    start_frame=start,
                    end_frame=idx - 1,
                    status=cur_status,
                    frame_count=idx - start,
                    reason=cur_reason,
                )
            )
            start = idx
            cur_status = st.status
            cur_reason = st.failure_reason

    segments.append(
        CalibrationSegmentSummary(
            start_frame=start,
            end_frame=len(states) - 1,
            status=cur_status,
            frame_count=len(states) - start,
            reason=cur_reason,
        )
    )
    return segments
