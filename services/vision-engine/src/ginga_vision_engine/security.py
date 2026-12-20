"""Políticas locais de segurança, validação de mídia e isolamento de arquivos temporários.

Regras inegociáveis:
- Escuta exclusivamente em `127.0.0.1` (loopback).
- Validação estrita do header `Host` contra DNS rebinding.
- Allowlist exata de `Origin` (nunca `*`).
- Segredo efêmero de sessão validado por `hmac.compare_digest` em `X-Ginga-Session-Token`.
- Nunca ler caminhos arbitrários enviados pelo cliente.
- Nunca logar conteúdo de mídia, caminhos pessoais ou tokens.
- Validar tipo/magic bytes, tamanho, dimensões e duração; limpar arquivos temporários em `finally`.
"""

from __future__ import annotations

import hmac
import os
import secrets
import shutil
import tempfile
from dataclasses import dataclass, field
from pathlib import Path

DEFAULT_HOST = "127.0.0.1"
DEFAULT_PORT = 8765
DEFAULT_ALLOWED_ORIGINS: frozenset[str] = frozenset(
    {
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
    }
)

MAX_IMAGE_BYTES = 16 * 1024 * 1024  # 16 MiB para quadro único (JPEG/PNG)
MAX_CLIP_BYTES = 256 * 1024 * 1024  # 256 MiB para trecho delimitado
MAX_SEGMENT_DURATION_S = 15.0  # Janela máxima por job de rastreamento no M1 8 GiB
MAX_VIDEO_WIDTH = 3840
MAX_VIDEO_HEIGHT = 2160
MIN_VIDEO_WIDTH = 160
MIN_VIDEO_HEIGHT = 120


@dataclass(frozen=True)
class SecurityConfig:
    host: str = DEFAULT_HOST
    port: int = DEFAULT_PORT
    session_token: str = field(default_factory=lambda: secrets.token_urlsafe(24))
    allowed_origins: frozenset[str] = DEFAULT_ALLOWED_ORIGINS
    max_image_bytes: int = MAX_IMAGE_BYTES
    max_clip_bytes: int = MAX_CLIP_BYTES
    max_segment_duration_s: float = MAX_SEGMENT_DURATION_S

    def __post_init__(self) -> None:
        if self.host != "127.0.0.1":
            raise ValueError(
                "O GINGA Vision Engine aceita bind exclusivamente em 127.0.0.1 (loopback local)."
            )
        for origin in self.allowed_origins:
            if "*" in origin or not origin.startswith(("http://", "https://")):
                raise ValueError(
                    f"Origem CORS inválida na allowlist (wildcard proibido): {origin}"
                )
        if len(self.session_token) < 16:
            raise ValueError("Token de sessão local deve ter ao menos 16 caracteres.")


def parse_allowed_origins_env(raw: str | None) -> frozenset[str]:
    if not raw or not raw.strip():
        return DEFAULT_ALLOWED_ORIGINS
    items = {part.strip().rstrip("/") for part in raw.split(",") if part.strip()}
    if not items:
        return DEFAULT_ALLOWED_ORIGINS
    for item in items:
        if "*" in item:
            raise ValueError("Wildcard '*' não é permitido em GINGA_VISION_ALLOWED_ORIGINS.")
    return frozenset(items)


def is_valid_loopback_host_header(host_header: str | None, port: int) -> bool:
    """Impede DNS rebinding exigindo Host estritamente loopback na porta local."""
    if not host_header:
        return False
    cleaned = host_header.strip().lower()
    allowed = {
        f"127.0.0.1:{port}",
        f"localhost:{port}",
        "127.0.0.1",
        "localhost",
    }
    return cleaned in allowed


def validate_origin_header(
    origin_header: str | None, allowed_origins: frozenset[str]
) -> tuple[bool, str | None]:
    """Valida header Origin contra allowlist exata.

    Retorna `(allowed, cors_origin_to_echo)`.
    - Se `Origin` estiver ausente (ex.: cliente local CLI/teste), permite sem ecoar CORS.
    - Se `Origin` estiver presente e constar exatamente na allowlist, permite e ecoa essa origem.
    - Caso contrário, rejeita estritamente (`False, None`).
    """
    if origin_header is None or origin_header.strip() == "":
        return True, None
    normalized = origin_header.strip().rstrip("/")
    if normalized in allowed_origins:
        return True, normalized
    return False, None


def verify_session_token(provided: str | None, expected: str) -> bool:
    if not provided:
        return False
    return hmac.compare_digest(provided.strip(), expected)


def detect_image_magic(data: bytes) -> str | None:
    if len(data) < 12:
        return None
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def detect_video_magic(head: bytes) -> str | None:
    if len(head) < 12:
        return None
    # MP4 / QuickTime MOV: tamanho (4 bytes) + 'ftyp'
    if head[4:8] == b"ftyp":
        return "video/mp4"
    # Matroska / WebM: EBML header
    if head[:4] == b"\x1a\x45\xdf\xa3":
        return "video/webm"
    return None


def validate_frame_dimensions(width: int, height: int) -> tuple[bool, str | None]:
    if width < MIN_VIDEO_WIDTH or height < MIN_VIDEO_HEIGHT:
        return (
            False,
            f"Dimensões muito pequenas ({width}x{height}). Mínimo aceito: {MIN_VIDEO_WIDTH}x{MIN_VIDEO_HEIGHT}.",
        )
    if width > MAX_VIDEO_WIDTH or height > MAX_VIDEO_HEIGHT:
        return (
            False,
            f"Resolução ({width}x{height}) acima do limite suportado ({MAX_VIDEO_WIDTH}x{MAX_VIDEO_HEIGHT}).",
        )
    return True, None


def sanitize_identifier(raw: str | None, fallback: str, max_len: int = 64) -> str:
    if not raw:
        return fallback
    filtered = "".join(ch for ch in raw.strip() if ch.isalnum() or ch in ("_", "-", "."))
    if not filtered:
        return fallback
    return filtered[:max_len]


class EphemeralWorkDir:
    """Diretório temporário privado (0o700) garantidamente removido em close/exit."""

    def __init__(self, prefix: str = "ginga_vision_") -> None:
        self.path = Path(tempfile.mkdtemp(prefix=prefix))
        try:
            os.chmod(self.path, 0o700)
        except OSError:
            pass
        self._cleaned = False

    def file_path(self, filename: str) -> Path:
        safe_name = Path(filename).name
        return self.path / safe_name

    def cleanup(self) -> None:
        if self._cleaned:
            return
        self._cleaned = True
        shutil.rmtree(self.path, ignore_errors=True)

    def __enter__(self) -> "EphemeralWorkDir":
        return self

    def __exit__(self, exc_type: object, exc: object, tb: object) -> None:
        self.cleanup()
