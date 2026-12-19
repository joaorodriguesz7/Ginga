"""Etapa 0.3 — Rastreamento temporal (ByteTrack) e classificação de equipes por uniforme."""

from __future__ import annotations

from collections import Counter, defaultdict
from dataclasses import dataclass, field
from typing import Any

import cv2
import numpy as np
import supervision as sv
from trackers import ByteTrackTracker

from ginga_vision.contracts import (
    BBoxPx,
    EntityRole,
    ManualCorrectionRecord,
    MissingObservation,
    Point2D,
    TeamDefinition,
    TeamId,
    TeamSource,
)
from ginga_vision.detection import CLASS_PERSON, DetectionResult


@dataclass(slots=True)
class RawTrackedEntity:
    """Entidade rastreada em um frame antes da resolução final de equipe/calibração."""

    frame_index: int
    timestamp_ms: float
    track_id: str
    bbox_xyxy: tuple[float, float, float, float]
    foot_xy: tuple[float, float]
    detection_confidence: float
    torso_lab: np.ndarray | None  # shape (3,) float32 em escala OpenCV LAB [0..255]
    torso_valid_pixels: int


@dataclass
class TrackDiagnostics:
    total_unique_tracks: int
    total_observations: int
    mean_track_length_frames: float
    median_track_length_frames: float
    short_tracks_under_10_frames: int
    suspected_jump_events: int
    suspected_jumps_detail: list[dict[str, Any]] = field(default_factory=list)


def estimate_grass_hsv_median(frame_bgr: np.ndarray) -> np.ndarray:
    """Estima a cor mediana HSV do gramado neste frame para subtração adaptativa."""
    small = cv2.resize(frame_bgr, (320, 180), interpolation=cv2.INTER_AREA)
    hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV)
    mask = cv2.inRange(hsv, np.array([25, 35, 40], dtype=np.uint8), np.array([88, 255, 255], dtype=np.uint8))
    pixels = hsv[mask > 0]
    if len(pixels) < 50:
        return np.array([45.0, 120.0, 130.0], dtype=np.float32)
    return np.median(pixels, axis=0).astype(np.float32)


def extract_torso_lab_signature(
    frame_bgr: np.ndarray,
    bbox_xyxy: tuple[float, float, float, float],
    grass_hsv: np.ndarray,
) -> tuple[np.ndarray | None, int]:
    """Extrai assinatura de cor CIELAB do torso (camisa) removendo pixels do gramado."""
    h_img, w_img = frame_bgr.shape[:2]
    x1, y1, x2, y2 = bbox_xyxy
    bw = x2 - x1
    bh = y2 - y1
    if bw < 8 or bh < 16:
        return None, 0

    # Janela central do torso (evita cabeça, fundo lateral e pernas/calção)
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
    # Converter de escala OpenCV (L:0..255, a/b:0..255 centrados em 128) para CIELAB aproximado
    l_star = fg_lab[:, 0] * (100.0 / 255.0)
    a_star = fg_lab[:, 1] - 128.0
    b_star = fg_lab[:, 2] - 128.0
    sig = np.array([np.median(l_star), np.median(a_star), np.median(b_star)], dtype=np.float32)
    return sig, valid_pixels


def _kmeans_2_deterministic(points: np.ndarray, max_iter: int = 50) -> tuple[np.ndarray, np.ndarray]:
    """K-Means determinístico para k=2 sem dependência de scikit-learn."""
    if len(points) < 2:
        raise ValueError("São necessários pelo menos 2 pontos para clustering k=2.")

    # Inicialização determinística nos dois pontos mais distantes entre si (farthest pair aprox.)
    mean_pt = np.mean(points, axis=0)
    d_mean = np.linalg.norm(points - mean_pt, axis=1)
    c0_idx = int(np.argmax(d_mean))
    d_c0 = np.linalg.norm(points - points[c0_idx], axis=1)
    c1_idx = int(np.argmax(d_c0))
    centroids = np.stack([points[c0_idx].copy(), points[c1_idx].copy()], axis=0)

    labels = np.zeros(len(points), dtype=np.int32)
    for _ in range(max_iter):
        dists = np.linalg.norm(points[:, None, :] - centroids[None, :, :], axis=2)
        new_labels = np.argmin(dists, axis=1).astype(np.int32)
        if np.array_equal(new_labels, labels) and _ > 0:
            break
        labels = new_labels
        for k in (0, 1):
            pts_k = points[labels == k]
            if len(pts_k) > 0:
                centroids[k] = np.mean(pts_k, axis=0)

    # Ordenação determinística dos centróides por crominância/b* (e depois L*) para reprodutibilidade
    if centroids[0][2] > centroids[1][2] or (
        abs(centroids[0][2] - centroids[1][2]) < 1.0 and centroids[0][0] > centroids[1][0]
    ):
        centroids = centroids[::-1].copy()
        labels = 1 - labels

    return centroids, labels


def _lab_to_hex(lab_vec: np.ndarray) -> str:
    l_cv = float(np.clip(lab_vec[0] * 255.0 / 100.0, 0, 255))
    a_cv = float(np.clip(lab_vec[1] + 128.0, 0, 255))
    b_cv = float(np.clip(lab_vec[2] + 128.0, 0, 255))
    pixel_lab = np.uint8([[[round(l_cv), round(a_cv), round(b_cv)]]])
    bgr = cv2.cvtColor(pixel_lab, cv2.COLOR_LAB2BGR)[0, 0]
    return f"#{int(bgr[2]):02X}{int(bgr[1]):02X}{int(bgr[0]):02X}"


class ByteTrackPlayerTracker:
    """Wrapper de rastreamento temporal persistente com roboflow/trackers ByteTrack e diagnóstico."""

    def __init__(
        self,
        frame_rate: int = 30,
        track_activation_threshold: float = 0.45,
        high_conf_det_threshold: float = 0.50,
        lost_track_buffer: int = 45,
        minimum_iou_threshold: float = 0.15,
        minimum_consecutive_frames: int = 1,
        missing_report_horizon: int = 30,
        jump_threshold_px: float = 130.0,
    ) -> None:
        self.tracker = ByteTrackTracker(
            lost_track_buffer=lost_track_buffer,
            frame_rate=float(frame_rate),
            track_activation_threshold=track_activation_threshold,
            minimum_consecutive_frames=minimum_consecutive_frames,
            minimum_iou_threshold=minimum_iou_threshold,
            high_conf_det_threshold=high_conf_det_threshold,
        )
        self.missing_report_horizon = missing_report_horizon
        self.jump_threshold_px = jump_threshold_px
        self._id_map: dict[int, str] = {}
        self._next_anon_id = 1
        self._last_seen_frame: dict[str, int] = {}
        self._last_foot_xy: dict[str, tuple[float, float]] = {}
        self._track_lengths: Counter[str] = Counter()
        self._suspected_jumps: list[dict[str, Any]] = []

    def _to_anon_id(self, raw_tracker_id: int) -> str:
        if raw_tracker_id not in self._id_map:
            self._id_map[raw_tracker_id] = f"trk_{self._next_anon_id:03d}"
            self._next_anon_id += 1
        return self._id_map[raw_tracker_id]

    def update(
        self,
        frame_index: int,
        timestamp_ms: float,
        frame_bgr: np.ndarray,
        detections: DetectionResult,
    ) -> tuple[list[RawTrackedEntity], list[MissingObservation]]:
        sv_persons = detections.to_supervision(class_filter=CLASS_PERSON)
        tracked = self.tracker.update(sv_persons)

        grass_hsv = estimate_grass_hsv_median(frame_bgr)
        entities: list[RawTrackedEntity] = []
        seen_now: set[str] = set()

        if tracked.tracker_id is not None and len(tracked) > 0:
            for i in range(len(tracked)):
                raw_tid_val = tracked.tracker_id[i]
                if raw_tid_val is None or int(raw_tid_val) < 0:
                    continue
                raw_tid = int(raw_tid_val)
                tid = self._to_anon_id(raw_tid)
                x1, y1, x2, y2 = [float(v) for v in tracked.xyxy[i]]
                conf = float(tracked.confidence[i]) if tracked.confidence is not None else 0.0
                fx = (x1 + x2) * 0.5
                fy = y2
                torso_lab, valid_px = extract_torso_lab_signature(frame_bgr, (x1, y1, x2, y2), grass_hsv)

                # Monitorar saltos espaciais suspeitos em frames consecutivos (proxy de risco de ID switch)
                if tid in self._last_seen_frame and self._last_seen_frame[tid] == frame_index - 1:
                    prev_fx, prev_fy = self._last_foot_xy[tid]
                    dist_px = float(np.hypot(fx - prev_fx, fy - prev_fy))
                    if dist_px > self.jump_threshold_px:
                        self._suspected_jumps.append(
                            {
                                "frame_index": frame_index,
                                "track_id": tid,
                                "displacement_px": round(dist_px, 1),
                            }
                        )

                self._last_seen_frame[tid] = frame_index
                self._last_foot_xy[tid] = (fx, fy)
                self._track_lengths[tid] += 1
                seen_now.add(tid)

                entities.append(
                    RawTrackedEntity(
                        frame_index=frame_index,
                        timestamp_ms=timestamp_ms,
                        track_id=tid,
                        bbox_xyxy=(x1, y1, x2, y2),
                        foot_xy=(fx, fy),
                        detection_confidence=conf,
                        torso_lab=torso_lab,
                        torso_valid_pixels=valid_px,
                    )
                )

        # Registrar explicitamente tracks ativos recentemente que estão ausentes neste frame
        missing: list[MissingObservation] = []
        for tid, last_f in sorted(self._last_seen_frame.items()):
            if tid in seen_now:
                continue
            gap = frame_index - last_f
            if 1 <= gap <= self.missing_report_horizon:
                missing.append(
                    MissingObservation(
                        track_id=tid,
                        last_seen_frame=last_f,
                        frames_missing=gap,
                        reason="out_of_frame_or_occluded",
                    )
                )

        return entities, missing

    def diagnostics(self) -> TrackDiagnostics:
        lengths = list(self._track_lengths.values())
        if not lengths:
            return TrackDiagnostics(0, 0, 0.0, 0.0, 0, 0, [])
        arr = np.array(lengths, dtype=np.float64)
        return TrackDiagnostics(
            total_unique_tracks=len(lengths),
            total_observations=int(np.sum(arr)),
            mean_track_length_frames=round(float(np.mean(arr)), 2),
            median_track_length_frames=round(float(np.median(arr)), 2),
            short_tracks_under_10_frames=int(np.sum(arr < 10)),
            suspected_jump_events=len(self._suspected_jumps),
            suspected_jumps_detail=self._suspected_jumps[:50],
        )


@dataclass
class TeamAssignment:
    team_id: TeamId
    role: EntityRole
    confidence: float
    source: TeamSource


class UniformTeamClassifier:
    """Classificador de equipes baseado em assinaturas CIELAB do torso com suporte a unknown e override manual."""

    VERSION = "uniform-cielab-kmeans-v1.0"

    def __init__(
        self,
        min_cluster_separation_de: float = 18.0,
        ambiguity_ratio_threshold: float = 0.78,
        outlier_de_threshold: float = 34.0,
        dark_referee_l_max: float = 38.0,
        dark_referee_chroma_max: float = 18.0,
    ) -> None:
        self.min_cluster_separation_de = min_cluster_separation_de
        self.ambiguity_ratio_threshold = ambiguity_ratio_threshold
        self.outlier_de_threshold = outlier_de_threshold
        self.dark_referee_l_max = dark_referee_l_max
        self.dark_referee_chroma_max = dark_referee_chroma_max

    def fit_and_assign(
        self,
        all_frames_entities: list[list[RawTrackedEntity]],
        manual_overrides: dict[str, TeamId] | None = None,
    ) -> tuple[dict[str, TeamAssignment], list[TeamDefinition], list[ManualCorrectionRecord]]:
        manual_overrides = manual_overrides or {}

        # 1. Agregar assinatura mediana CIELAB por track_id (muito mais estável que frame isolado)
        track_samples: dict[str, list[np.ndarray]] = defaultdict(list)
        all_track_ids: set[str] = set()
        for frame_entities in all_frames_entities:
            for ent in frame_entities:
                all_track_ids.add(ent.track_id)
                if ent.torso_lab is not None and ent.torso_valid_pixels >= 16:
                    track_samples[ent.track_id].append(ent.torso_lab)

        track_medians: dict[str, np.ndarray] = {}
        for tid, samples in track_samples.items():
            if len(samples) >= 2:
                track_medians[tid] = np.median(np.stack(samples, axis=0), axis=0).astype(np.float32)

        # 2. Separar potenciais árbitros de uniforme preto/muito escuro antes do K-Means de jogadores de linha
        pre_referees: set[str] = set()
        outfield_tids: list[str] = []
        outfield_labs: list[np.ndarray] = []

        for tid, lab in track_medians.items():
            chroma = float(np.hypot(lab[1], lab[2]))
            if lab[0] <= self.dark_referee_l_max and chroma <= self.dark_referee_chroma_max:
                pre_referees.add(tid)
            else:
                outfield_tids.append(tid)
                outfield_labs.append(lab)

        # Se quase todo mundo parecer escuro (ex.: um time de uniforme preto), desfaz pré-filtro de árbitro
        if len(pre_referees) > max(2, int(0.18 * max(1, len(track_medians)))):
            for tid in pre_referees:
                outfield_tids.append(tid)
                outfield_labs.append(track_medians[tid])
            pre_referees.clear()

        assignments: dict[str, TeamAssignment] = {}
        team_defs: list[TeamDefinition] = []

        if len(outfield_labs) < 4:
            for tid in all_track_ids:
                assignments[tid] = TeamAssignment("unknown", "unknown", 0.0, "unknown")
        else:
            pts = np.stack(outfield_labs, axis=0)
            # Filtrar outliers isolados (ex.: goleiro com uniforme único) antes de estimar os 2 clusters de equipes:
            # jogadores de linha possuem múltiplos companheiros próximos em CIELAB (k-NN pequeno).
            if len(pts) >= 5:
                pw = np.linalg.norm(pts[:, None, :] - pts[None, :, :], axis=2)
                pw_sorted = np.sort(pw, axis=1)
                k_nn = min(2, len(pts) - 1)
                knn_dist = pw_sorted[:, k_nn]
                dense_mask = knn_dist <= self.outlier_de_threshold
            else:
                dense_mask = np.ones(len(pts), dtype=bool)

            cluster_pts = pts[dense_mask] if int(np.sum(dense_mask)) >= 4 else pts
            centroids_init, labels_init = _kmeans_2_deterministic(cluster_pts)
            d_init = np.linalg.norm(cluster_pts - centroids_init[labels_init], axis=1)
            inlier_mask = d_init <= self.outlier_de_threshold

            # Refinar centróides só com jogadores de linha coerentes
            if int(np.sum(inlier_mask)) >= 4 and len(set(labels_init[inlier_mask].tolist())) == 2:
                centroids, _ = _kmeans_2_deterministic(cluster_pts[inlier_mask])
            else:
                centroids = centroids_init

            sep_de = float(np.linalg.norm(centroids[0] - centroids[1]))

            if sep_de < self.min_cluster_separation_de:
                for tid in all_track_ids:
                    assignments[tid] = TeamAssignment("unknown", "unknown", 0.0, "unknown")
            else:
                team_counts: Counter[TeamId] = Counter()
                for tid in all_track_ids:
                    if tid in pre_referees:
                        assignments[tid] = TeamAssignment("referee", "referee", 0.85, "auto")
                        team_counts["referee"] += 1
                        continue
                    if tid not in track_medians:
                        assignments[tid] = TeamAssignment("unknown", "unknown", 0.0, "unknown")
                        team_counts["unknown"] += 1
                        continue

                    lab = track_medians[tid]
                    d0 = float(np.linalg.norm(lab - centroids[0]))
                    d1 = float(np.linalg.norm(lab - centroids[1]))
                    d_min = min(d0, d1)
                    d_max = max(d0, d1)

                    if d_min > self.outlier_de_threshold:
                        # Provável goleiro ou árbitro com uniforme distinto das duas equipes principais
                        assignments[tid] = TeamAssignment("goalkeeper", "goalkeeper", 0.72, "auto")
                        team_counts["goalkeeper"] += 1
                        continue

                    ratio = d_min / max(d_max, 1e-5)
                    if ratio > self.ambiguity_ratio_threshold:
                        assignments[tid] = TeamAssignment("unknown", "player", round(1.0 - ratio, 3), "unknown")
                        team_counts["unknown"] += 1
                        continue

                    chosen: TeamId = "team_a" if d0 <= d1 else "team_b"
                    conf = float(np.clip(1.0 - ratio, 0.0, 1.0))
                    assignments[tid] = TeamAssignment(chosen, "player", round(conf, 3), "auto")
                    team_counts[chosen] += 1

                team_defs = [
                    TeamDefinition(
                        team_id="team_a",
                        label="Equipe A (auto)",
                        display_color_hex=_lab_to_hex(centroids[0]),
                        source="auto_clustered",
                        sample_count=team_counts["team_a"],
                    ),
                    TeamDefinition(
                        team_id="team_b",
                        label="Equipe B (auto)",
                        display_color_hex=_lab_to_hex(centroids[1]),
                        source="auto_clustered",
                        sample_count=team_counts["team_b"],
                    ),
                    TeamDefinition(
                        team_id="referee",
                        label="Arbitragem",
                        display_color_hex="#F59E0B",
                        source="system_default",
                        sample_count=team_counts["referee"],
                    ),
                    TeamDefinition(
                        team_id="goalkeeper",
                        label="Goleiro / Uniforme distinto",
                        display_color_hex="#EF4444",
                        source="system_default",
                        sample_count=team_counts["goalkeeper"],
                    ),
                    TeamDefinition(
                        team_id="unknown",
                        label="Desconhecido",
                        display_color_hex="#94A3B8",
                        source="system_default",
                        sample_count=team_counts["unknown"],
                    ),
                ]

        # 3. Aplicar correções manuais explícitas e auditáveis
        correction_records: list[ManualCorrectionRecord] = []
        for tid, forced_team in manual_overrides.items():
            role: EntityRole = (
                "referee"
                if forced_team == "referee"
                else "goalkeeper"
                if forced_team == "goalkeeper"
                else "unknown"
                if forced_team == "unknown"
                else "player"
            )
            assignments[tid] = TeamAssignment(
                team_id=forced_team,
                role=role,
                confidence=1.0,
                source="manual_override",
            )
            correction_records.append(
                ManualCorrectionRecord(
                    target_type="team",
                    track_id=tid,
                    applied_value={"team_id": forced_team, "role": role},
                    note="Correção manual de equipe aplicada na revisão tática.",
                )
            )

        if not team_defs:
            team_defs = [
                TeamDefinition(team_id="team_a", label="Equipe A", display_color_hex="#3B82F6"),
                TeamDefinition(team_id="team_b", label="Equipe B", display_color_hex="#E2E8F0"),
                TeamDefinition(team_id="referee", label="Arbitragem", display_color_hex="#F59E0B"),
                TeamDefinition(team_id="goalkeeper", label="Goleiro", display_color_hex="#EF4444"),
                TeamDefinition(team_id="unknown", label="Desconhecido", display_color_hex="#94A3B8"),
            ]

        return assignments, team_defs, correction_records
