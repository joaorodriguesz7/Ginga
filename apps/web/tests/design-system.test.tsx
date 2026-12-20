import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppProviders } from "@/app/providers";
import {
  Button,
  ObservationStatus,
  Pitch2D,
  ScoreDisplay,
  SimulationBadge,
  Switch,
  Tabs,
  TacticalMarker,
} from "@/design-system";
import { getServerEnv } from "@/lib/env";
import { CompeticoesDemo } from "@/features/design-lab/CompeticoesDemo";
import { PlaybookDemo } from "@/features/design-lab/PlaybookDemo";
import { VisionDemo } from "@/features/design-lab/VisionDemo";

describe("GINGA Design System & Demonstrações da Fase 1", () => {
  it("renderiza Button com estado desabilitado e loading acessível", () => {
    const { rerender } = render(<Button disabled>Ação bloqueada</Button>);
    expect(screen.getByRole("button", { name: "Ação bloqueada" })).toBeDisabled();

    rerender(<Button loading>Salvando</Button>);
    const loadingBtn = screen.getByRole("button", { name: "Salvando" });
    expect(loadingBtn).toBeDisabled();
    expect(loadingBtn).toHaveAttribute("aria-busy", "true");
  });

  it("renderiza componentes esportivos fundamentais com procedência explícita", () => {
    render(
      <div>
        <ScoreDisplay
          homeName="Azul"
          homeColor="#2F6BFF"
          homeScore={3}
          awayName="Branco"
          awayColor="#E2E8F0"
          awayScore={2}
        />
        <ObservationStatus source="observed" />
        <ObservationStatus source="estimated" />
        <ObservationStatus source="unavailable" />
        <SimulationBadge />
        <Pitch2D />
      </div>
    );

    expect(screen.getByText("OBSERVADO")).toBeInTheDocument();
    expect(screen.getByText("ESTIMADO")).toBeInTheDocument();
    expect(screen.getByText("INDISPONÍVEL")).toBeInTheDocument();
    expect(screen.getByText("SIMULAÇÃO · HIPÓTESE")).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: /Campo tático 2D proporcional FIFA/i })
    ).toBeInTheDocument();
  });

  it("Switch alterna aria-checked via teclado/clique", async () => {
    const user = userEvent.setup();
    let checked = false;
    const { rerender } = render(
      <Switch
        checked={checked}
        onChange={(next) => {
          checked = next;
        }}
        label="Modo contraste"
      />
    );
    const sw = screen.getByRole("switch", { name: "Modo contraste" });
    expect(sw).toHaveAttribute("aria-checked", "false");
    await user.click(sw);
    expect(checked).toBe(true);
    rerender(<Switch checked={checked} onChange={() => {}} label="Modo contraste" />);
    expect(screen.getByRole("switch", { name: "Modo contraste" })).toHaveAttribute(
      "aria-checked",
      "true"
    );
  });

  it("Demonstração A (Competições) atualiza placar localmente", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <CompeticoesDemo />
      </AppProviders>
    );

    const addButtons = screen.getAllByRole("button", { name: "Gol" });
    await user.click(addButtons[0]!);
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("Demonstração B (Vision) alterna para simulação e aplica fail-closed em troca de câmera", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <VisionDemo />
      </AppProviders>
    );

    // Original mostra distância métrica validada
    expect(screen.getByText(/14\.87 m/i)).toBeInTheDocument();

    // Alterna para hipótese simulada e exibe SimulationBadge
    await user.click(screen.getByRole("radio", { name: /Hipótese Simulada/i }));
    expect(screen.getByText("SIMULAÇÃO · HIPÓTESE")).toBeInTheDocument();

    // Simula troca de câmera -> política fail-closed bloqueia posições e distância
    await user.click(screen.getByRole("button", { name: /Simular troca de câmera/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/CALIBRAÇÃO INVALIDADA/i);
    expect(screen.getAllByText("INDISPONÍVEL").length).toBeGreaterThanOrEqual(2);
  });

  it("Demonstração C (Playbook) renderiza prancheta 2D reproduzível e controle de velocidade", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <PlaybookDemo />
      </AppProviders>
    );

    expect(screen.getByText(/Fase 1 — Atração na saída 3\+2/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Reproduzir/i }));
    expect(screen.getByRole("button", { name: /Pausar/i })).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "1.5x" }));
    expect(screen.getByRole("radio", { name: "1.5x" })).toHaveAttribute(
      "aria-checked",
      "true"
    );
  });

  it("suporta navegação por setas em Tabs e mantém TacticalMarker inerte fora da ordem de foco", async () => {
    const user = userEvent.setup();
    render(
      <div>
        <Tabs
          items={[
            { id: "a", label: "Aba A", content: <p>Conteúdo A</p> },
            { id: "b", label: "Aba B", content: <p>Conteúdo B</p> },
          ]}
        />
        <TacticalMarker xM={50} yM={34} label="10" />
      </div>
    );

    const tabA = screen.getByRole("tab", { name: "Aba A" });
    const tabB = screen.getByRole("tab", { name: "Aba B" });
    expect(tabA).toHaveAttribute("tabindex", "0");
    expect(tabB).toHaveAttribute("tabindex", "-1");

    tabA.focus();
    await user.keyboard("{ArrowRight}");
    expect(tabB).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Conteúdo B")).toBeInTheDocument();

    // TacticalMarker sem onClick não renderiza button
    expect(screen.queryByRole("button", { name: /Marcador tático 10/i })).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Marcador tático 10/i })).toBeInTheDocument();
  });

  it("restringe GINGA_VISION_ENGINE_URL exclusivamente a loopback local (proteção SSRF)", () => {
    const prev = process.env.GINGA_VISION_ENGINE_URL;
    try {
      process.env.GINGA_VISION_ENGINE_URL = "http://127.0.0.1:8787";
      expect(getServerEnv().GINGA_VISION_ENGINE_URL).toBe("http://127.0.0.1:8787");

      process.env.GINGA_VISION_ENGINE_URL = "https://external.example.com/vision";
      expect(() => getServerEnv()).toThrow(/loopback local/i);
    } finally {
      if (prev === undefined) {
        delete process.env.GINGA_VISION_ENGINE_URL;
      } else {
        process.env.GINGA_VISION_ENGINE_URL = prev;
      }
    }
  });
});
