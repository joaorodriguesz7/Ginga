import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppProviders } from "@/app/providers";
import { VisionAssistancePanel } from "@/features/vision/VisionAssistancePanel";
import { VisionWorkspace } from "@/features/vision/VisionWorkspace";
import { clearRecentActivities } from "@/lib/continuity";
import { resetVisionMemoryStoreForTests } from "@/lib/vision/visionRepository";

function mockVideoMetadataDecode(dims = { duration: 12, videoWidth: 1280, videoHeight: 720 }) {
  const origCreateElement = document.createElement.bind(document);
  return vi.spyOn(document, "createElement").mockImplementation(((
    tagName: string,
    options?: ElementCreationOptions
  ) => {
    const el = origCreateElement(tagName, options);
    if (tagName.toLowerCase() === "video") {
      const video = el as HTMLVideoElement;
      Object.defineProperty(video, "duration", { configurable: true, get: () => dims.duration });
      Object.defineProperty(video, "videoWidth", { configurable: true, get: () => dims.videoWidth });
      Object.defineProperty(video, "videoHeight", { configurable: true, get: () => dims.videoHeight });
      Object.defineProperty(video, "src", {
        configurable: true,
        set() {
          queueMicrotask(() => {
            video.onloadedmetadata?.(new Event("loadedmetadata"));
          });
        },
      });
      video.pause = vi.fn();
      video.load = vi.fn();
    }
    return el;
  }) as typeof document.createElement);
}

function makeJsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("GINGA Vision — Bloco B: Assistência Local Opcional e Revisão 2D (Fase 5)", () => {
  let createElSpy: { mockRestore: () => void } | null = null;
  let fetchMock: ReturnType<typeof vi.fn>;

  const fakeCapture = async () =>
    new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])], {
      type: "image/jpeg",
    });

  beforeEach(() => {
    resetVisionMemoryStoreForTests();
    clearRecentActivities();
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn(() => "blob:local-mock-video-b"),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    createElSpy = mockVideoMetadataDecode();
  });

  afterEach(() => {
    createElSpy?.mockRestore();
    vi.unstubAllGlobals();
  });

  async function renderAndOpenClip(fileName = "clip_jogo1.mp4", byteFill = 7) {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <VisionWorkspace
          renderAssistancePanel={(ctx) => (
            <VisionAssistancePanel
              ctx={ctx}
              captureFrameOverride={fakeCapture}
              pollIntervalMs={10}
            />
          )}
        />
      </AppProviders>
    );

    const file = new File([new Uint8Array(2048).fill(byteFill)], fileName, {
      type: "video/mp4",
    });
    fireEvent.change(screen.getByLabelText(/Selecionar arquivo de vídeo local/i), {
      target: { files: [file] },
    });
    expect(await screen.findByText(new RegExp(fileName, "i"))).toBeInTheDocument();
    return { user, file };
  }

  it("nunca faz requisição automática sem opt-in, trata motor offline, token inválido e modo degradado (pesos ausentes) sem anunciar capacidades ausentes", async () => {
    const { user } = await renderAndOpenClip();

    // Zero chamadas automáticas antes da conexão explícita
    expect(fetchMock).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /Assistência IA/i }));
    const tokenInput = screen.getByLabelText(/Token efêmero da sessão/i);
    await user.type(tokenInput, "tok_local_session_0123456789");

    // 1. Motor offline -> mensagem clara em PT-BR
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await user.click(screen.getByRole("button", { name: /Conectar motor local/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Motor local indisponível em http:\/\/127\.0\.0\.1:8765/i
    );

    // 2. Origem rejeitada (403) -> erro explícito
    fetchMock.mockResolvedValueOnce(
      makeJsonResponse(403, { error: "Origem não autorizada pela allowlist local." })
    );
    await user.click(screen.getByRole("button", { name: /Conectar motor local/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Origem não autorizada/i);

    // 3. Pesos ausentes (modo degradado) -> botões de IA desabilitados!
    fetchMock.mockResolvedValueOnce(
      makeJsonResponse(200, {
        schema_version: "1.2.0",
        status: "degraded",
        engine_version: "0.5.0",
        device: "cpu",
        weights_present: false,
        weights_label: "rf-detr-small.pth",
        detector_name: "RF-DETR Small (Apache-2.0)",
        tracker_name: "ByteTrack + CIELAB",
        max_clip_bytes: 268435456,
        max_segment_duration_s: 15,
        capabilities: {
          detect_moment: false,
          track_segment: false,
          team_classification: false,
        },
        degraded_reason: "Pesos locais ausentes (rf-detr-small.pth).",
      })
    );
    await user.click(screen.getByRole("button", { name: /Conectar motor local/i }));

    expect(
      await screen.findByText(/Assistência indisponível \(modo degradado\)/i)
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Analisar momento/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Analisar trecho/i })).toBeDisabled();
  });

  it("executa detecção de momento com track_id nulo e equipe desconhecida, revisa manualmente e preserva saída bruta + histórico 2D", async () => {
    const { user } = await renderAndOpenClip("clip_revisao.mp4", 19);

    await user.click(screen.getByRole("button", { name: /Assistência IA/i }));
    await user.type(
      screen.getByLabelText(/Token efêmero da sessão/i),
      "tok_valid_session_9876543210"
    );

    fetchMock.mockImplementation(async (url: string) => {
      if (url.includes("/v1/health")) {
        return makeJsonResponse(200, {
          schema_version: "1.2.0",
          status: "available",
          engine_version: "0.5.0",
          device: "mps",
          weights_present: true,
          weights_label: "rf-detr-small.pth",
          detector_name: "RF-DETR Small (Apache-2.0)",
          tracker_name: "ByteTrack + CIELAB",
          max_clip_bytes: 268435456,
          max_segment_duration_s: 15,
          capabilities: {
            detect_moment: true,
            track_segment: true,
            team_classification: true,
          },
          degraded_reason: null,
        });
      }
      if (url.includes("/v1/jobs/detect-moment")) {
        const parsedUrl = new URL(url);
        const clipId = parsedUrl.searchParams.get("clip_id") || "clip_local";
        return makeJsonResponse(202, {
          job_id: "job_mom_01",
          kind: "detect_moment",
          status: "queued",
          progress_pct: 5,
          message: "Na fila",
          error: null,
          result_moment: null,
          result_segment: null,
          // guardar clipId via closure não é preciso; usamos o mesmo no poll abaixo
          ...(clipId ? {} : {}),
        });
      }
      if (url.includes("/v1/jobs/job_mom_01")) {
        // Recupera clip_id da chamada anterior de submit
        const submitCall = fetchMock.mock.calls.find((c) =>
          String(c[0]).includes("/v1/jobs/detect-moment")
        );
        const submitClipId = submitCall
          ? new URL(String(submitCall[0])).searchParams.get("clip_id") || "clip_local"
          : "clip_local";

        const rawDets = [
          {
            detection_id: "det_01",
            track_id: null,
            role: "player",
            team_id: "team_a",
            team_confidence: 0.88,
            team_source: "auto",
            detection_confidence: 0.92,
            bbox_px: { x1: 200, y1: 180, x2: 245, y2: 280 },
            foot_point_px: { x: 222.5, y: 280 },
            position_pitch_m: null,
            position_source: "unavailable",
            availability_reason: "uncalibrated_mode1_pixel_only",
            review_status: "pending",
            origin: "auto_detector",
          },
          {
            detection_id: "det_02",
            track_id: null,
            role: "player",
            team_id: "unknown",
            team_confidence: 0.12,
            team_source: "unknown",
            detection_confidence: 0.44,
            bbox_px: { x1: 520, y1: 190, x2: 560, y2: 290 },
            foot_point_px: { x: 540, y: 290 },
            position_pitch_m: null,
            position_source: "unavailable",
            availability_reason: "uncalibrated_mode1_pixel_only",
            review_status: "pending",
            origin: "auto_detector",
          },
        ];

        return makeJsonResponse(200, {
          job_id: "job_mom_01",
          kind: "detect_moment",
          status: "completed",
          progress_pct: 100,
          message: "Concluído",
          error: null,
          result_moment: {
            schema_version: "1.2.0",
            job_id: "job_mom_01",
            clip_id: submitClipId,
            camera_shot_id: "shot_01",
            moment_id: "draft_moment",
            timestamp_ms: 0,
            frame_index: null,
            timing_precision: "approximate",
            video_width: 1280,
            video_height: 720,
            backend_used: "torch:mps",
            inference_ms: 98.4,
            raw_detections: rawDets,
            detections: rawDets,
            warnings: [],
          },
          result_segment: null,
        });
      }
      return makeJsonResponse(404, { error: "not found" });
    });

    await user.click(screen.getByRole("button", { name: /Conectar motor local/i }));
    expect(await screen.findByText(/Pronto \(MPS\)/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Analisar momento/i }));

    // Ambas detecções renderizadas com track_id nulo aceito e aviso de posição métrica indisponível
    await waitFor(() => {
      expect(screen.getByText(/Revisão 2D \(2 jogador\(es\)\)/i)).toBeInTheDocument();
    });
    expect(screen.getAllByText(/Sem track \(pontual\/Q0\)/i).length).toBe(2);

    // Reclassificar det_02 de Desconhecida para Time B e confirmar det_01
    const selectDet2 = screen.getByLabelText(/Reclassificar equipe de det_02/i);
    expect(selectDet2).toHaveValue("unknown");
    await user.selectOptions(selectDet2, "team_b");
    expect(selectDet2).toHaveValue("team_b");

    await user.click(screen.getByRole("button", { name: /Confirmar det_01/i }));

    // Saída bruta (2) e histórico de correções (2) preservados!
    expect(
      screen.getByText(/Auditoria 2D \(2 brutas · 2 correção\(ões\)\)/i)
    ).toBeInTheDocument();
  });

  it("descarta resposta atrasada quando o usuário cancela a análise em andamento", async () => {
    const { user } = await renderAndOpenClip("clip_cancel.mp4", 44);
    await user.click(screen.getByRole("button", { name: /Assistência IA/i }));
    await user.type(
      screen.getByLabelText(/Token efêmero da sessão/i),
      "tok_cancel_session_12345678"
    );

    const latePollBox: { resolve: ((r: Response) => void) | null } = {
      resolve: null,
    };

    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (url.includes("/v1/health")) {
        return Promise.resolve(
          makeJsonResponse(200, {
            schema_version: "1.2.0",
            status: "available",
            engine_version: "0.5.0",
            device: "mps",
            weights_present: true,
            weights_label: "rf-detr-small.pth",
            detector_name: "RF-DETR Small (Apache-2.0)",
            tracker_name: "ByteTrack + CIELAB",
            max_clip_bytes: 268435456,
            max_segment_duration_s: 15,
            capabilities: {
              detect_moment: true,
              track_segment: true,
              team_classification: true,
            },
            degraded_reason: null,
          })
        );
      }
      if (url.includes("/v1/jobs/detect-moment")) {
        return Promise.resolve(
          makeJsonResponse(202, {
            job_id: "job_slow_99",
            kind: "detect_moment",
            status: "running",
            progress_pct: 30,
            message: "Processando...",
            error: null,
            result_moment: null,
            result_segment: null,
          })
        );
      }
      if (url.includes("/cancel")) {
        return Promise.resolve(
          makeJsonResponse(200, {
            job_id: "job_slow_99",
            kind: "detect_moment",
            status: "cancelled",
            progress_pct: 30,
            message: "Cancelado",
            error: null,
            result_moment: null,
            result_segment: null,
          })
        );
      }
      if (url.includes("/v1/jobs/job_slow_99")) {
        return new Promise<Response>((resolve, reject) => {
          latePollBox.resolve = resolve;
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        });
      }
      return Promise.resolve(makeJsonResponse(404, { error: "not found" }));
    });

    await user.click(screen.getByRole("button", { name: /Conectar motor local/i }));
    expect(await screen.findByText(/Pronto \(MPS\)/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Analisar momento/i }));
    const cancelBtn = await screen.findByRole("button", { name: /Cancelar/i });
    await user.click(cancelBtn);

    // Simula resposta tardia que chegasse após cancelamento — deve ser ignorada
    latePollBox.resolve?.(
      makeJsonResponse(200, {
        job_id: "job_slow_99",
        kind: "detect_moment",
        status: "completed",
        progress_pct: 100,
        message: "Concluído tardiamente",
        error: null,
        result_moment: null,
        result_segment: null,
      })
    );

    expect(await screen.findByText(/Cancelado/i)).toBeInTheDocument();
    expect(screen.getByText(/Revisão 2D \(0 jogador\(es\)\)/i)).toBeInTheDocument();
  });
});
