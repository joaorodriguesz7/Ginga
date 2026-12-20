"""Detector de jogadores RF-DETR Small (Apache-2.0) com carregamento sob demanda.

Características:
- Zero dependência em runtime de `poc/`.
- Carregamento preguiçoso: pesos não são carregados na inicialização do servidor HTTP.
- Nunca baixa pesos automaticamente sem consentimento: se o arquivo local estiver
  ausente, sinaliza `weights_present=False` para o health reportar estado `degraded`.
- Usa Apple Silicon MPS quando disponível, com fallback transparente para CPU.
- Libera cache MPS após inferências para respeitar o teto de 8 GiB no Apple M1.
"""

from __future__ import annotations

import os
import threading
import time
from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal

import cv2
import numpy as np

CLASS_PERSON = 0
COCO91_PERSON_ID = 1


@dataclass(slots=True)
class DetectionBatch:
    """Resultado normalizado de detecção de pessoas em um quadro."""

    xyxy: np.ndarray  # shape (N, 4), float32, pixels originais
    confidence: np.ndarray  # shape (N,), float32
    class_id: np.ndarray  # shape (N,), int32 (0=person)
    inference_ms: float
    backend_used: str


def estimate_pitch_mask(frame_bgr: np.ndarray) -> np.ndarray:
    """Estima máscara binária do gramado (0/255) para filtrar arquibancada e placar."""
    h, w = frame_bgr.shape[:2]
    hsv = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2HSV)
    green = cv2.inRange(
        hsv,
        np.array([25, 30, 35], dtype=np.uint8),
        np.array([90, 255, 255], dtype=np.uint8),
    )

    k_close = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31))
    k_open = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))
    mask = cv2.morphologyEx(green, cv2.MORPH_OPEN, k_open)
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, k_close)

    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return np.ones((h, w), dtype=np.uint8) * 255

    largest = max(contours, key=cv2.contourArea)
    if cv2.contourArea(largest) < 0.10 * h * w:
        return np.ones((h, w), dtype=np.uint8) * 255

    hull = cv2.convexHull(largest)
    pitch_mask = np.zeros((h, w), dtype=np.uint8)
    cv2.fillConvexPoly(pitch_mask, hull, 255)

    k_dil = cv2.getStructuringElement(cv2.MORPH_RECT, (9, 15))
    return cv2.dilate(pitch_mask, k_dil, iterations=1)


def filter_detections_to_pitch(
    batch: DetectionBatch,
    frame_bgr: np.ndarray,
    min_box_height_px: float = 18.0,
    max_box_height_ratio: float = 0.50,
) -> tuple[DetectionBatch, int]:
    """Filtra detecções fora da área jogável (torcida, placas LED e overlays)."""
    if len(batch.xyxy) == 0:
        return batch, 0

    h, w = frame_bgr.shape[:2]
    mask = estimate_pitch_mask(frame_bgr)
    keep = np.zeros(len(batch.xyxy), dtype=bool)

    for i, box in enumerate(batch.xyxy):
        x1, y1, x2, y2 = box
        bh = y2 - y1
        bw = x2 - x1
        if bh < min_box_height_px or bh > max_box_height_ratio * h:
            continue
        if bw <= 2.0 or bw > 0.35 * w:
            continue
        fx = int(np.clip((x1 + x2) * 0.5, 0, w - 1))
        fy = int(np.clip(y2 - 2.0, 0, h - 1))
        if mask[fy, fx] > 0:
            keep[i] = True

    removed = int(np.sum(~keep))
    return (
        DetectionBatch(
            xyxy=batch.xyxy[keep],
            confidence=batch.confidence[keep],
            class_id=batch.class_id[keep],
            inference_ms=batch.inference_ms,
            backend_used=batch.backend_used,
        ),
        removed,
    )


def resolve_default_weights_path() -> Path:
    """Resolve caminho local dos pesos RF-DETR Small sem aceitar caminhos do cliente."""
    env_path = os.environ.get("GINGA_VISION_WEIGHTS_PATH")
    if env_path and env_path.strip():
        return Path(env_path.strip()).expanduser()
    # Raiz padrão do repositório: <repo>/data/models/rf-detr-small.pth
    repo_root = Path(__file__).resolve().parents[4]
    return repo_root / "data" / "models" / "rf-detr-small.pth"


def probe_torch_device() -> Literal["mps", "cpu", "unavailable"]:
    try:
        import torch

        if getattr(torch.backends, "mps", None) and torch.backends.mps.is_available():
            return "mps"
        return "cpu"
    except Exception:
        return "unavailable"


class BasePlayerDetector(ABC):
    detector_name: str
    weights_label: str

    @abstractmethod
    def is_available(self) -> tuple[bool, str | None]:
        """Retorna (disponivel, motivo_degradado_pt_br)."""
        raise NotImplementedError

    @abstractmethod
    def get_device(self) -> Literal["mps", "cpu", "unavailable"]:
        raise NotImplementedError

    @abstractmethod
    def detect(
        self, frame_bgr: np.ndarray, conf_threshold: float = 0.35
    ) -> DetectionBatch:
        raise NotImplementedError

    def release_cache(self) -> None:
        return None


class LazyRFDETRSmallDetector(BasePlayerDetector):
    """Carrega RF-DETR Small (Apache-2.0) sob demanda somente quando os pesos existem localmente."""

    def __init__(
        self,
        weights_path: Path | None = None,
        preferred_device: Literal["auto", "mps", "cpu"] = "auto",
    ) -> None:
        self.weights_path = (
            Path(weights_path) if weights_path is not None else resolve_default_weights_path()
        )
        self.preferred_device = preferred_device
        self.detector_name = "RF-DETR Small (Apache-2.0)"
        self.weights_label = self.weights_path.name
        self._model: Any = None
        self._resolved_device: Literal["mps", "cpu", "unavailable"] | None = None
        self._lock = threading.Lock()

    def get_device(self) -> Literal["mps", "cpu", "unavailable"]:
        if self._resolved_device is not None:
            return self._resolved_device
        if self.preferred_device == "cpu":
            return "cpu"
        probed = probe_torch_device()
        if self.preferred_device == "mps" and probed != "mps":
            return "cpu"
        return probed

    def is_available(self) -> tuple[bool, str | None]:
        device = self.get_device()
        if device == "unavailable":
            return (
                False,
                "PyTorch não está instalado neste ambiente Python. Instale as dependências em services/vision-engine/requirements.txt.",
            )
        if not self.weights_path.is_file() or self.weights_path.stat().st_size < 1024:
            return (
                False,
                f"Pesos locais ausentes ({self.weights_label}). Posicione rf-detr-small.pth em data/models/ ou defina GINGA_VISION_WEIGHTS_PATH.",
            )
        try:
            import rfdetr  # noqa: F401
        except Exception:
            return (
                False,
                "Biblioteca `rfdetr` não instalada neste ambiente Python. Instale services/vision-engine/requirements.txt.",
            )
        return True, None

    def _ensure_loaded(self) -> None:
        with self._lock:
            if self._model is not None:
                return
            ok, reason = self.is_available()
            if not ok:
                raise RuntimeError(reason or "Detector RF-DETR Small indisponível.")
            import rfdetr

            device = self.get_device()
            if device == "unavailable":
                raise RuntimeError("Nenhum backend PyTorch disponível (MPS/CPU).")
            self._resolved_device = device
            self._model = rfdetr.RFDETRSmall(
                pretrain_weights=str(self.weights_path),
                device=device,
            )

    def detect(
        self, frame_bgr: np.ndarray, conf_threshold: float = 0.35
    ) -> DetectionBatch:
        self._ensure_loaded()
        rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
        t0 = time.perf_counter()
        sv_det = self._model.predict(rgb, threshold=conf_threshold)
        dt_ms = (time.perf_counter() - t0) * 1000.0
        backend = f"torch:{self._resolved_device or 'cpu'}"

        if sv_det is None or len(sv_det) == 0:
            return DetectionBatch(
                xyxy=np.zeros((0, 4), dtype=np.float32),
                confidence=np.zeros((0,), dtype=np.float32),
                class_id=np.zeros((0,), dtype=np.int32),
                inference_ms=dt_ms,
                backend_used=backend,
            )

        raw_cid = np.asarray(sv_det.class_id, dtype=np.int32)
        raw_xyxy = np.asarray(sv_det.xyxy, dtype=np.float32)
        raw_conf = np.asarray(sv_det.confidence, dtype=np.float32)
        keep_mask = raw_cid == COCO91_PERSON_ID

        if not np.any(keep_mask):
            return DetectionBatch(
                xyxy=np.zeros((0, 4), dtype=np.float32),
                confidence=np.zeros((0,), dtype=np.float32),
                class_id=np.zeros((0,), dtype=np.int32),
                inference_ms=dt_ms,
                backend_used=backend,
            )

        return DetectionBatch(
            xyxy=raw_xyxy[keep_mask],
            confidence=raw_conf[keep_mask],
            class_id=np.full(int(np.sum(keep_mask)), CLASS_PERSON, dtype=np.int32),
            inference_ms=dt_ms,
            backend_used=backend,
        )

    def release_cache(self) -> None:
        if self._resolved_device == "mps":
            try:
                import torch

                if hasattr(torch, "mps") and hasattr(torch.mps, "empty_cache"):
                    torch.mps.empty_cache()
            except Exception:
                pass
