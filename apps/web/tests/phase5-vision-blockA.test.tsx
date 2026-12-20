import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppProviders } from "@/app/providers";
import { VisionWorkspace } from "@/features/vision/VisionWorkspace";
import {
  clearRecentActivities,
  readRecentActivities,
} from "@/lib/continuity";
import { resetVisionMemoryStoreForTests } from "@/lib/vision/visionRepository";

/**
 * Simula decodificação de metadados HTMLVideoElement em jsdom para testar
 * integralmente o fluxo manual offline (Bloco A) sem motor Python.
 */
function mockVideoMetadataDecode(dims: {
  duration: number;
  videoWidth: number;
  videoHeight: number;
}) {
  const origCreateElement = document.createElement.bind(document);
  return vi.spyOn(document, "createElement").mockImplementation(((
    tagName: string,
    options?: ElementCreationOptions
  ) => {
    const el = origCreateElement(tagName, options);
    if (tagName.toLowerCase() === "video") {
      const video = el as HTMLVideoElement;
      Object.defineProperty(video, "duration", {
        configurable: true,
        get: () => dims.duration,
      });
      Object.defineProperty(video, "videoWidth", {
        configurable: true,
        get: () => dims.videoWidth,
      });
      Object.defineProperty(video, "videoHeight", {
        configurable: true,
        get: () => dims.videoHeight,
      });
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

describe("GINGA Vision — Bloco A: Editor Manual Offline (Fase 5)", () => {
  let createElSpy: { mockRestore: () => void } | null = null;
  let fetchSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    resetVisionMemoryStoreForTests();
    clearRecentActivities();
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: vi.fn(() => "blob:local-mock-video"),
      revokeObjectURL: vi.fn(),
    });
    fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
  });

  afterEach(() => {
    createElSpy?.mockRestore();
    vi.unstubAllGlobals();
  });

  it("abre clipe local sem envio à rede externa, cria 3 desenhos, desfaz/refaz, salva momento e recusa arquivo diferente na reabertura", async () => {
    const user = userEvent.setup();
    createElSpy = mockVideoMetadataDecode({
      duration: 10.5,
      videoWidth: 1920,
      videoHeight: 1080,
    });

    const { unmount } = render(
      <AppProviders>
        <VisionWorkspace />
      </AppProviders>
    );

    const fileA = new File(
      [new Uint8Array(4096).fill(11)],
      "clip01_cru_pal.mp4",
      { type: "video/mp4" }
    );
    const input = screen.getByLabelText(/Selecionar arquivo de vídeo local/i);
    fireEvent.change(input, { target: { files: [fileA] } });

    // Clipe carregado localmente sem nenhuma chamada de rede externa
    expect(await screen.findByText(/clip01_cru_pal\.mp4/i)).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();

    // Avançar e congelar momento
    await user.click(screen.getByRole("button", { name: /Avançar um quadro/i }));
    await user.click(screen.getByRole("button", { name: /Congelar momento/i }));
    expect(screen.getByText(/MOMENTO CONGELADO/i)).toBeInTheDocument();

    // Mock de tamanho do container para o overlay útil de vídeo
    const stageDiv = document.querySelector(
      ".aspect-video"
    ) as HTMLDivElement;
    vi.spyOn(stageDiv, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 960,
      height: 540,
      right: 960,
      bottom: 540,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    fireEvent(window, new Event("resize"));

    const svg = await waitFor(() => {
      const el = document.querySelector(
        'svg[data-vision-svg="annotations"]'
      ) as SVGSVGElement | null;
      expect(el).not.toBeNull();
      return el!;
    });

    // Desenho 1: Marcar jogador
    await user.click(screen.getByRole("button", { name: /Marcar jogador/i }));
    firePointer(svg, "pointerdown", { clientX: 300, clientY: 250, pointerId: 1 });

    // Desenho 2: Linha de passe
    await user.click(screen.getByRole("button", { name: /Linha de passe/i }));
    firePointer(svg, "pointerdown", { clientX: 300, clientY: 250, pointerId: 2 });
    firePointer(svg, "pointermove", { clientX: 600, clientY: 220, pointerId: 2 });
    firePointer(svg, "pointerup", { clientX: 600, clientY: 220, pointerId: 2 });

    // Desenho 3: Texto tático
    await user.click(screen.getByRole("button", { name: /Texto tático/i }));
    firePointer(svg, "pointerdown", { clientX: 480, clientY: 160, pointerId: 3 });

    expect(screen.getByText(/3 desenho\(s\) visíveis/i)).toBeInTheDocument();

    // Testar Desfazer e Refazer
    await user.click(screen.getByRole("button", { name: /Desfazer desenho/i }));
    expect(screen.getByText(/2 desenho\(s\) visíveis/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Refazer desenho/i }));
    expect(screen.getByText(/3 desenho\(s\) visíveis/i)).toBeInTheDocument();

    // Salvar momento com título e nota
    const titleInput = screen.getByLabelText(/Título do momento/i);
    await user.clear(titleInput);
    await user.type(titleInput, "Pressão pós-perda no meio");
    await user.type(
      screen.getByLabelText(/Nota tática do momento/i),
      "Volante fecha linha de passe interior."
    );
    await user.click(screen.getByRole("button", { name: /Salvar momento \(3 desenhos\)/i }));

    expect(
      await screen.findByRole("button", {
        name: /Ir para momento salvo: Pressão pós-perda no meio/i,
      })
    ).toBeInTheDocument();

    // Verifica atividade recente salva sem caminho pessoal nem blob:
    const recent = readRecentActivities();
    expect(recent.some((r) => r.module === "vision" && r.title === "clip01_cru_pal.mp4" && r.href === "/vision")).toBe(true);

    unmount();

    // Reabrir tela (simula reload): lista análise salva e exige mesmo arquivo!
    render(
      <AppProviders>
        <VisionWorkspace />
      </AppProviders>
    );

    const savedBtn = await screen.findByRole("button", {
      name: /^clip01_cru_pal\.mp4/i,
    });
    await user.click(savedBtn);

    // Tentar reabrir com arquivo DIFERENTE -> deve recusar!
    const fileDifferent = new File(
      [new Uint8Array(4096).fill(99)],
      "outro_jogo.mp4",
      { type: "video/mp4" }
    );
    const input2 = screen.getByLabelText(/Selecionar arquivo de vídeo local/i);
    fireEvent.change(input2, { target: { files: [fileDifferent] } });

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent(/não corresponde à impressão digital/i);

    // Reabrir com o MESMO arquivo -> restaura o momento salvo!
    fireEvent.change(input2, { target: { files: [fileA] } });
    expect(
      await screen.findByRole("button", {
        name: /Ir para momento salvo: Pressão pós-perda no meio/i,
      })
    ).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
