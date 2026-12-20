"""Etapa 0.7 — Motor de benchmark reproduzível (detecção, MOT/IDF1/HOTA, equipes e erro espacial)."""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from typing import Any

import numpy as np
from scipy.optimize import linear_sum_assignment

from ginga_vision.contracts import GingaVisionArtifact


def compute_iou_matrix(boxes_a: np.ndarray, boxes_b: np.ndarray) -> np.ndarray:
    """Calcula matriz IoU (N, M) entre caixas [x1, y1, x2, y2]."""
    if len(boxes_a) == 0 or len(boxes_b) == 0:
        return np.zeros((len(boxes_a), len(boxes_b)), dtype=np.float64)

    ax1, ay1, ax2, ay2 = boxes_a[:, 0:1], boxes_a[:, 1:2], boxes_a[:, 2:3], boxes_a[:, 3:4]
    bx1, by1, bx2, by2 = boxes_b[:, 0][None, :], boxes_b[:, 1][None, :], boxes_b[:, 2][None, :], boxes_b[:, 3][None, :]

    ix1 = np.maximum(ax1, bx1)
    iy1 = np.maximum(ay1, by1)
    ix2 = np.minimum(ax2, bx2)
    iy2 = np.minimum(ay2, by2)

    iw = np.maximum(0.0, ix2 - ix1)
    ih = np.maximum(0.0, iy2 - iy1)
    inter = iw * ih

    area_a = np.maximum(0.0, (ax2 - ax1) * (ay2 - ay1))
    area_b = np.maximum(0.0, (bx2 - bx1) * (by2 - by1))
    union = area_a + area_b - inter
    return np.where(union > 0, inter / union, 0.0)


def match_detections_by_points_or_boxes(
    pred_boxes: np.ndarray,
    gt_items: list[dict[str, Any]],
    iou_threshold: float = 0.45,
    point_radius_px: float = 38.0,
) -> tuple[list[tuple[int, int, float]], list[int], list[int]]:
    """Casa predições com anotações de ground truth (bbox ou ponto de referência no jogador).

    Retorna: (matches[(pred_idx, gt_idx, score)], unmatched_pred, unmatched_gt).
    """
    n_pred = len(pred_boxes)
    n_gt = len(gt_items)
    if n_pred == 0 or n_gt == 0:
        return [], list(range(n_pred)), list(range(n_gt))

    has_boxes = all("bbox_px" in g for g in gt_items)
    if has_boxes:
        gt_boxes = np.asarray([g["bbox_px"] for g in gt_items], dtype=np.float64)
        iou = compute_iou_matrix(pred_boxes, gt_boxes)
        cost = 1.0 - iou
        r_idx, c_idx = linear_sum_assignment(cost)
        matches = []
        matched_p, matched_g = set(), set()
        for r, c in zip(r_idx, c_idx):
            if iou[r, c] >= iou_threshold:
                matches.append((int(r), int(c), float(iou[r, c])))
                matched_p.add(int(r))
                matched_g.add(int(c))
    else:
        # Ground truth por ponto (centro/pé do jogador em pixels)
        # Custo: distância normalizada até a caixa (0 se dentro da bbox, distância euclidiana se fora)
        cost = np.full((n_pred, n_gt), 1e6, dtype=np.float64)
        for pi, box in enumerate(pred_boxes):
            x1, y1, x2, y2 = box
            cx, cy = (x1 + x2) * 0.5, (y1 + y2) * 0.5
            for gi, g in enumerate(gt_items):
                gx, gy = float(g["point_px"][0]), float(g["point_px"][1])
                dx = max(x1 - gx, 0.0, gx - x2)
                dy = max(y1 - gy, 0.0, gy - y2)
                box_dist = float(np.hypot(dx, dy))
                center_dist = float(np.hypot(cx - gx, cy - gy))
                if box_dist <= point_radius_px:
                    cost[pi, gi] = box_dist + 0.15 * center_dist
        r_idx, c_idx = linear_sum_assignment(cost)
        matches = []
        matched_p, matched_g = set(), set()
        for r, c in zip(r_idx, c_idx):
            if cost[r, c] < 1e5:
                sim = float(max(0.0, 1.0 - cost[r, c] / (point_radius_px * 2.0)))
                matches.append((int(r), int(c), sim))
                matched_p.add(int(r))
                matched_g.add(int(c))

    unmatched_p = [i for i in range(n_pred) if i not in matched_p]
    unmatched_g = [j for j in range(n_gt) if j not in matched_g]
    return matches, unmatched_p, unmatched_g


def evaluate_detection_and_teams_against_gt(
    artifact: GingaVisionArtifact,
    gt_frames: dict[int, list[dict[str, Any]]],
    team_label_map: dict[str, str] | None = None,
) -> dict[str, Any]:
    """Avalia precisão/recall de detecção e precisão de equipe sobre frames com ground truth verificado."""
    if not gt_frames:
        return {
            "status": "unverified",
            "reason": "Sem frames de ground truth disponíveis.",
        }

    frames_by_idx = {f.frame_index: f for f in artifact.frames}
    tp = 0
    fp = 0
    fn = 0
    team_correct = 0
    team_eval_total = 0
    team_unknown_count = 0
    per_frame: list[dict[str, Any]] = []

    for f_idx, gt_list in sorted(gt_frames.items()):
        f_obs = frames_by_idx.get(f_idx)
        if f_obs is None:
            continue
        preds = [p for p in f_obs.players if p.bbox_px is not None]
        pred_boxes = (
            np.asarray([[p.bbox_px.x1, p.bbox_px.y1, p.bbox_px.x2, p.bbox_px.y2] for p in preds], dtype=np.float64)
            if preds
            else np.zeros((0, 4), dtype=np.float64)
        )
        matches, unm_p, unm_g = match_detections_by_points_or_boxes(pred_boxes, gt_list)
        tp += len(matches)
        fp += len(unm_p)
        fn += len(unm_g)

        for pi, gi, _ in matches:
            gt_team = gt_list[gi].get("team")
            if gt_team is None:
                continue
            pred_team = preds[pi].team_id
            mapped_pred = (team_label_map or {}).get(pred_team, pred_team)
            team_eval_total += 1
            if pred_team == "unknown":
                team_unknown_count += 1
            if mapped_pred == gt_team:
                team_correct += 1

        per_frame.append(
            {
                "frame_index": f_idx,
                "gt_count": len(gt_list),
                "pred_count": len(preds),
                "tp": len(matches),
                "fp": len(unm_p),
                "fn": len(unm_g),
            }
        )

    precision = tp / max(1, tp + fp)
    recall = tp / max(1, tp + fn)
    f1 = 2 * precision * recall / max(1e-9, precision + recall)
    team_acc = (team_correct / team_eval_total) if team_eval_total > 0 else None

    return {
        "status": "verified_sampled_gt",
        "evaluated_frames": len(per_frame),
        "tp": tp,
        "fp": fp,
        "fn": fn,
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1": round(f1, 4),
        "team_accuracy": round(team_acc, 4) if team_acc is not None else None,
        "team_evaluated_samples": team_eval_total,
        "team_unknown_samples": team_unknown_count,
        "per_frame": per_frame,
    }


def evaluate_tracking_idf1_and_idsw(
    artifact: GingaVisionArtifact,
    gt_tracks_by_frame: dict[int, list[dict[str, Any]]],
) -> dict[str, Any]:
    """Calcula IDF1, ID switches e aproximação HOTA (DetA/AssA) quando há GT com gt_track_id."""
    if not gt_tracks_by_frame:
        return {"status": "unverified", "reason": "Sem anotações temporais multi-frame com gt_track_id."}

    frames_by_idx = {f.frame_index: f for f in artifact.frames}
    gt_counts: dict[str, int] = defaultdict(int)
    pred_counts: dict[str, int] = defaultdict(int)
    co_occ: dict[tuple[str, str], int] = defaultdict(int)

    last_pred_for_gt: dict[str, str] = {}
    id_switches = 0
    total_tp = 0
    total_fp = 0
    total_fn = 0

    for f_idx, gt_list in sorted(gt_tracks_by_frame.items()):
        f_obs = frames_by_idx.get(f_idx)
        if f_obs is None:
            continue
        preds = [p for p in f_obs.players if p.bbox_px is not None]
        pred_boxes = (
            np.asarray([[p.bbox_px.x1, p.bbox_px.y1, p.bbox_px.x2, p.bbox_px.y2] for p in preds], dtype=np.float64)
            if preds
            else np.zeros((0, 4), dtype=np.float64)
        )
        matches, unm_p, unm_g = match_detections_by_points_or_boxes(pred_boxes, gt_list)
        total_tp += len(matches)
        total_fp += len(unm_p)
        total_fn += len(unm_g)

        for g in gt_list:
            gt_counts[str(g["gt_id"])] += 1
        for p in preds:
            pred_counts[p.track_id] += 1

        for pi, gi, _ in matches:
            gt_id = str(gt_list[gi]["gt_id"])
            pr_id = preds[pi].track_id
            co_occ[(gt_id, pr_id)] += 1
            if gt_id in last_pred_for_gt and last_pred_for_gt[gt_id] != pr_id:
                id_switches += 1
            last_pred_for_gt[gt_id] = pr_id

    gt_ids = sorted(gt_counts.keys())
    pr_ids = sorted(pred_counts.keys())
    if not gt_ids or not pr_ids:
        return {"status": "unverified", "reason": "Sem pares GT/predição suficientes."}

    # Atribuição global ótima para IDTP (IDF1)
    mat = np.zeros((len(gt_ids), len(pr_ids)), dtype=np.float64)
    for i, gid in enumerate(gt_ids):
        for j, pid in enumerate(pr_ids):
            mat[i, j] = co_occ.get((gid, pid), 0)

    r_idx, c_idx = linear_sum_assignment(-mat)
    idtp = float(sum(mat[r, c] for r, c in zip(r_idx, c_idx)))
    total_gt_obs = float(sum(gt_counts.values()))
    total_pr_obs = float(sum(pred_counts.values()))
    idf1 = (2.0 * idtp) / max(1e-9, total_gt_obs + total_pr_obs)

    # DetA e AssA (componentes do HOTA para o limiar avaliado)
    det_a = total_tp / max(1e-9, total_tp + total_fp + total_fn)
    ass_scores = []
    for (gid, pid), tpa in co_occ.items():
        fna = gt_counts[gid] - tpa
        fpa = pred_counts[pid] - tpa
        ass_scores.append(tpa / max(1e-9, tpa + fna + fpa))
    ass_a = float(np.mean(ass_scores)) if ass_scores else 0.0
    hota_single_alpha = float(np.sqrt(max(0.0, det_a * ass_a)))

    return {
        "status": "verified_sampled_gt",
        "evaluated_frames": len(gt_tracks_by_frame),
        "idf1": round(idf1, 4),
        "id_switches": int(id_switches),
        "det_a": round(det_a, 4),
        "ass_a": round(ass_a, 4),
        "hota_proxy": round(hota_single_alpha, 4),
        "note": "Métrica calculada sobre amostragem verificada de frames com identidade anotada.",
    }


def evaluate_spatial_error_against_landmarks(
    artifact: GingaVisionArtifact,
    validation_keyframes: list[dict[str, Any]],
) -> dict[str, Any]:
    """Mede erro espacial real (mediana, p90 e máximo em metros) projetando pontos conhecidos do campo."""
    if not validation_keyframes:
        return {"status": "unverified", "reason": "Sem pontos de referência de validação espacial."}

    frames_by_idx = {f.frame_index: f for f in artifact.frames}
    all_errors_m: list[float] = []
    per_keyframe: list[dict[str, Any]] = []

    for kf in validation_keyframes:
        f_idx = int(kf["frame_index"])
        f_obs = frames_by_idx.get(f_idx)
        if f_obs is None or f_obs.calibration.homography_img_to_pitch is None:
            per_keyframe.append(
                {
                    "frame_index": f_idx,
                    "calibration_status": f_obs.calibration.status if f_obs else "missing_frame",
                    "error_m_median": None,
                    "error_m_p90": None,
                }
            )
            continue

        H = np.asarray(f_obs.calibration.homography_img_to_pitch, dtype=np.float64)
        pts_img = np.asarray([c["image_px"] for c in kf["correspondences"]], dtype=np.float64)
        pts_gt = np.asarray([c["pitch_m"] for c in kf["correspondences"]], dtype=np.float64)

        hom = np.concatenate([pts_img, np.ones((len(pts_img), 1))], axis=1)
        proj = (H @ hom.T).T
        pts_pred = proj[:, :2] / proj[:, 2:3]
        errs = np.linalg.norm(pts_pred - pts_gt, axis=1)
        all_errors_m.extend(errs.tolist())

        per_keyframe.append(
            {
                "frame_index": f_idx,
                "calibration_status": f_obs.calibration.status,
                "calibration_method": f_obs.calibration.method,
                "num_points": len(errs),
                "error_m_median": round(float(np.median(errs)), 3),
                "error_m_p90": round(float(np.percentile(errs, 90)), 3),
                "error_m_max": round(float(np.max(errs)), 3),
            }
        )

    if not all_errors_m:
        return {
            "status": "unavailable",
            "reason": "Nenhum keyframe de validação possui homografia ativa.",
            "per_keyframe": per_keyframe,
        }

    arr = np.asarray(all_errors_m, dtype=np.float64)
    return {
        "status": "verified_field_landmarks",
        "num_points_total": len(arr),
        "median_error_m": round(float(np.median(arr)), 3),
        "p90_error_m": round(float(np.percentile(arr, 90)), 3),
        "mean_error_m": round(float(np.mean(arr)), 3),
        "max_error_m": round(float(np.max(arr)), 3),
        "per_keyframe": per_keyframe,
    }


def compute_temporal_coverage(artifact: GingaVisionArtifact) -> dict[str, Any]:
    """Calcula cobertura temporal real de detecção e calibração espacial."""
    total_frames = len(artifact.frames)
    if total_frames == 0:
        return {"total_frames": 0}

    cal_valid = sum(1 for f in artifact.frames if f.calibration.status == "valid")
    cal_degraded = sum(1 for f in artifact.frames if f.calibration.status == "degraded")
    cal_unavail = sum(1 for f in artifact.frames if f.calibration.status == "unavailable")
    frames_with_players = sum(1 for f in artifact.frames if len(f.players) > 0)
    frames_with_projected_players = sum(
        1 for f in artifact.frames if any(p.position_pitch_m is not None for p in f.players)
    )
    frames_with_ball = sum(1 for f in artifact.frames if f.ball is not None)

    return {
        "total_frames": total_frames,
        "calibration_valid_pct": round(100.0 * cal_valid / total_frames, 2),
        "calibration_degraded_pct": round(100.0 * cal_degraded / total_frames, 2),
        "calibration_unavailable_pct": round(100.0 * cal_unavail / total_frames, 2),
        "players_detected_frame_coverage_pct": round(100.0 * frames_with_players / total_frames, 2),
        "players_projected_frame_coverage_pct": round(100.0 * frames_with_projected_players / total_frames, 2),
        "ball_detected_frame_coverage_pct": round(100.0 * frames_with_ball / total_frames, 2),
    }
