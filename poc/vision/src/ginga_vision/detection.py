"""Etapa 0.2 — Módulo de detecção de jogadores e bola (RF-DETR e YOLOX ONNX)."""

from __future__ import annotations

import time
from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

import cv2
import numpy as np
import onnxruntime as ort
import supervision as sv

# Classes normalizadas internamente no GINGA Vision
CLASS_PERSON = 0
CLASS_BALL = 1

# COCO-80 (YOLOX ONNX) vs COCO-91 (RF-DETR)
COCO80_PERSON_ID = 0
COCO80_BALL_ID = 32
COCO91_PERSON_ID = 1
COCO91_BALL_ID = 37


@dataclass(slots=True)
class DetectionResult:
    """Resultado normalizado de detecção por frame."""

    xyxy: np.ndarray  # shape (N, 4), float32, pixels da imagem original
    confidence: np.ndarray  # shape (N,), float32
    class_id: np.ndarray  # shape (N,), int32 (0=person, 1=ball)
    inference_ms: float

    def to_supervision(self, class_filter: int | None = None) -> sv.Detections:
        if len(self.xyxy) == 0:
            return sv.Detections.empty()
        if class_filter is not None:
            mask = self.class_id == class_filter
            if not np.any(mask):
                return sv.Detections.empty()
            return sv.Detections(
                xyxy=self.xyxy[mask].astype(np.float32),
                confidence=self.confidence[mask].astype(np.float32),
                class_id=self.class_id[mask].astype(np.int32),
            )
        return sv.Detections(
            xyxy=self.xyxy.astype(np.float32),
            confidence=self.confidence.astype(np.float32),
            class_id=self.class_id.astype(np.int32),
        )


def estimate_pitch_mask(frame_bgr: np.ndarray) -> np.ndarray:
    """Estima a região do gramado (máscara binária uint8 0/255) para filtrar torcida e overlays."""
    h, w = frame_bgr.shape[:2]
    hsv = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2HSV)
    # Faixa ampla de verde de gramado sob iluminação de estádio (noite/dia)
    green = cv2.inRange(hsv, np.array([25, 30, 35], dtype=np.uint8), np.array([90, 255, 255], dtype=np.uint8))

    # Operações morfológicas para fechar linhas brancas e jogadores sobre o gramado
    k_close = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31))
    k_open = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))
    mask = cv2.morphologyEx(green, cv2.MORPH_OPEN, k_open)
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, k_close)

    # Manter o maior contorno (campo principal) e preencher seu fecho convexo
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return np.ones((h, w), dtype=np.uint8) * 255

    largest = max(contours, key=cv2.contourArea)
    if cv2.contourArea(largest) < 0.10 * h * w:
        return np.ones((h, w), dtype=np.uint8) * 255

    hull = cv2.convexHull(largest)
    pitch_mask = np.zeros((h, w), dtype=np.uint8)
    cv2.fillConvexPoly(pitch_mask, hull, 255)

    # Pequena dilatação vertical superior para incluir goleiros/jogadores pisando na linha superior
    k_dil = cv2.getStructuringElement(cv2.MORPH_RECT, (9, 15))
    pitch_mask = cv2.dilate(pitch_mask, k_dil, iterations=1)
    return pitch_mask


def filter_detections_to_pitch(
    result: DetectionResult,
    frame_bgr: np.ndarray,
    pitch_mask: np.ndarray | None = None,
    min_box_height_px: float = 20.0,
    max_box_height_ratio: float = 0.45,
) -> tuple[DetectionResult, int]:
    """Filtra detecções fora da região jogável (arquibancada, placas e overlays).

    Retorna (DetectionResult filtrado, quantidade removida).
    """
    if len(result.xyxy) == 0:
        return result, 0

    h, w = frame_bgr.shape[:2]
    mask = pitch_mask if pitch_mask is not None else estimate_pitch_mask(frame_bgr)
    keep = np.zeros(len(result.xyxy), dtype=bool)

    for i, (box, cid) in enumerate(zip(result.xyxy, result.class_id)):
        x1, y1, x2, y2 = box
        bh = y2 - y1
        bw = x2 - x1
        if cid == CLASS_PERSON:
            if bh < min_box_height_px or bh > max_box_height_ratio * h:
                continue
            if bw > 0.30 * w:
                continue
            # Ponto do pé (base central da bbox) deve tocar o gramado
            fx = int(np.clip((x1 + x2) * 0.5, 0, w - 1))
            fy = int(np.clip(y2 - 2.0, 0, h - 1))
            # Também evitar canto superior esquerdo (placar) e logo inferior
            if mask[fy, fx] > 0:
                keep[i] = True
        elif cid == CLASS_BALL:
            cx = int(np.clip((x1 + x2) * 0.5, 0, w - 1))
            cy = int(np.clip((y1 + y2) * 0.5, 0, h - 1))
            if bh < 60.0 and bw < 60.0 and mask[cy, cx] > 0:
                keep[i] = True

    removed = int(np.sum(~keep))
    filtered = DetectionResult(
        xyxy=result.xyxy[keep],
        confidence=result.confidence[keep],
        class_id=result.class_id[keep],
        inference_ms=result.inference_ms,
    )
    return filtered, removed


class BaseDetector(ABC):
    name: str
    variant: str
    backend: str
    license_name: str

    @abstractmethod
    def detect(self, frame_bgr: np.ndarray, conf_threshold: float = 0.35) -> DetectionResult:
        raise NotImplementedError


class YOLOXOnnxDetector(BaseDetector):
    """Detector YOLOX usando pesos oficiais ONNX da Megvii (Apache-2.0)."""

    def __init__(
        self,
        model_path: Path,
        variant: str = "yolox_s",
        provider: Literal["auto", "cpu", "coreml"] = "cpu",
        nms_iou_threshold: float = 0.45,
        include_ball: bool = True,
    ) -> None:
        self.model_path = Path(model_path)
        if not self.model_path.exists():
            raise FileNotFoundError(f"Pesos YOLOX ONNX não encontrados em: {self.model_path}")

        self.name = "YOLOX"
        self.variant = variant
        self.license_name = "Apache-2.0 (código e pesos oficiais Megvii)"
        self.nms_iou_threshold = nms_iou_threshold
        self.include_ball = include_ball

        avail = ort.get_available_providers()
        if provider == "coreml" and "CoreMLExecutionProvider" in avail:
            providers = ["CoreMLExecutionProvider", "CPUExecutionProvider"]
        elif provider == "auto" and "CoreMLExecutionProvider" in avail:
            providers = ["CoreMLExecutionProvider", "CPUExecutionProvider"]
        else:
            providers = ["CPUExecutionProvider"]

        sess_opts = ort.SessionOptions()
        sess_opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        self.session = ort.InferenceSession(str(self.model_path), sess_options=sess_opts, providers=providers)
        self.backend = f"onnxruntime:{self.session.get_providers()[0]}"
        inp = self.session.get_inputs()[0]
        self.input_name = inp.name
        self.input_h = int(inp.shape[2])
        self.input_w = int(inp.shape[3])
        self._grids, self._expanded_strides = self._build_grids((self.input_h, self.input_w))

    @staticmethod
    def _build_grids(img_size: tuple[int, int], strides: tuple[int, ...] = (8, 16, 32)) -> tuple[np.ndarray, np.ndarray]:
        grids = []
        expanded_strides = []
        for s in strides:
            hs = img_size[0] // s
            ws = img_size[1] // s
            xv, yv = np.meshgrid(np.arange(ws), np.arange(hs))
            grid = np.stack((xv, yv), axis=2).reshape(1, -1, 2)
            grids.append(grid)
            expanded_strides.append(np.full((*grid.shape[:2], 1), s, dtype=np.float32))
        return np.concatenate(grids, axis=1).astype(np.float32), np.concatenate(expanded_strides, axis=1).astype(np.float32)

    def _preprocess(self, frame_bgr: np.ndarray) -> tuple[np.ndarray, float]:
        h, w = frame_bgr.shape[:2]
        ratio = min(self.input_h / h, self.input_w / w)
        new_w = int(round(w * ratio))
        new_h = int(round(h * ratio))
        resized = cv2.resize(frame_bgr, (new_w, new_h), interpolation=cv2.INTER_LINEAR)
        padded = np.full((self.input_h, self.input_w, 3), 114, dtype=np.uint8)
        padded[:new_h, :new_w] = resized
        # YOLOX ONNX oficial usa BGR float32 0..255 em formato NCHW
        blob = np.ascontiguousarray(padded.transpose(2, 0, 1)[None, ...], dtype=np.float32)
        return blob, ratio

    def detect(self, frame_bgr: np.ndarray, conf_threshold: float = 0.35) -> DetectionResult:
        h, w = frame_bgr.shape[:2]
        t0 = time.perf_counter()
        blob, ratio = self._preprocess(frame_bgr)
        outputs = self.session.run(None, {self.input_name: blob})[0]
        dt_ms = (time.perf_counter() - t0) * 1000.0

        preds = outputs[0].copy()  # (8400, 85)
        preds[:, :2] = (preds[:, :2] + self._grids[0]) * self._expanded_strides[0]
        preds[:, 2:4] = np.exp(preds[:, 2:4]) * self._expanded_strides[0]

        boxes_cxcywh = preds[:, :4]
        obj_conf = preds[:, 4:5]
        cls_scores = preds[:, 5:] * obj_conf

        target_map = {COCO80_PERSON_ID: CLASS_PERSON}
        if self.include_ball:
            target_map[COCO80_BALL_ID] = CLASS_BALL

        all_xyxy: list[np.ndarray] = []
        all_conf: list[np.ndarray] = []
        all_cls: list[np.ndarray] = []

        for coco_cid, norm_cid in target_map.items():
            scores = cls_scores[:, coco_cid]
            keep = scores >= conf_threshold
            if not np.any(keep):
                continue

            sub_boxes = boxes_cxcywh[keep]
            sub_scores = scores[keep]

            x1 = np.clip((sub_boxes[:, 0] - sub_boxes[:, 2] * 0.5) / ratio, 0, w)
            y1 = np.clip((sub_boxes[:, 1] - sub_boxes[:, 3] * 0.5) / ratio, 0, h)
            x2 = np.clip((sub_boxes[:, 0] + sub_boxes[:, 2] * 0.5) / ratio, 0, w)
            y2 = np.clip((sub_boxes[:, 1] + sub_boxes[:, 3] * 0.5) / ratio, 0, h)

            bboxes_xywh = [[float(bx1), float(by1), float(bx2 - bx1), float(by2 - by1)] for bx1, by1, bx2, by2 in zip(x1, y1, x2, y2)]
            indices = cv2.dnn.NMSBoxes(bboxes_xywh, sub_scores.tolist(), conf_threshold, self.nms_iou_threshold)
            if len(indices) == 0:
                continue
            idx = np.array(indices).reshape(-1)
            xyxy = np.stack([x1[idx], y1[idx], x2[idx], y2[idx]], axis=1).astype(np.float32)
            all_xyxy.append(xyxy)
            all_conf.append(sub_scores[idx].astype(np.float32))
            all_cls.append(np.full(len(idx), norm_cid, dtype=np.int32))

        if not all_xyxy:
            return DetectionResult(
                xyxy=np.zeros((0, 4), dtype=np.float32),
                confidence=np.zeros((0,), dtype=np.float32),
                class_id=np.zeros((0,), dtype=np.int32),
                inference_ms=dt_ms,
            )

        return DetectionResult(
            xyxy=np.concatenate(all_xyxy, axis=0),
            confidence=np.concatenate(all_conf, axis=0),
            class_id=np.concatenate(all_cls, axis=0),
            inference_ms=dt_ms,
        )


class RFDETRDetector(BaseDetector):
    """Detector RF-DETR usando exclusivamente variantes Apache-2.0 (Nano / Small)."""

    ALLOWED_VARIANTS = ("nano", "small")

    def __init__(
        self,
        variant: Literal["nano", "small"] = "nano",
        weights_dir: Path = Path("data/models"),
        device: Literal["auto", "mps", "cpu"] = "auto",
        include_ball: bool = True,
    ) -> None:
        if variant not in self.ALLOWED_VARIANTS:
            raise ValueError(
                f"Variante RF-DETR '{variant}' não permitida na Fase 0. Use apenas {self.ALLOWED_VARIANTS} (Apache-2.0)."
            )

        import rfdetr
        import torch

        if device == "auto":
            resolved_device = "mps" if (getattr(torch.backends, "mps", None) and torch.backends.mps.is_available()) else "cpu"
        else:
            resolved_device = device

        weights_dir = Path(weights_dir)
        weights_dir.mkdir(parents=True, exist_ok=True)
        weight_file = weights_dir / f"rf-detr-{variant}.pth"

        cls_map = {
            "nano": rfdetr.RFDETRNano,
            "small": rfdetr.RFDETRSmall,
        }
        self.model = cls_map[variant](pretrain_weights=str(weight_file), device=resolved_device)
        self.name = "RF-DETR"
        self.variant = f"rf-detr-{variant}"
        self.backend = f"torch:{resolved_device}"
        self.license_name = "Apache-2.0 (código e pesos Nano/Small)"
        self.include_ball = include_ball

    def detect(self, frame_bgr: np.ndarray, conf_threshold: float = 0.35) -> DetectionResult:
        rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
        t0 = time.perf_counter()
        sv_det = self.model.predict(rgb, threshold=conf_threshold)
        dt_ms = (time.perf_counter() - t0) * 1000.0

        if sv_det is None or len(sv_det) == 0:
            return DetectionResult(
                xyxy=np.zeros((0, 4), dtype=np.float32),
                confidence=np.zeros((0,), dtype=np.float32),
                class_id=np.zeros((0,), dtype=np.int32),
                inference_ms=dt_ms,
            )

        raw_cid = np.asarray(sv_det.class_id, dtype=np.int32)
        raw_xyxy = np.asarray(sv_det.xyxy, dtype=np.float32)
        raw_conf = np.asarray(sv_det.confidence, dtype=np.float32)

        keep_mask = raw_cid == COCO91_PERSON_ID
        if self.include_ball:
            keep_mask = keep_mask | (raw_cid == COCO91_BALL_ID)

        if not np.any(keep_mask):
            return DetectionResult(
                xyxy=np.zeros((0, 4), dtype=np.float32),
                confidence=np.zeros((0,), dtype=np.float32),
                class_id=np.zeros((0,), dtype=np.int32),
                inference_ms=dt_ms,
            )

        filtered_raw_cid = raw_cid[keep_mask]
        norm_cid = np.where(filtered_raw_cid == COCO91_PERSON_ID, CLASS_PERSON, CLASS_BALL).astype(np.int32)
        return DetectionResult(
            xyxy=raw_xyxy[keep_mask],
            confidence=raw_conf[keep_mask],
            class_id=norm_cid,
            inference_ms=dt_ms,
        )
