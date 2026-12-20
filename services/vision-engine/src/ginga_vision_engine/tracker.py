"""Rastreamento ByteTrack por trecho, classificação CIELAB de uniformes e corte de câmera.

Regras rigorosas de integridade (Fase 5 — Bloco B):
- Aceita `track_id=None` em detecção pontual ou quadro zero até confirmação pelo rastreador.
- Em cortes de câmera, reinicia completamente o rastreador e cria novo `camera_shot_id`
  (nunca propaga identidades através de trocas de plano).
- Nunca estende rastros através de oclusões ou ausências (`missing_observations` explícito).
- Nunca afirma identidade nominal de jogador nem coordenadas métricas (`position_pitch_m=None`,
  `position_source="unavailable"`).
- Leitura incremental quadro a quadro com verificação contínua de cancelamento.
"""

from __future__ import annotations

import threading
import time
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

import cv2
import numpy as np

from ginga_vision_engine.contracts import (
    AssistedDetection2D,
    BBoxPx,
    CameraCutEvent,
    DetectMomentResponse,
    EntityRole,
    FrameTimingPrecision,
    MissingObservation,
    Point2D,
    TeamId,
    TeamSource,
    TrackSegmentFrame,
    TrackSegmentResponse,
)
from ginga_vision_engine.detector import (
    BasePlayerDetector,
    DetectionBatch,
    filter_detections_to_pitch,
)
from ginga_vision_engine.security import (
    MAX_SEGMENT_DURATION_S,
    validate_frame_dimensions,
)


def estimate_grass_hsv_median(frame_bgr: np.ndarray) -> np.ndarray:
    small = cv2.resize(frame_bgr, (320, 180), interpolation=cv2.INTER_AREA)
    hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV)
    mask = cv2.inRange(
        hsv,
        np.array([25, 35, 40], dtype=np.uint8),
        np.array([88, 255, 255], dtype=np.uint8),
    )
    pixels = hsv[mask > 0]
    if len(pixels) < 50:
        return np.array([45.0, 120.0, 130.0], dtype=np.float32)
    return np.median(pixels, axis=0).astype(np.float32)


def extract_torso_lab_signature(
    frame_bgr: np.ndarray,
    bbox_xyxy: tuple[float, float, float, float],
    grass_hsv: np.ndarray,
) -> tuple[np.ndarray | None, int]:
    """Extrai assinatura mediana CIELAB do torso (camisa) removendo pixels de gramado."""
    h_img, w_img = frame_bgr.shape[:2]
    x1, y1, x2, y2 = bbox_xyxy
    bw = x2 - x1
    bh = y2 - y1
    if bw < 8 or bh < 16:
        return None, 0

    tx1 = int(np.clip(x1 + 0.24 * bw, 0, w_img - 1))
    tx2 = int(np.clip(x2 - 0.24 * bw, tx1 + 1, w_img))
    ty1 = int(np.clip(y1 + 0.16 * bh, 0, h_img - 1))
    ty2 = int(np.clip(y1 + 0.50 * bh, ty1 + 1, h_img))

    crop_bgr = frame_bgr[ty1:ty2, tx1:tx2]
    if crop_bgr.size == 0:
        return None, 0

    crop_hsv = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2HSV).astype(np.float32)
    dh = np.abs(crop_hsv[:, :, 0] - grass_hsv[0])
    ds = np.abs(crop_hsv[:, :, 1] - grass_hsv[1])
    dv = np.abs(crop_hsv[:, :, 2] - grass_hsv[2])
    is_grass = (dh < 13.0) & (ds < 65.0) & (dv < 65.0) & (crop_hsv[:, :, 1] > 40.0)
    fg_mask = ~is_grass

    valid_pixels = int(np.sum(fg_mask))
    if valid_pixels < 12:
        return None, valid_pixels

    crop_lab = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    fg_lab = crop_lab[fg_mask]
    l_star = fg_lab[:, 0] * (100.0 / 255.0)
    a_star = fg_lab[:, 1] - 128.0
    b_star = fg_lab[:, 2] - 128.0
    sig = np.array(
        [np.median(l_star), np.median(a_star), np.median(b_star)], dtype=np.float32
    )
    return sig, valid_pixels


def _kmeans_2_deterministic(
    points: np.ndarray, max_iter: int = 50
) -> tuple[np.ndarray, np.ndarray]:
    if len(points) < 2:
        raise ValueError("São necessários ao menos 2 pontos para clustering k=2.")

    mean_pt = np.mean(points, axis=0)
    c0_idx = int(np.argmax(np.linalg.norm(points - mean_pt, axis=1)))
    c1_idx = int(np.argmax(np.linalg.norm(points - points[c0_idx], axis=1)))
    centroids = np.stack([points[c0_idx].copy(), points[c1_idx].copy()], axis=0)

    labels = np.zeros(len(points), dtype=np.int32)
    for it in range(max_iter):
        dists = np.linalg.norm(points[:, None, :] - centroids[None, :, :], axis=2)
        new_labels = np.argmin(dists, axis=1).astype(np.int32)
        if np.array_equal(new_labels, labels) and it > 0:
            break
        labels = new_labels
        for k in (0, 1):
            pts_k = points[labels == k]
            if len(pts_k) > 0:
                centroids[k] = np.mean(pts_k, axis=0)

    if centroids[0][2] > centroids[1][2] or (
        abs(centroids[0][2] - centroids[1][2]) < 1.0
        and centroids[0][0] > centroids[1][0]
    ):
        centroids = centroids[::-1].copy()
        labels = 1 - labels

    return centroids, labels


@dataclass(slots=True)
class TeamSuggestion:
    team_id: TeamId
    role: EntityRole
    confidence: float
    source: TeamSource


def classify_lab_signatures(
    key_to_lab: dict[str, np.ndarray | None],
    min_cluster_separation_de: float = 18.0,
    ambiguity_ratio_threshold: float = 0.78,
    outlier_de_threshold: float = 34.0,
    dark_referee_l_max: float = 38.0,
    dark_referee_chroma_max: float = 18.0,
) -> dict[str, TeamSuggestion]:
    """Classifica assinaturas CIELAB em `team_a`, `team_b`, `goalkeeper`, `referee` ou `unknown`."""
    all_keys = list(key_to_lab.keys())
    valid_map: dict[str, np.ndarray] = {
        k: v for k, v in key_to_lab.items() if v is not None
    }

    pre_referees: set[str] = set()
    outfield_keys: list[str] = []
    outfield_labs: list[np.ndarray] = []

    for k, lab in valid_map.items():
        chroma = float(np.hypot(lab[1], lab[2]))
        if lab[0] <= dark_referee_l_max and chroma <= dark_referee_chroma_max:
            pre_referees.add(k)
        else:
            outfield_keys.append(k)
            outfield_labs.append(lab)

    if len(pre_referees) > max(2, int(0.18 * max(1, len(valid_map)))):
        for k in pre_referees:
            outfield_keys.append(k)
            outfield_labs.append(valid_map[k])
        pre_referees.clear()

    out: dict[str, TeamSuggestion] = {}
    if len(outfield_labs) < 4:
        for k in all_keys:
            out[k] = TeamSuggestion("unknown", "player", 0.0, "unknown")
        return out

    pts = np.stack(outfield_labs, axis=0)
    if len(pts) >= 5:
        pw = np.linalg.norm(pts[:, None, :] - pts[None, :, :], axis=2)
        pw_sorted = np.sort(pw, axis=1)
        k_nn = min(2, len(pts) - 1)
        dense_mask = pw_sorted[:, k_nn] <= outlier_de_threshold
    else:
        dense_mask = np.ones(len(pts), dtype=bool)

    cluster_pts = pts[dense_mask] if int(np.sum(dense_mask)) >= 4 else pts
    centroids_init, labels_init = _kmeans_2_deterministic(cluster_pts)
    d_init = np.linalg.norm(cluster_pts - centroids_init[labels_init], axis=1)
    inlier_mask = d_init <= outlier_de_threshold

    if int(np.sum(inlier_mask)) >= 4 and len(set(labels_init[inlier_mask].tolist())) == 2:
        centroids, _ = _kmeans_2_deterministic(cluster_pts[inlier_mask])
    else:
        centroids = centroids_init

    sep_de = float(np.linalg.norm(centroids[0] - centroids[1]))
    if sep_de < min_cluster_separation_de:
        for k in all_keys:
            out[k] = TeamSuggestion("unknown", "player", 0.0, "unknown")
        return out

    for k in all_keys:
        if k in pre_referees:
            out[k] = TeamSuggestion("referee", "referee", 0.85, "auto")
            continue
        lab = valid_map.get(k)
        if lab is None:
            out[k] = TeamSuggestion("unknown", "player", 0.0, "unknown")
            continue

        d0 = float(np.linalg.norm(lab - centroids[0]))
        d1 = float(np.linalg.norm(lab - centroids[1]))
        d_min = min(d0, d1)
        d_max = max(d0, d1)

        if d_min > outlier_de_threshold:
            out[k] = TeamSuggestion("goalkeeper", "goalkeeper", 0.72, "auto")
            continue

        ratio = d_min / max(d_max, 1e-5)
        if ratio > ambiguity_ratio_threshold:
            out[k] = TeamSuggestion(
                "unknown", "player", round(max(0.0, 1.0 - ratio), 3), "unknown"
            )
            continue

        chosen: TeamId = "team_a" if d0 <= d1 else "team_b"
        conf = float(np.clip(1.0 - ratio, 0.0, 1.0))
        out[k] = TeamSuggestion(chosen, "player", round(conf, 3), "auto")

    return out


class SceneCutDetector:
    """Detector de cortes de câmera 4x4 HSV + MAD (mesmo princípio validado na Fase 0)."""

    def __init__(
        self,
        grid_corr_threshold: float = 0.90,
        mad_threshold: float = 18.0,
    ) -> None:
        self.grid_corr_threshold = grid_corr_threshold
        self.mad_threshold = mad_threshold
        self._prev_small: np.ndarray | None = None
        self._prev_hists: list[np.ndarray] | None = None

    @staticmethod
    def _compute_grid_hists(small_bgr: np.ndarray) -> list[np.ndarray]:
        hsv = cv2.cvtColor(small_bgr, cv2.COLOR_BGR2HSV)
        h, w = hsv.shape[:2]
        gh, gw = max(1, h // 4), max(1, w // 4)
        hists: list[np.ndarray] = []
        for gy in range(4):
            for gx in range(4):
                patch = hsv[gy * gh : (gy + 1) * gh, gx * gw : (gx + 1) * gw]
                hist = cv2.calcHist([patch], [0, 1], None, [16, 8], [0, 180, 0, 256])
                cv2.normalize(hist, hist)
                hists.append(hist)
        return hists

    def check(self, frame_bgr: np.ndarray) -> bool:
        small = cv2.resize(frame_bgr, (160, 90), interpolation=cv2.INTER_AREA)
        hists = self._compute_grid_hists(small)
        if self._prev_small is None or self._prev_hists is None:
            self._prev_small = small
            self._prev_hists = hists
            return False

        corrs = [
            float(cv2.compareHist(h1, h2, cv2.HISTCMP_CORREL))
            for h1, h2 in zip(self._prev_hists, hists)
        ]
        grid_corr_med = float(np.median(corrs))
        mad = float(
            np.mean(np.abs(small.astype(np.float32) - self._prev_small.astype(np.float32)))
        )

        self._prev_small = small
        self._prev_hists = hists
        return (grid_corr_med < self.grid_corr_threshold) or (mad > self.mad_threshold)


def _clamp_bbox(
    xyxy: tuple[float, float, float, float], width: int, height: int
) -> BBoxPx | None:
    x1 = float(np.clip(xyxy[0], 0.0, float(width - 1)))
    y1 = float(np.clip(xyxy[1], 0.0, float(height - 1)))
    x2 = float(np.clip(xyxy[2], 0.0, float(width)))
    y2 = float(np.clip(xyxy[3], 0.0, float(height)))
    if x2 <= x1 + 1.0 or y2 <= y1 + 1.0:
        return None
    return BBoxPx(x1=round(x1, 1), y1=round(y1, 1), x2=round(x2, 1), y2=round(y2, 1))


def process_single_moment(
    *,
    job_id: str,
    clip_id: str,
    camera_shot_id: str,
    moment_id: str,
    timestamp_ms: float,
    frame_index: int | None,
    timing_precision: FrameTimingPrecision,
    frame_bgr: np.ndarray,
    detector: BasePlayerDetector,
    conf_threshold: float = 0.35,
) -> DetectMomentResponse:
    """Executa detecção pontual 2D em um único momento congelado (sem métricas 3D)."""
    h, w = frame_bgr.shape[:2]
    dims_ok, dims_err = validate_frame_dimensions(w, h)
    if not dims_ok:
        raise ValueError(dims_err or "Dimensões do quadro inválidas.")

    raw_batch = detector.detect(frame_bgr, conf_threshold=conf_threshold)
    filtered_batch, removed_count = filter_detections_to_pitch(raw_batch, frame_bgr)
    grass_hsv = estimate_grass_hsv_median(frame_bgr)

    key_to_lab: dict[str, np.ndarray | None] = {}
    parsed_boxes: list[tuple[str, BBoxPx, float]] = []

    for idx in range(len(filtered_batch.xyxy)):
        bbox = _clamp_bbox(tuple(filtered_batch.xyxy[idx].tolist()), w, h)
        if bbox is None:
            continue
        det_id = f"det_{job_id[-6:]}_{idx + 1:02d}"
        conf = float(np.clip(filtered_batch.confidence[idx], 0.0, 1.0))
        sig, _ = extract_torso_lab_signature(
            frame_bgr, (bbox.x1, bbox.y1, bbox.x2, bbox.y2), grass_hsv
        )
        key_to_lab[det_id] = sig
        parsed_boxes.append((det_id, bbox, conf))

    team_map = classify_lab_signatures(key_to_lab)
    detections: list[AssistedDetection2D] = []

    for det_id, bbox, conf in parsed_boxes:
        t_sugg = team_map.get(det_id, TeamSuggestion("unknown", "player", 0.0, "unknown"))
        detections.append(
            AssistedDetection2D(
                detection_id=det_id,
                track_id=None,  # Detecção pontual de momento único não afirma track temporal
                role=t_sugg.role,
                team_id=t_sugg.team_id,
                team_confidence=t_sugg.confidence,
                team_source=t_sugg.source,
                detection_confidence=round(conf, 3),
                bbox_px=bbox,
                foot_point_px=Point2D(
                    x=round((bbox.x1 + bbox.x2) * 0.5, 1),
                    y=round(bbox.y2, 1),
                ),
                position_pitch_m=None,
                position_source="unavailable",
                availability_reason="uncalibrated_mode1_pixel_only",
                review_status="pending",
                origin="auto_detector",
            )
        )

    warnings: list[str] = []
    if removed_count > 0:
        warnings.append(
            f"{removed_count} detecção(ões) fora do gramado filtradas pela máscara do campo."
        )
    if len(detections) == 0:
        warnings.append(
            "Nenhum jogador visível detectado sobre o gramado neste quadro; adicione manualmente se necessário."
        )
    elif all(d.team_id == "unknown" for d in detections):
        warnings.append(
            "Uniformes ambíguos ou insuficientes neste quadro: equipes mantidas como 'Desconhecida' para revisão manual."
        )

    detector.release_cache()

    return DetectMomentResponse(
        job_id=job_id,
        clip_id=clip_id,
        camera_shot_id=camera_shot_id,
        moment_id=moment_id,
        timestamp_ms=max(0.0, round(timestamp_ms, 1)),
        frame_index=frame_index,
        timing_precision=timing_precision,
        video_width=w,
        video_height=h,
        backend_used=filtered_batch.backend_used,
        inference_ms=round(filtered_batch.inference_ms, 1),
        raw_detections=[d.model_copy(deep=True) for d in detections],
        detections=detections,
        warnings=warnings,
    )


class _ShotByteTrackWrapper:
    """Instância isolada de ByteTrack por plano de câmera (`camera_shot_id`).

    Usa `minimum_consecutive_frames=2` para que o quadro zero de cada plano
    mantenha `track_id=None` até confirmação temporal (sem descartar a detecção!).
    """

    def __init__(self, frame_rate: float, shot_prefix: str) -> None:
        import supervision as sv
        from trackers import ByteTrackTracker

        self._sv = sv
        self._tracker = ByteTrackTracker(
            lost_track_buffer=20,
            frame_rate=max(1.0, frame_rate),
            track_activation_threshold=0.40,
            minimum_consecutive_frames=2,
            minimum_iou_threshold=0.15,
            high_conf_det_threshold=0.45,
        )
        self._shot_prefix = shot_prefix
        self._id_map: dict[int, str] = {}
        self._next_id = 1
        self._last_seen_frame: dict[str, int] = {}

    @property
    def active_track_count(self) -> int:
        return len(self._last_seen_frame)

    def _anon_id(self, raw_id: int) -> str:
        if raw_id not in self._id_map:
            self._id_map[raw_id] = f"{self._shot_prefix}_trk_{self._next_id:03d}"
            self._next_id += 1
        return self._id_map[raw_id]

    def update(
        self,
        frame_index: int,
        is_shot_frame_zero: bool,
        batch: DetectionBatch,
    ) -> tuple[list[tuple[str | None, tuple[float, float, float, float], float]], list[MissingObservation]]:
        """Retorna `(lista de (track_id | None, xyxy, conf), missing_observations)`."""
        sv = self._sv
        if len(batch.xyxy) == 0:
            sv_det = sv.Detections.empty()
        else:
            sv_det = sv.Detections(
                xyxy=batch.xyxy.astype(np.float32),
                confidence=batch.confidence.astype(np.float32),
                class_id=batch.class_id.astype(np.int32),
            )

        tracked = self._tracker.update(sv_det)
        seen_now: set[str] = set()
        results: list[tuple[str | None, tuple[float, float, float, float], float]] = []

        # No quadro zero do plano, nenhuma trilha é presumida confirmada ainda:
        # preservamos todas as caixas observadas com `track_id=None`.
        if is_shot_frame_zero:
            for i in range(len(batch.xyxy)):
                results.append(
                    (
                        None,
                        tuple(float(v) for v in batch.xyxy[i].tolist()),
                        float(np.clip(batch.confidence[i], 0.0, 1.0)),
                    )
                )
            return results, []

        matched_boxes: list[tuple[float, float, float, float]] = []
        if tracked.tracker_id is not None and len(tracked) > 0:
            for i in range(len(tracked)):
                xyxy_t = tuple(float(v) for v in tracked.xyxy[i].tolist())
                conf_t = (
                    float(np.clip(tracked.confidence[i], 0.0, 1.0))
                    if tracked.confidence is not None
                    else 0.0
                )
                raw_tid = tracked.tracker_id[i]
                if raw_tid is None or int(raw_tid) < 0:
                    results.append((None, xyxy_t, conf_t))
                else:
                    tid = self._anon_id(int(raw_tid))
                    self._last_seen_frame[tid] = frame_index
                    seen_now.add(tid)
                    results.append((tid, xyxy_t, conf_t))
                matched_boxes.append(xyxy_t)

        # Se alguma detecção ainda não confirmada foi omitida pelo tracker, preserva com track_id=None
        if len(batch.xyxy) > len(matched_boxes):
            for i in range(len(batch.xyxy)):
                bx = tuple(float(v) for v in batch.xyxy[i].tolist())
                if any(
                    abs(bx[0] - mx[0]) < 6.0 and abs(bx[1] - mx[1]) < 6.0
                    for mx in matched_boxes
                ):
                    continue
                results.append(
                    (
                        None,
                        bx,
                        float(np.clip(batch.confidence[i], 0.0, 1.0)),
                    )
                )

        # Registrar explicitamente ausências sem jamais inventar coordenadas ou estender rastros!
        missing: list[MissingObservation] = []
        for tid, last_f in sorted(self._last_seen_frame.items()):
            if tid in seen_now:
                continue
            gap = frame_index - last_f
            if 1 <= gap <= 15:
                missing.append(
                    MissingObservation(
                        track_id=tid,
                        last_seen_frame=last_f,
                        frames_missing=gap,
                        reason="out_of_frame_or_occluded",
                    )
                )

        return results, missing


def _next_shot_id(current_shot_num: int) -> str:
    return f"shot_{current_shot_num:02d}"


def process_video_segment(
    *,
    job_id: str,
    clip_id: str,
    video_path: Path,
    initial_camera_shot_id: str,
    start_ms: float,
    end_ms: float,
    sample_fps: float,
    detector: BasePlayerDetector,
    cancel_event: threading.Event,
    on_progress: Callable[[float, str], None] | None = None,
    conf_threshold: float = 0.35,
    max_segment_duration_s: float = MAX_SEGMENT_DURATION_S,
) -> TrackSegmentResponse:
    """Processa um trecho delimitado quadro a quadro com memória limitada e cancelamento cooperativo."""
    t_start = time.perf_counter()

    if end_ms <= start_ms:
        raise ValueError("Intervalo do trecho inválido: end_ms deve ser maior que start_ms.")
    seg_dur_s = (end_ms - start_ms) / 1000.0
    if seg_dur_s > max_segment_duration_s:
        raise ValueError(
            f"Trecho de {seg_dur_s:.1f}s excede o limite seguro de {max_segment_duration_s:.0f}s por análise no hardware local."
        )

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise ValueError("Não foi possível abrir o vídeo local com OpenCV.")

    try:
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        native_fps = float(cap.get(cv2.CAP_PROP_FPS) or 0.0)
        if native_fps <= 1.0 or native_fps > 120.0:
            native_fps = 30.0

        dims_ok, dims_err = validate_frame_dimensions(width, height)
        if not dims_ok:
            raise ValueError(dims_err or "Dimensões do vídeo fora do intervalo aceito.")

        safe_sample_fps = float(np.clip(sample_fps, 1.0, min(15.0, native_fps)))
        frame_stride = max(1, int(round(native_fps / safe_sample_fps)))
        effective_fps = native_fps / frame_stride

        start_frame = max(0, int(round((start_ms / 1000.0) * native_fps)))
        end_frame = max(start_frame + 1, int(round((end_ms / 1000.0) * native_fps)))
        total_expected_steps = max(1, ((end_frame - start_frame) // frame_stride) + 1)

        if start_frame > 0:
            cap.set(cv2.CAP_PROP_POS_FRAMES, start_frame)

        cut_detector = SceneCutDetector()
        shot_counter = 1
        current_shot_id = initial_camera_shot_id or _next_shot_id(shot_counter)
        tracker = _ShotByteTrackWrapper(effective_fps, current_shot_id)
        shot_local_step = 0

        camera_cuts: list[CameraCutEvent] = []
        raw_frames_data: list[
            tuple[
                int,
                float,
                str,
                list[tuple[str, str | None, BBoxPx, float, np.ndarray | None]],
                list[MissingObservation],
            ]
        ] = []

        # Amostras CIELAB agrupadas por (camera_shot_id, track_key) para manter independência entre cortes
        shot_lab_samples: dict[str, dict[str, list[np.ndarray]]] = defaultdict(
            lambda: defaultdict(list)
        )

        backend_used = f"torch:{detector.get_device()}"
        current_frame_idx = start_frame
        processed_steps = 0

        while current_frame_idx <= end_frame:
            if cancel_event.is_set():
                raise InterruptedError("Análise de trecho cancelada pelo usuário.")

            ret, frame_bgr = cap.read()
            if not ret or frame_bgr is None:
                break

            if (current_frame_idx - start_frame) % frame_stride == 0:
                ts_ms = round((current_frame_idx / native_fps) * 1000.0, 1)

                # Detectar corte de câmera antes de atualizar rastreamento
                if processed_steps > 0 and cut_detector.check(frame_bgr):
                    prev_shot = current_shot_id
                    reset_count = tracker.active_track_count
                    shot_counter += 1
                    current_shot_id = _next_shot_id(shot_counter)
                    camera_cuts.append(
                        CameraCutEvent(
                            frame_index=current_frame_idx,
                            timestamp_ms=ts_ms,
                            previous_camera_shot_id=prev_shot,
                            new_camera_shot_id=current_shot_id,
                            tracks_reset_count=reset_count,
                        )
                    )
                    # Reinicia completamente o tracker no novo plano (fail-closed)
                    tracker = _ShotByteTrackWrapper(effective_fps, current_shot_id)
                    shot_local_step = 0
                elif processed_steps == 0:
                    cut_detector.check(frame_bgr)

                raw_batch = detector.detect(frame_bgr, conf_threshold=conf_threshold)
                backend_used = raw_batch.backend_used
                filtered_batch, _ = filter_detections_to_pitch(raw_batch, frame_bgr)
                tracked_items, missing_obs = tracker.update(
                    frame_index=current_frame_idx,
                    is_shot_frame_zero=(shot_local_step == 0),
                    batch=filtered_batch,
                )

                grass_hsv = estimate_grass_hsv_median(frame_bgr)
                frame_entries: list[
                    tuple[str, str | None, BBoxPx, float, np.ndarray | None]
                ] = []

                for idx_det, (tid, xyxy, conf) in enumerate(tracked_items):
                    bbox = _clamp_bbox(xyxy, width, height)
                    if bbox is None:
                        continue
                    det_id = f"seg_{job_id[-5:]}_{current_frame_idx}_{idx_det + 1:02d}"
                    sig, valid_px = extract_torso_lab_signature(
                        frame_bgr, (bbox.x1, bbox.y1, bbox.x2, bbox.y2), grass_hsv
                    )
                    key = tid if tid is not None else det_id
                    if sig is not None and valid_px >= 12:
                        shot_lab_samples[current_shot_id][key].append(sig)
                    frame_entries.append((det_id, tid, bbox, conf, sig))

                raw_frames_data.append(
                    (current_frame_idx, ts_ms, current_shot_id, frame_entries, missing_obs)
                )

                processed_steps += 1
                shot_local_step += 1

                if on_progress is not None:
                    pct = min(92.0, (processed_steps / total_expected_steps) * 90.0)
                    on_progress(
                        pct,
                        f"Processando quadro {processed_steps}/{total_expected_steps} ({current_shot_id})...",
                    )

            current_frame_idx += 1

        if cancel_event.is_set():
            raise InterruptedError("Análise de trecho cancelada pelo usuário.")

        # Classificação CIELAB independente por plano de câmera (sem misturar planos pós-corte)
        shot_team_assignments: dict[str, dict[str, TeamSuggestion]] = {}
        for shot_id, key_samples in shot_lab_samples.items():
            medians: dict[str, np.ndarray | None] = {}
            for key, samples in key_samples.items():
                if samples:
                    medians[key] = np.median(np.stack(samples, axis=0), axis=0).astype(
                        np.float32
                    )
                else:
                    medians[key] = None
            shot_team_assignments[shot_id] = classify_lab_signatures(medians)

        frames_out: list[TrackSegmentFrame] = []
        for f_idx, ts_ms, shot_id, entries, missing_obs in raw_frames_data:
            team_map = shot_team_assignments.get(shot_id, {})
            dets_out: list[AssistedDetection2D] = []
            for det_id, tid, bbox, conf, _ in entries:
                key = tid if tid is not None else det_id
                t_sugg = team_map.get(
                    key, TeamSuggestion("unknown", "player", 0.0, "unknown")
                )
                dets_out.append(
                    AssistedDetection2D(
                        detection_id=det_id,
                        track_id=tid,
                        role=t_sugg.role,
                        team_id=t_sugg.team_id,
                        team_confidence=t_sugg.confidence,
                        team_source=t_sugg.source,
                        detection_confidence=round(conf, 3),
                        bbox_px=bbox,
                        foot_point_px=Point2D(
                            x=round((bbox.x1 + bbox.x2) * 0.5, 1),
                            y=round(bbox.y2, 1),
                        ),
                        position_pitch_m=None,
                        position_source="unavailable",
                        availability_reason="uncalibrated_mode1_pixel_only",
                        review_status="pending",
                        origin="auto_detector",
                    )
                )

            frames_out.append(
                TrackSegmentFrame(
                    frame_index=f_idx,
                    timestamp_ms=ts_ms,
                    camera_shot_id=shot_id,
                    detections=dets_out,
                    missing_observations=missing_obs,
                )
            )

        warnings: list[str] = []
        if camera_cuts:
            warnings.append(
                f"{len(camera_cuts)} corte(s) de câmera detectado(s): rastros reiniciados em cada novo plano."
            )
        if not frames_out:
            warnings.append("Nenhum quadro lido dentro do intervalo especificado.")

        detector.release_cache()
        elapsed_ms = (time.perf_counter() - t_start) * 1000.0

        return TrackSegmentResponse(
            job_id=job_id,
            clip_id=clip_id,
            start_ms=round(start_ms, 1),
            end_ms=round(end_ms, 1),
            video_width=width,
            video_height=height,
            backend_used=backend_used,
            processing_ms=round(elapsed_ms, 1),
            camera_cuts=camera_cuts,
            frames=frames_out,
            warnings=warnings,
        )
    finally:
        cap.release()
