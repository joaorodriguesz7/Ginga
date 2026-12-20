import {
  EngineCapabilitiesReportSchema,
  EngineJobStatusSchema,
  type EngineCapabilitiesReport,
  type EngineJobStatus,
  type FrameTimingPrecision,
} from "@ginga/contracts";

/**
 * Endereço loopback fixo e restrito do motor local Python.
 * Nunca aceita URL livre informada pelo usuário e nunca faz proxy remoto.
 */
export const LOCAL_VISION_ENGINE_ORIGIN = "http://127.0.0.1:8765" as const;

export class LocalEngineError extends Error {
  readonly code:
    | "offline"
    | "unauthorized"
    | "forbidden"
    | "busy"
    | "degraded"
    | "payload_too_large"
    | "invalid_media"
    | "timeout"
    | "cancelled"
    | "contract_invalid"
    | "unknown";

  constructor(code: LocalEngineError["code"], message: string) {
    super(message);
    this.name = "LocalEngineError";
    this.code = code;
  }
}

function mapHttpError(status: number, serverMessage: string | null): LocalEngineError {
  if (status === 401) {
    return new LocalEngineError(
      "unauthorized",
      serverMessage ||
        "Token de sessão local recusado. Copie o token exibido no terminal do motor local."
    );
  }
  if (status === 403) {
    return new LocalEngineError(
      "forbidden",
      serverMessage ||
        "Origem ou cabeçalho Host rejeitado pela política local de segurança do motor."
    );
  }
  if (status === 409) {
    return new LocalEngineError(
      "busy",
      serverMessage ||
        "O motor local já está processando outra análise. Aguarde concluir ou cancele o job atual."
    );
  }
  if (status === 413) {
    return new LocalEngineError(
      "payload_too_large",
      serverMessage || "O clipe ou quadro excede o limite de tamanho permitido pelo motor local."
    );
  }
  if (status === 415 || status === 400) {
    return new LocalEngineError(
      "invalid_media",
      serverMessage || "Mídia ou parâmetros de intervalo rejeitados pelo motor local."
    );
  }
  if (status === 503) {
    return new LocalEngineError(
      "degraded",
      serverMessage ||
        "Motor local em modo degradado (pesos RF-DETR Small ausentes ou detector indisponível)."
    );
  }
  return new LocalEngineError(
    "unknown",
    serverMessage || `Erro HTTP ${status} ao comunicar com o motor local.`
  );
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal
): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      throw new LocalEngineError("cancelled", "Operação cancelada pelo usuário.");
    }
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  const timer = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (timedOut) {
      throw new LocalEngineError(
        "timeout",
        "Tempo limite excedido ao aguardar resposta do motor local."
      );
    }
    if (externalSignal?.aborted || (err instanceof Error && err.name === "AbortError")) {
      throw new LocalEngineError("cancelled", "Operação cancelada pelo usuário.");
    }
    throw new LocalEngineError(
      "offline",
      "Motor local indisponível em http://127.0.0.1:8765. O editor manual continua 100% operacional."
    );
  } finally {
    globalThis.clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

async function parseJsonSafe(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

function extractErrorMessage(payload: unknown): string | null {
  if (
    payload &&
    typeof payload === "object" &&
    "error" in payload &&
    typeof (payload as { error?: unknown }).error === "string"
  ) {
    return (payload as { error: string }).error;
  }
  return null;
}

/**
 * Extrai apenas o quadro atual do elemento `<video>` local como JPEG em memória,
 * sem enviar o arquivo inteiro de vídeo na ação "Analisar momento".
 */
export async function captureVideoFrameJpeg(
  video: HTMLVideoElement,
  quality = 0.9
): Promise<Blob> {
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (!width || !height) {
    throw new LocalEngineError(
      "invalid_media",
      "Quadro atual do vídeo ainda não está decodificado para captura."
    );
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new LocalEngineError(
      "invalid_media",
      "Contexto 2D indisponível para capturar o quadro local."
    );
  }
  ctx.drawImage(video, 0, 0, width, height);

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(
            new LocalEngineError(
              "invalid_media",
              "Não foi possível codificar o quadro atual em JPEG local."
            )
          );
        }
      },
      "image/jpeg",
      quality
    );
  });
}

export async function checkLocalEngineHealth(
  sessionToken: string,
  signal?: AbortSignal,
  timeoutMs = 5000
): Promise<EngineCapabilitiesReport> {
  const res = await fetchWithTimeout(
    `${LOCAL_VISION_ENGINE_ORIGIN}/v1/health`,
    {
      method: "GET",
      headers: {
        "X-Ginga-Session-Token": sessionToken.trim(),
      },
    },
    timeoutMs,
    signal
  );

  const payload = await parseJsonSafe(res);
  if (!res.ok) {
    throw mapHttpError(res.status, extractErrorMessage(payload));
  }

  const parsed = EngineCapabilitiesReportSchema.safeParse(payload);
  if (!parsed.success) {
    throw new LocalEngineError(
      "contract_invalid",
      "Resposta de saúde do motor local incompatível com o contrato v1.2.0."
    );
  }
  return parsed.data;
}

export async function submitDetectMomentJob(params: {
  sessionToken: string;
  frameBlob: Blob;
  clipId: string;
  cameraShotId: string;
  momentId: string;
  timestampMs: number;
  frameIndex: number | null;
  timingPrecision: FrameTimingPrecision;
  signal?: AbortSignal;
  timeoutMs?: number;
}): Promise<EngineJobStatus> {
  const qs = new URLSearchParams({
    clip_id: params.clipId,
    camera_shot_id: params.cameraShotId,
    moment_id: params.momentId,
    timestamp_ms: String(Math.round(params.timestampMs)),
    timing_precision: params.timingPrecision,
  });
  if (params.frameIndex !== null) {
    qs.set("frame_index", String(params.frameIndex));
  }

  const res = await fetchWithTimeout(
    `${LOCAL_VISION_ENGINE_ORIGIN}/v1/jobs/detect-moment?${qs.toString()}`,
    {
      method: "POST",
      headers: {
        "Content-Type": params.frameBlob.type || "image/jpeg",
        "X-Ginga-Session-Token": params.sessionToken.trim(),
      },
      body: params.frameBlob,
    },
    params.timeoutMs ?? 15000,
    params.signal
  );

  const payload = await parseJsonSafe(res);
  if (!res.ok) {
    throw mapHttpError(res.status, extractErrorMessage(payload));
  }

  const parsed = EngineJobStatusSchema.safeParse(payload);
  if (!parsed.success) {
    throw new LocalEngineError(
      "contract_invalid",
      "Resposta de submissão de momento incompatível com o contrato v1.2.0."
    );
  }
  return parsed.data;
}

export async function submitTrackSegmentJob(params: {
  sessionToken: string;
  videoFile: File;
  clipId: string;
  cameraShotId: string;
  startMs: number;
  endMs: number;
  sampleFps: number;
  signal?: AbortSignal;
  timeoutMs?: number;
}): Promise<EngineJobStatus> {
  const qs = new URLSearchParams({
    clip_id: params.clipId,
    camera_shot_id: params.cameraShotId,
    start_ms: String(Math.round(params.startMs)),
    end_ms: String(Math.round(params.endMs)),
    sample_fps: String(params.sampleFps),
  });

  const res = await fetchWithTimeout(
    `${LOCAL_VISION_ENGINE_ORIGIN}/v1/jobs/track-segment?${qs.toString()}`,
    {
      method: "POST",
      headers: {
        "Content-Type": params.videoFile.type || "video/mp4",
        "X-Ginga-Session-Token": params.sessionToken.trim(),
      },
      body: params.videoFile,
    },
    params.timeoutMs ?? 30000,
    params.signal
  );

  const payload = await parseJsonSafe(res);
  if (!res.ok) {
    throw mapHttpError(res.status, extractErrorMessage(payload));
  }

  const parsed = EngineJobStatusSchema.safeParse(payload);
  if (!parsed.success) {
    throw new LocalEngineError(
      "contract_invalid",
      "Resposta de submissão de trecho incompatível com o contrato v1.2.0."
    );
  }
  return parsed.data;
}

export async function fetchLocalEngineJobStatus(
  sessionToken: string,
  jobId: string,
  signal?: AbortSignal,
  timeoutMs = 8000
): Promise<EngineJobStatus> {
  const res = await fetchWithTimeout(
    `${LOCAL_VISION_ENGINE_ORIGIN}/v1/jobs/${encodeURIComponent(jobId)}`,
    {
      method: "GET",
      headers: {
        "X-Ginga-Session-Token": sessionToken.trim(),
      },
    },
    timeoutMs,
    signal
  );

  const payload = await parseJsonSafe(res);
  if (!res.ok) {
    throw mapHttpError(res.status, extractErrorMessage(payload));
  }

  const parsed = EngineJobStatusSchema.safeParse(payload);
  if (!parsed.success) {
    throw new LocalEngineError(
      "contract_invalid",
      "Payload de status de job incompatível com o contrato v1.2.0."
    );
  }
  return parsed.data;
}

export async function cancelLocalEngineJob(
  sessionToken: string,
  jobId: string
): Promise<EngineJobStatus | null> {
  try {
    const res = await fetchWithTimeout(
      `${LOCAL_VISION_ENGINE_ORIGIN}/v1/jobs/${encodeURIComponent(jobId)}/cancel`,
      {
        method: "POST",
        headers: {
          "X-Ginga-Session-Token": sessionToken.trim(),
        },
      },
      5000
    );
    const payload = await parseJsonSafe(res);
    const parsed = EngineJobStatusSchema.safeParse(payload);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function pollLocalEngineJobUntilDone(params: {
  sessionToken: string;
  jobId: string;
  signal: AbortSignal;
  onUpdate: (status: EngineJobStatus) => void;
  pollIntervalMs?: number;
  maxWaitMs?: number;
}): Promise<EngineJobStatus> {
  const pollInterval = params.pollIntervalMs ?? 250;
  const maxWait = params.maxWaitMs ?? 120000;
  const startedAt = Date.now();

  while (true) {
    if (params.signal.aborted) {
      throw new LocalEngineError("cancelled", "Análise cancelada pelo usuário.");
    }
    if (Date.now() - startedAt > maxWait) {
      throw new LocalEngineError(
        "timeout",
        "Tempo máximo de espera excedido durante o processamento local."
      );
    }

    const status = await fetchLocalEngineJobStatus(
      params.sessionToken,
      params.jobId,
      params.signal
    );
    params.onUpdate(status);

    if (
      status.status === "completed" ||
      status.status === "failed" ||
      status.status === "cancelled"
    ) {
      return status;
    }

    await new Promise<void>((resolve, reject) => {
      const t = globalThis.setTimeout(resolve, pollInterval);
      const onAbort = () => {
        globalThis.clearTimeout(t);
        reject(
          new LocalEngineError("cancelled", "Análise cancelada pelo usuário.")
        );
      };
      params.signal.addEventListener("abort", onAbort, { once: true });
    });
  }
}
