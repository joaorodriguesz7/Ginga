import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  getPlaybookEnrichedLessonBySlug,
  getPlaybookLessonChaptersBySlug,
} from "@ginga/domain";
import { AppProviders } from "@/app/providers";
import { PlaybookCatalogView } from "@/features/playbook/PlaybookCatalogView";
import { PlaybookLessonView } from "@/features/playbook/PlaybookLessonView";
import {
  clearRecentActivities,
  readRecentActivities,
  saveRecentActivity,
} from "@/lib/continuity";
import {
  PLAYBOOK_PROGRESS_STORAGE_KEY,
  PLAYBOOK_PROGRESS_V2_STORAGE_KEY,
  readPlaybookLessonProgress,
} from "@/lib/playbook/progressStorage";

const replaceMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock }),
  useSearchParams: () => new URLSearchParams("modelo=brasil-1970"),
}));

describe("GINGA Playbook — Índice+Detalhe, 12 Passos e Migração v1→v2 (Fase 4.1)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    clearRecentActivities();
    replaceMock.mockClear();
  });

  it("índice+detalhe permite seleção rápida, filtro vazio, busca sem acentos e prévia não grava progresso", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <PlaybookCatalogView />
      </AppProviders>
    );

    expect(screen.getByText(/30 filosofias/i)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Estudar os 12 passos/i })
    ).toHaveAttribute("href", expect.stringContaining("/playbook/brasil-1970"));

    // Seleção rápida no índice atualiza o mesmo painel sem modal
    await user.click(screen.getByRole("button", { name: /02.*Futebol Total/i }));
    expect(
      screen.getByRole("heading", { level: 1, name: /02.*Futebol Total/i })
    ).toBeInTheDocument();

    // Avançar passo na prévia NÃO grava progresso nem atividade recente
    await user.click(screen.getByRole("button", { name: /Próximo passo/i }));
    expect(window.localStorage.getItem(PLAYBOOK_PROGRESS_V2_STORAGE_KEY)).toBeNull();
    expect(readRecentActivities()).toHaveLength(0);

    // Alternar camadas Linhas e Zonas
    const board = document.querySelector('svg[data-playbook-board="2d"]');
    expect(board).toHaveAttribute("data-lines-visible", "true");
    expect(board).toHaveAttribute("data-zones-visible", "true");
    await user.click(screen.getByRole("button", { name: /^Linhas$/i }));
    await user.click(screen.getByRole("button", { name: /^Zonas$/i }));
    expect(board).toHaveAttribute("data-lines-visible", "false");
    expect(board).toHaveAttribute("data-zones-visible", "false");

    // Busca sem acentos por Grêmio e filtro vazio
    const search = screen.getByRole("searchbox", {
      name: /Buscar por filosofia, conceito, equipe ou treinador/i,
    });
    await user.type(search, "gremio");
    expect(screen.getByText(/1 filosofia/i)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: /Jogo de aproximação/i })
    ).toBeInTheDocument();

    await user.clear(search);
    await user.type(search, "nao-existe-xyz-999");
    expect(
      screen.getByText(/Nenhuma filosofia corresponde aos filtros/i)
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Limpar filtros/i }));
    expect(screen.getByText(/30 filosofias/i)).toBeInTheDocument();
  });

  it("aula em 12 passos executa transições 4→5, 8→9 e retorno 9→8/5→4, migra v1→v2 sem apagar v1 e retoma pausada inclusive em t=0", async () => {
    const user = userEvent.setup();

    // Preserva atividade legada playbook-didactic-demo + registro v1 com timeMs = 0
    saveRecentActivity({
      id: "playbook-didactic-demo",
      module: "playbook",
      title: "Registro legado",
      updatedAtIso: new Date().toISOString(),
      href: "/playbook",
      statusLabel: "2D",
    });

    const legacyV1Payload = JSON.stringify({
      "gremio-2017": {
        version: 1,
        slug: "gremio-2017",
        stepIndex: 0,
        timeMs: 0,
        updatedAtIso: "2026-12-20T12:00:00.000Z",
      },
    });
    window.localStorage.setItem(PLAYBOOK_PROGRESS_STORAGE_KEY, legacyV1Payload);

    const enriched = getPlaybookEnrichedLessonBySlug("gremio-2017")!;
    const chapters = getPlaybookLessonChaptersBySlug("gremio-2017")!;

    const { unmount } = render(
      <AppProviders>
        <PlaybookLessonView enriched={enriched} chapters={chapters} />
      </AppProviders>
    );

    // Migração automática de v1 -> Capítulo 2 (Mecanismo), Passo 5 de 12, pausado mesmo em t=0, preservando v1 intacto
    expect(
      await screen.findByText(/Retomado pausado · Capítulo 2 de 3, Passo 5 de 12/i)
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Reproduzir$/i })).toBeInTheDocument();
    expect(window.localStorage.getItem(PLAYBOOK_PROGRESS_STORAGE_KEY)).toBe(
      legacyV1Payload
    );

    // Retorno 5→4 (volta do Capítulo 2 para o final do Capítulo 1)
    await user.click(screen.getByRole("button", { name: /Passo anterior/i }));
    expect(screen.getByText(/Capítulo 1 de 3 · Passo 4 de 12/i)).toBeInTheDocument();

    // Avanço 4→5 (Capítulo 1 -> Capítulo 2)
    await user.click(screen.getByRole("button", { name: /Próximo passo/i }));
    expect(screen.getByText(/Capítulo 2 de 3 · Passo 5 de 12/i)).toBeInTheDocument();

    // Ir ao passo 8 e avançar 8→9 (Capítulo 2 -> Capítulo 3)
    await user.click(screen.getByRole("button", { name: /Ir para passo 8/i }));
    expect(screen.getByText(/Capítulo 2 de 3 · Passo 8 de 12/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Próximo passo/i }));
    expect(screen.getByText(/Capítulo 3 de 3 · Passo 9 de 12/i)).toBeInTheDocument();

    // Retorno 9→8 (Capítulo 3 -> Capítulo 2)
    await user.click(screen.getByRole("button", { name: /Passo anterior/i }));
    expect(screen.getByText(/Capítulo 2 de 3 · Passo 8 de 12/i)).toBeInTheDocument();

    // Preserva atividade legada + salva atividade recente atualizada
    const recent = readRecentActivities();
    expect(
      recent.some(
        (r) =>
          r.id === "playbook:gremio-2017" && r.href === "/playbook/gremio-2017"
      )
    ).toBe(true);
    expect(recent.some((r) => r.id === "playbook-didactic-demo")).toBe(true);

    // Linha do tempo arrastável + fontes separadas (análise + leitura histórica)
    const slider = screen.getByRole("slider", { name: /Linha do tempo/i });
    fireEvent.change(slider, { target: { value: "3500" } });
    fireEvent.mouseUp(slider);

    await user.click(screen.getByRole("button", { name: /Fontes e créditos/i }));
    expect(screen.getByText(/Leitura histórica \(contexto\)/i)).toBeInTheDocument();

    const saved = readPlaybookLessonProgress("gremio-2017");
    expect(saved?.version).toBe(2);
    expect(saved?.chapter).toBe("mechanism");

    unmount();

    // Storage corrompido recupera sem quebrar
    window.localStorage.setItem(PLAYBOOK_PROGRESS_V2_STORAGE_KEY, "{corrompido");
    window.localStorage.setItem(PLAYBOOK_PROGRESS_STORAGE_KEY, "{corrompido");
    expect(readPlaybookLessonProgress("gremio-2017")).toBeNull();
  });
});
