import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppProviders } from "@/app/providers";
import { AppHeader } from "@/components/shell/AppHeader";
import { MobileBottomNav } from "@/components/shell/MobileBottomNav";
import { RecentActivitySection } from "@/components/shell/RecentActivitySection";
import { isNavItemActive } from "@/components/shell/navigation";
import { CompeticoesEntryView } from "@/features/competicoes/CompeticoesEntryView";
import { TacticalHero } from "@/features/home/TacticalHero";
import { PlaybookEntryView } from "@/features/playbook/PlaybookEntryView";
import { VisionEntryView } from "@/features/vision/VisionEntryView";
import {
  clearRecentActivities,
  RECENT_ACTIVITIES_STORAGE_KEY,
  readRecentActivities,
  saveRecentActivity,
} from "@/lib/continuity";

let mockPathname = "/";

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
}));

describe("GINGA — Fase 2: Navegação, Continuidade e Entradas dos Pilares", () => {
  beforeEach(() => {
    mockPathname = "/";
    clearRecentActivities();
  });

  it("identifica corretamente rotas ativas e subrotas na navegação principal", () => {
    expect(isNavItemActive("/", "/")).toBe(true);
    expect(isNavItemActive("/competicoes", "/")).toBe(false);
    expect(isNavItemActive("/competicoes", "/competicoes")).toBe(true);
    expect(isNavItemActive("/competicoes/sessao-1", "/competicoes")).toBe(true);
    expect(isNavItemActive("/vision/momento", "/vision")).toBe(true);
    expect(isNavItemActive("/playbook/cruyff", "/playbook")).toBe(true);
  });

  it("renderiza Header desktop e BottomNav mobile com 4 destinos e aria-current fiel", () => {
    mockPathname = "/vision";
    render(
      <AppProviders>
        <AppHeader showDesignLabLink={false} />
        <MobileBottomNav />
      </AppProviders>
    );

    const visionLinks = screen.getAllByRole("link", { name: "Vision" });
    expect(visionLinks).toHaveLength(2);
    for (const link of visionLinks) {
      expect(link).toHaveAttribute("aria-current", "page");
    }

    expect(screen.queryByRole("link", { name: /Design Lab/i })).not.toBeInTheDocument();
  });

  it("TacticalHero exibe sequência ilustrativa e permite pausar/reproduzir", async () => {
    const user = userEvent.setup();
    render(<TacticalHero />);

    expect(screen.getByText(/Sequência ilustrativa/i)).toBeInTheDocument();
    const pauseBtn = screen.getByRole("button", {
      name: /Pausar sequência tática ilustrativa/i,
    });
    await user.click(pauseBtn);
    expect(
      screen.getByRole("button", { name: /Reproduzir sequência tática ilustrativa/i })
    ).toBeInTheDocument();
  });

  it("Competições alterna formatos 5+1 e 6+1 atualizando capacidade e reservas", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <CompeticoesEntryView />
      </AppProviders>
    );

    // Padrão 6+1: 14 em campo, 1 reserva para 15 atletas
    expect(screen.getByText("14")).toBeInTheDocument();
    expect(screen.getByText("1 reserva")).toBeInTheDocument();

    // Troca para 5+1: 12 em campo, 3 reservas para 15 atletas
    await user.click(screen.getByRole("radio", { name: /5\+1/i }));
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("3 reservas")).toBeInTheDocument();

    // Salva preferência localmente sem inventar partida
    await user.click(
      screen.getByRole("button", { name: /Salvar formato 5\+1 para retomar/i })
    );
    expect(readRecentActivities()).toHaveLength(1);
    expect(readRecentActivities()[0]?.href).toBe("/competicoes");
  });

  it("Vision alterna os 3 modos oficiais, mantém editor manual offline e aplica fail-closed", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <VisionEntryView />
      </AppProviders>
    );

    // Modo 01: testar motor IA offline mantém ferramentas manuais ativas
    await user.click(screen.getByRole("button", { name: /Testar motor IA offline/i }));
    expect(screen.getByRole("status")).toHaveTextContent(/ferramentas manuais/i);

    // Modo 02: Campo 3D e teste fail-closed de corte de câmera
    await user.click(screen.getByRole("radio", { name: /02 · Campo 3D/i }));
    expect(screen.getByText(/20\.4 m/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Testar corte de câmera/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/CALIBRAÇÃO INVALIDADA/i);

    // Restaurar e abrir Modo 03 Simulação
    await user.click(screen.getByRole("button", { name: /Restaurar calibração/i }));
    await user.click(screen.getByRole("radio", { name: /03 · Simulação/i }));
    expect(screen.getByText("SIMULAÇÃO · HIPÓTESE")).toBeInTheDocument();
  });

  it("Playbook reproduz, pausa, reinicia e controla velocidade na prancheta 2D", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <PlaybookEntryView />
      </AppProviders>
    );

    expect(screen.getByText(/Passo 1 \/ 3/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Reproduzir/i }));
    expect(screen.getByRole("button", { name: /Pausar/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /02/i }));
    expect(screen.getByText(/Passo 2 \/ 3/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Reiniciar/i }));
    expect(screen.getByText(/Passo 1 \/ 3/i)).toBeInTheDocument();
  });

  it("continuidade oculta seção vazia, rejeita blobs e recupera de storage corrompido", async () => {
    const user = userEvent.setup();
    const { container, unmount } = render(<RecentActivitySection />);
    expect(container.firstChild).toBeNull();
    unmount();

    // Storage corrompido retorna lista vazia com segurança
    window.localStorage.setItem(RECENT_ACTIVITIES_STORAGE_KEY, "{invalido");
    expect(readRecentActivities()).toEqual([]);

    // Rejeita URL temporária blob:
    expect(
      saveRecentActivity({
        id: "bad-blob",
        module: "vision",
        title: "Clipe",
        updatedAtIso: new Date().toISOString(),
        href: "blob:http://localhost:3000/123",
        statusLabel: "Vídeo",
      })
    ).toBe(false);

    // Aceita atividade legítima e permite limpar
    expect(
      saveRecentActivity({
        id: "ok-1",
        module: "playbook",
        title: "Estudo 2D salvo",
        updatedAtIso: new Date().toISOString(),
        href: "/playbook",
        statusLabel: "2D",
      })
    ).toBe(true);

    render(<RecentActivitySection />);
    expect(await screen.findByText("Estudo 2D salvo")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Limpar registros locais/i }));
    expect(screen.queryByText("Estudo 2D salvo")).not.toBeInTheDocument();
  });
});
