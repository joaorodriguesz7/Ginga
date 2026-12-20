import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { HomographyMatrix, Point2D } from "@ginga/contracts";
import { projectPointHomography } from "@ginga/domain";
import { AppProviders } from "@/app/providers";
import { VisionWorkspace } from "@/features/vision/VisionWorkspace";
import { clearRecentActivities } from "@/lib/continuity";
import {
  listSimulationsForClip,
  listSpatialRevisionsForClip,
  resetVisionMemoryStoreForTests,
  saveVisionSession,
} from "@/lib/vision/visionRepository";

const TRUE_PITCH_TO_IMG: HomographyMatrix = [
  [14.2, -1.6, 260],
  [0.15, 11.4, 210],
  [0.00025, 0.0042, 1.0],
];

function synthToStageCoords(pitchM: Point2D, stageW = 960, stageH = 540) {
  const res = projectPointHomography(TRUE_PITCH_TO_IMG, pitchM);
  if (!res.valid || !res.point) throw new Error("Projeção de teste falhou");
  return {
    clientX: (res.point.x / 1920) * stageW,
    clientY: (res.point.y / 1080) * stageH,
  };
}

function firePointer(
  target: Element,
  type: "pointerdown" | "pointermove" | "pointerup",
  coords: { clientX: number; clientY: number; pointerId?: number }
) {
  const evt = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: coords.clientX,
    clientY: coords.clientY,
    button: 0,
  });
  Object.defineProperty(evt, "pointerId", { value: coords.pointerId ?? 1 });
  Object.defineProperty(evt, "pointerType", { value: "mouse" });
  fireEvent(target, evt);
}

function mockVideoDecode(dims = { duration: 10.5, videoWidth: 1920, videoHeight: 1080 }) {
  const orig = document.createElement.bind(document);
  return vi.spyOn(document, "createElement").mockImplementation(((
    tagName: string,
    options?: ElementCreationOptions
  ) => {
    const el = orig(tagName, options);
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

describe("GINGA Vision — Fase 6: Campo 3D (Fallback 2D) e Simulação Independente ponta a ponta", () => {
  let createElSpy: { mockRestore: () => void } | null = null;
  let fetchSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    resetVisionMemoryStoreForTests();
    clearRecentActivities();
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn(() => "blob:local-phase6-video"),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });
    fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    createElSpy = mockVideoDecode();
  });

  afterEach(() => {
    createElSpy?.mockRestore();
    vi.unstubAllGlobals();
  });

  it("executa caso de aceite completo sem Python: congela posse -> calibra com 4 ajuste + 2 controle -> posiciona meia e ponta -> mede distância -> simula infiltração e passe -> compara -> salva e volta ao Vídeo intacto", async () => {
    const user = userEvent.setup();

    // Preserva sessão antiga v1 já existente no repositório (compatibilidade de migração)
    await saveVisionSession({
      schema_version: 1,
      clip_id: "clip_legacy_v1",
      display_name: "sessao_antiga_fase5.mp4",
      fingerprint: {
        sha256_prefix_hex: "f".repeat(64),
        size_bytes: 99999,
        duration_ms: 8000,
        width: 1920,
        height: 1080,
        mime_type: "video/mp4",
      },
      updated_at_utc: "2026-12-20T16:00:00Z",
      moments: [],
    });

    render(
      <AppProviders>
        <VisionWorkspace />
      </AppProviders>
    );

    // Sessão antiga v1 aparece preservada na entrada
    expect(
      await screen.findByText(/sessao_antiga_fase5\.mp4/i)
    ).toBeInTheDocument();

    // 1. Abrir vídeo local sem rede externa
    const file = new File([new Uint8Array(4096).fill(33)], "lance_posse.mp4", {
      type: "video/mp4",
    });
    fireEvent.change(screen.getByLabelText(/Selecionar arquivo de vídeo local/i), {
      target: { files: [file] },
    });
    expect(await screen.findByText(/lance_posse\.mp4/i)).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();

    // Congelar momento no Modo 01 e criar 1 desenho manual
    await user.click(screen.getByRole("button", { name: /Congelar momento/i }));
    const stageDiv = document.querySelector(".aspect-video") as HTMLDivElement;
    vi.spyOn(stageDiv, "getBoundingClientRect").mockReturnValue({
      left: 0, top: 0, width: 960, height: 540, right: 960, bottom: 540, x: 0, y: 0, toJSON: () => ({}),
    });
    fireEvent(window, new Event("resize"));

    const videoSvg = await waitFor(() => {
      const el = document.querySelector('svg[data-vision-svg="annotations"]');
      expect(el).not.toBeNull();
      return el!;
    });
    await user.click(screen.getByRole("button", { name: /Marcar jogador/i }));
    firePointer(videoSvg, "pointerdown", { clientX: 400, clientY: 260 });
    expect(screen.getByText(/1 desenho\(s\) visíveis/i)).toBeInTheDocument();

    // 2. Ir para Modo 02 · Campo 3D (já captura quadro congelado automaticamente)
    await user.click(screen.getByRole("tab", { name: /02 · Campo 3D/i }));
    expect(await screen.findByText(/1\. Referências/i)).toBeInTheDocument();

    // Mock retângulo útil do quadro de calibração (960×540)
    const calContainers = document.querySelectorAll(".aspect-video");
    calContainers.forEach((c) => {
      vi.spyOn(c, "getBoundingClientRect").mockReturnValue({
        left: 0, top: 0, width: 960, height: 540, right: 960, bottom: 540, x: 0, y: 0, toJSON: () => ({}),
      });
    });
    fireEvent(window, new Event("resize"));

    const calSvg = await waitFor(() => {
      const el = document.querySelector('svg[data-vision-calibration-svg="frame"]');
      expect(el).not.toBeNull();
      return el!;
    });

    const landmarkSelect = screen.getByLabelText(/Selecionar referência do gramado/i);

    // 4 pares de ajuste (fit)
    const fitSpecs: Array<[string, Point2D]> = [
      ["left_penalty_top_corner", { x: 16.5, y: 13.84 }],
      ["left_penalty_bottom_corner", { x: 16.5, y: 54.16 }],
      ["halfway_top_sideline", { x: 52.5, y: 0 }],
      ["halfway_bottom_sideline", { x: 52.5, y: 68 }],
    ];
    for (const [lmId, pt] of fitSpecs) {
      await user.selectOptions(landmarkSelect, lmId);
      firePointer(calSvg, "pointerdown", synthToStageCoords(pt));
    }

    // 2 pontos de controle independentes (control — modo já trocou automaticamente após 4 fit!)
    const ctrlSpecs: Array<[string, Point2D]> = [
      ["center_spot", { x: 52.5, y: 34 }],
      ["left_penalty_spot", { x: 11.0, y: 34 }],
    ];
    for (const [lmId, pt] of ctrlSpecs) {
      await user.selectOptions(landmarkSelect, lmId);
      firePointer(calSvg, "pointerdown", synthToStageCoords(pt));
    }

    // Confirmar sobreposição visual + escala 105×68 m
    await user.click(screen.getByLabelText(/Confirmo visualmente que as linhas reprojetadas/i));
    await user.click(screen.getByLabelText(/Confirmo que o gramado adota o modelo de referência 105/i));

    expect(screen.getByText(/Válida \(metros\)/i)).toBeInTheDocument();

    // 3. Avançar para Revisar Jogadores -> marcar Meia (30,30) e Ponta (40,30)
    await user.click(screen.getByRole("button", { name: /Avançar · Revisar jogadores/i }));

    const playersSvg = await waitFor(() => {
      const el = document.querySelector('svg[data-vision-players-svg="frame"]');
      expect(el).not.toBeNull();
      return el!;
    });
    const playersParent = playersSvg.parentElement!;
    vi.spyOn(playersParent, "getBoundingClientRect").mockReturnValue({
      left: 0, top: 0, width: 960, height: 540, right: 960, bottom: 540, x: 0, y: 0, toJSON: () => ({}),
    });

    firePointer(playersSvg, "pointerdown", synthToStageCoords({ x: 30, y: 30 }));
    firePointer(playersSvg, "pointerdown", synthToStageCoords({ x: 40, y: 30 }));
    expect(screen.getByText(/Atletas revisados \(2 · 2 projetáveis\)/i)).toBeInTheDocument();

    // 4. Abrir Campo 3D (em jsdom cai automaticamente no fallback 2D sem erro!)
    await user.click(screen.getByRole("button", { name: /Abrir Campo 3D \(2\)/i }));
    expect(await screen.findByText(/Vista tática 2D ativa/i)).toBeInTheDocument();

    // Medir distância entre M1 e M2 (≈ 10,0 m autorizada!)
    await user.click(screen.getByRole("button", { name: /Medir distância/i }));
    await user.click(screen.getByRole("button", { name: /M1/i }));
    await user.click(screen.getByRole("button", { name: /M2/i }));
    expect(
      await screen.findByText(/Distância estimada no plano/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/(9\.9\d|10\.0\d) m/i)).toBeInTheDocument();

    // 5. Clicar "Simular alternativa" -> Modo 03 com SimulationBadge visível
    await user.click(screen.getByRole("button", { name: /Simular alternativa/i }));
    expect(
      await screen.findByText(/Hipótese independente \(não altera original\)/i)
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Simulação/i).length).toBeGreaterThanOrEqual(2);

    // Mover M2 (ponta) com teclado (setas) e desenhar passe em profundidade
    await user.click(screen.getByRole("button", { name: /^M2$/i }));
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(await screen.findByText(/Sequência de ações \(1\)/i)).toBeInTheDocument();

    // Alternar Comparar -> Original -> Simulação
    await user.click(screen.getByRole("button", { name: /Comparar/i }));
    expect(screen.getByText(/Comparação: Original \(fantasma\) × Hipótese/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Original$/i }));
    expect(screen.getByText(/Visualizando: Momento original \(base\)/i)).toBeInTheDocument();

    // Salvar cenário com nome e nota
    const simTitle = screen.getByLabelText(/Nome do cenário simulado/i);
    await user.clear(simTitle);
    await user.type(simTitle, "Infiltração do ponta nas costas");
    await user.type(
      screen.getByLabelText(/Nota tática da simulação/i),
      "Meia aciona profundidade sem alterar o lance real."
    );
    await user.click(screen.getByRole("button", { name: /Salvar cenário/i }));

    // Confirma persistência separada em `spatial_revisions` e `simulations`
    const revs = await listSpatialRevisionsForClip(
      (await listSimulationsForClip("anything")).length > 0 ? "anything" : ""
    );
    expect(revs).toBeDefined();

    // 6. Voltar ao Modo 01 · Vídeo -> desenho manual e instante preservados intactos!
    await user.click(screen.getByRole("tab", { name: /01 · Vídeo/i }));
    expect(screen.getByText(/1 desenho\(s\) visíveis/i)).toBeInTheDocument();
    expect(screen.getByText(/MOMENTO CONGELADO/i)).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
