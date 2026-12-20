import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  getPlaybookLessonBySlug,
  getPlaybookSceneBySlug,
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
  readPlaybookLessonProgress,
} from "@/lib/playbook/progressStorage";

const replaceMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock }),
  useSearchParams: () => new URLSearchParams(),
}));

describe("GINGA Playbook — Catálogo, Prancheta 2D e Continuidade (Fase 4)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    clearRecentActivities();
    replaceMock.mockClear();
  });

  it("catálogo exibe 30 modelos, filtra por coleção/fase e busca ignorando acentos", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <PlaybookCatalogView />
      </AppProviders>
    );

    expect(screen.getByText(/30 aulas encontradas/i)).toBeInTheDocument();

    // Busca sem acentos por Grêmio
    const search = screen.getByRole("searchbox", {
      name: /Buscar por treinador, equipe ou conceito/i,
    });
    await user.type(search, "gremio");
    expect(screen.getByText(/1 aula encontrada/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Aproximação e mobilidade entre linhas/i)
    ).toBeInTheDocument();

    // Limpar filtros e filtrar Brasileirão (10)
    await user.click(screen.getByRole("button", { name: /Limpar filtros/i }));
    expect(screen.getByText(/30 aulas encontradas/i)).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: /Brasileirão \(10\)/i }));
    expect(screen.getByText(/10 aulas encontradas/i)).toBeInTheDocument();
  });

  it("aula não inicia automaticamente, suporta avançar/voltar/velocidade/ocultar desenhos, fontes e retomada pausada", async () => {
    const user = userEvent.setup();

    // Preserva atividade legada playbook-didactic-demo junto ao novo ID por slug
    saveRecentActivity({
      id: "playbook-didactic-demo",
      module: "playbook",
      title: "Registro legado",
      updatedAtIso: new Date().toISOString(),
      href: "/playbook",
      statusLabel: "2D",
    });

    const lesson = getPlaybookLessonBySlug("corinthians-2015")!;
    const scene = getPlaybookSceneBySlug("corinthians-2015")!;

    const { unmount } = render(
      <AppProviders>
        <PlaybookLessonView lesson={lesson} scene={scene} />
      </AppProviders>
    );

    // Não inicia automaticamente
    expect(screen.getByRole("button", { name: /^Reproduzir$/i })).toBeInTheDocument();
    expect(screen.getByText(/Ilustração tática inspirada no modelo histórico/i)).toBeInTheDocument();

    // Avançar etapa e verificar persistência de continuidade com ID estável playbook:corinthians-2015
    await user.click(screen.getByRole("button", { name: /Avançar uma etapa/i }));
    expect(screen.getByText(/Etapa 2 \/ 4/i)).toBeInTheDocument();

    const saved = readPlaybookLessonProgress("corinthians-2015");
    expect(saved).not.toBeNull();
    expect(saved?.stepIndex).toBe(1);

    const recent = readRecentActivities();
    expect(recent.some((r) => r.id === "playbook:corinthians-2015" && r.href === "/playbook/corinthians-2015")).toBe(true);
    expect(recent.some((r) => r.id === "playbook-didactic-demo")).toBe(true);

    // Trocar velocidade preserva posição temporal
    await user.click(screen.getByRole("radio", { name: "1,5×" }));
    expect(screen.getByText(/Etapa 2 \/ 4/i)).toBeInTheDocument();

    // Ocultar desenhos táticos
    await user.click(screen.getByRole("button", { name: /Ocultar desenhos/i }));
    expect(screen.getByRole("button", { name: /Mostrar desenhos/i })).toBeInTheDocument();

    // Linha do tempo arrastável -> voltar etapa e reiniciar
    const slider = screen.getByRole("slider", { name: /Linha do tempo/i });
    fireEvent.change(slider, { target: { value: "6500" } });
    fireEvent.mouseUp(slider);
    expect(screen.getByText(/Etapa 3 \/ 4/i)).toBeInTheDocument();

    // Expandir fontes recolhíveis com link seguro
    await user.click(screen.getByRole("button", { name: /Fontes de contexto/i }));
    const sourceLink = screen.getByRole("link", { name: /uol\.com\.br/i });
    expect(sourceLink).toHaveAttribute("target", "_blank");
    expect(sourceLink).toHaveAttribute("rel", "noopener noreferrer");

    unmount();

    // Reabrir a mesma aula -> retoma PAUSADO exatamente na Etapa 3/4 salva!
    render(
      <AppProviders>
        <PlaybookLessonView lesson={lesson} scene={scene} />
      </AppProviders>
    );
    expect(await screen.findByText(/Retomado pausado na Etapa 3\/4/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Reproduzir$/i })).toBeInTheDocument();

    // Storage corrompido recupera sem quebrar
    window.localStorage.setItem(PLAYBOOK_PROGRESS_STORAGE_KEY, "{corrompido");
    expect(readPlaybookLessonProgress("corinthians-2015")).toBeNull();
  });
});
