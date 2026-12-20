"""Gerenciador local de jobs do GINGA Vision Engine.

Garantias:
- Concorrência estrita: no máximo 1 job ativo (`queued`/`running`) por vez (M1 8 GiB).
- Cancelamento cooperativo imediato via `threading.Event`.
- Timeout de segurança por job.
- Limpeza garantida de diretórios temporários em `finally` (sucesso, falha ou cancelamento).
- Retenção limitada em memória (últimos 16 jobs).
"""

from __future__ import annotations

import secrets
import threading
from collections import OrderedDict
from dataclasses import dataclass, field
from typing import Callable, Literal

from ginga_vision_engine.contracts import (
    DetectMomentResponse,
    EngineJobStatus,
    TrackSegmentResponse,
)
from ginga_vision_engine.security import EphemeralWorkDir

MAX_RETAINED_JOBS = 16


class JobBusyError(RuntimeError):
    """Lançado quando já existe um job em execução no motor local."""


@dataclass
class _ManagedJob:
    job_id: str
    kind: Literal["detect_moment", "track_segment"]
    status: Literal["queued", "running", "completed", "cancelled", "failed"] = "queued"
    progress_pct: float = 0.0
    message: str = "Aguardando início..."
    error: str | None = None
    result_moment: DetectMomentResponse | None = None
    result_segment: TrackSegmentResponse | None = None
    cancel_event: threading.Event = field(default_factory=threading.Event)
    timed_out: bool = False
    work_dir: EphemeralWorkDir | None = None

    def to_contract(self) -> EngineJobStatus:
        return EngineJobStatus(
            job_id=self.job_id,
            kind=self.kind,
            status=self.status,
            progress_pct=round(float(self.progress_pct), 1),
            message=self.message,
            error=self.error,
            result_moment=self.result_moment,
            result_segment=self.result_segment,
        )


class LocalJobManager:
    def __init__(self, max_retained: int = MAX_RETAINED_JOBS) -> None:
        self._lock = threading.Lock()
        self._jobs: OrderedDict[str, _ManagedJob] = OrderedDict()
        self._active_job_id: str | None = None
        self._max_retained = max_retained

    def is_busy(self) -> bool:
        with self._lock:
            return self._active_job_id is not None

    def get_status(self, job_id: str) -> EngineJobStatus | None:
        with self._lock:
            job = self._jobs.get(job_id)
            return job.to_contract() if job is not None else None

    def cancel(self, job_id: str) -> EngineJobStatus | None:
        with self._lock:
            job = self._jobs.get(job_id)
            if job is None:
                return None
            if job.status in ("queued", "running"):
                job.cancel_event.set()
                job.status = "cancelled"
                job.message = "Cancelado pelo usuário."
                job.error = None
            return job.to_contract()

    def _prune_old_jobs_locked(self) -> None:
        while len(self._jobs) > self._max_retained:
            oldest_id, oldest = next(iter(self._jobs.items()))
            if oldest_id == self._active_job_id:
                break
            if oldest.work_dir is not None:
                oldest.work_dir.cleanup()
            self._jobs.pop(oldest_id, None)

    def submit(
        self,
        *,
        kind: Literal["detect_moment", "track_segment"],
        worker: Callable[
            [str, threading.Event, Callable[[float, str], None]],
            DetectMomentResponse | TrackSegmentResponse,
        ],
        work_dir: EphemeralWorkDir | None = None,
        timeout_s: float = 90.0,
    ) -> EngineJobStatus:
        job_id = f"job_{secrets.token_hex(6)}"
        job = _ManagedJob(job_id=job_id, kind=kind, work_dir=work_dir)

        with self._lock:
            if self._active_job_id is not None:
                if work_dir is not None:
                    work_dir.cleanup()
                raise JobBusyError(
                    "Já existe uma análise em andamento no motor local. Aguarde concluir ou cancele o job atual."
                )
            self._jobs[job_id] = job
            self._active_job_id = job_id
            self._prune_old_jobs_locked()

        def on_progress(pct: float, msg: str) -> None:
            with self._lock:
                if job.status in ("queued", "running"):
                    job.progress_pct = max(0.0, min(99.0, pct))
                    job.message = msg

        def on_timeout() -> None:
            with self._lock:
                if job.status in ("queued", "running"):
                    job.timed_out = True
                    job.cancel_event.set()

        timer = threading.Timer(timeout_s, on_timeout)
        timer.daemon = True
        timer.start()

        def _run() -> None:
            try:
                with self._lock:
                    if job.cancel_event.is_set():
                        job.status = "cancelled"
                        job.message = "Cancelado antes de iniciar."
                        return
                    job.status = "running"
                    job.progress_pct = 5.0
                    job.message = (
                        "Analisando jogadores visíveis no momento..."
                        if kind == "detect_moment"
                        else "Iniciando leitura incremental do trecho..."
                    )

                result = worker(job_id, job.cancel_event, on_progress)

                with self._lock:
                    if job.timed_out:
                        job.status = "failed"
                        job.error = f"Tempo limite local ({int(timeout_s)}s) atingido. Tente um trecho menor."
                        job.message = "Tempo esgotado."
                    elif job.cancel_event.is_set() or job.status == "cancelled":
                        job.status = "cancelled"
                        job.message = "Análise cancelada."
                    else:
                        if isinstance(result, DetectMomentResponse):
                            job.result_moment = result
                        else:
                            job.result_segment = result
                        job.status = "completed"
                        job.progress_pct = 100.0
                        job.message = "Análise concluída."
            except InterruptedError:
                with self._lock:
                    if job.timed_out:
                        job.status = "failed"
                        job.error = f"Tempo limite local ({int(timeout_s)}s) atingido. Tente um trecho menor."
                        job.message = "Tempo esgotado."
                    else:
                        job.status = "cancelled"
                        job.message = "Análise cancelada pelo usuário."
                        job.error = None
            except Exception as exc:
                with self._lock:
                    if job.cancel_event.is_set() and not job.timed_out:
                        job.status = "cancelled"
                        job.message = "Análise cancelada."
                    else:
                        job.status = "failed"
                        job.error = str(exc) or "Erro inesperado durante a inferência local."
                        job.message = "Falha na análise local."
            finally:
                timer.cancel()
                if job.work_dir is not None:
                    job.work_dir.cleanup()
                with self._lock:
                    if self._active_job_id == job_id:
                        self._active_job_id = None

        thread = threading.Thread(target=_run, name=f"ginga-{job_id}", daemon=True)
        thread.start()
        return job.to_contract()

    def shutdown_cleanup(self) -> None:
        with self._lock:
            for job in self._jobs.values():
                job.cancel_event.set()
                if job.work_dir is not None:
                    job.work_dir.cleanup()
            self._active_job_id = None
