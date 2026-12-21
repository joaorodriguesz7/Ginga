import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppProviders } from "@/app/providers";
import { NumberDisplay } from "@/design-system";
import { HomeView } from "@/features/home/HomeView";
import { LiveMatchView } from "@/features/competicoes/LiveMatchView";
import { PlaybookCatalogView } from "@/features/playbook/PlaybookCatalogView";
import { VisionFieldTransitionOverlay } from "@/features/vision/VisionFieldTransitionOverlay";
import {
  clearRecentActivities,
  getPrimaryResumeActivity,
  getResumeActivityHref,
  saveRecentActivity,
} from "@/lib/continuity";
import { REDUCED_MOTION_STORAGE_KEY } from "@/lib/motionPreference";
import {
  addPlayerToSession,
  createPeladaSession,
  drawTeamsForSession,
  PLAYBOOK_ENRICHED_LESSONS,
  PLAYBOOK_LESSONS,
  PLAYBOOK_SCENES,
  recordGoal,
  startNextMatch,
} from "@ginga/domain";
import type { PeladaSession } from "@ginga/contracts";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

describe("GINGA — Fase 7 v2: Capa Fotográfica, Movimento, Integração e Acabamento", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    delete document.documentElement.dataset.reducedMotion;
    clearRecentActivities();
  });

  it("Home abre em 01 Competições, expõe links reais, executa 20 trocas rápidas e alterna Galeria ↔ Índice com Escape", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <HomeView showDesignLabLink={false} />
      </AppProviders>
    );

    // Único h1 acessível com o slogan oficial
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1).toHaveTextContent(/GINGA — Da várzea à prancheta\./i);

    // Barra superior na ordem 01 Competições, 02 Vision, 03 Playbook com rotas reais
    const nav = screen.getByRole("navigation", { name: /Navegação principal/i });
    const navLinks = within(nav).getAllByRole("link");
    expect(navLinks.map((a) => a.textContent?.trim())).toEqual([
      "Competições",
      "Vision",
      "Playbook",
    ]);
    expect(navLinks.map((a) => a.getAttribute("href"))).toEqual([
      "/competicoes",
      "/vision",
      "/playbook",
    ]);

    // 20 trocas rápidas nos dois sentidos (10 avanços + 10 retornos) mantendo sincronia exata
    const nextBtn = screen.getAllByRole("button", { name: /Próximo módulo/i })[0]!;
    const prevBtn = screen.getAllByRole("button", { name: /Módulo anterior/i })[0]!;

    for (let i = 0; i < 10; i++) {
      await user.click(nextBtn);
    }
    // 10 % 3 === 1 => 02 · Vision (legenda visível + anúncio aria-live sincronizados)
    expect(
      screen.getAllByText(/Analise um lance em vídeo e explore o campo 3D\./i).length
    ).toBeGreaterThanOrEqual(2);

    for (let i = 0; i < 10; i++) {
      await user.click(prevBtn);
    }
    // Volta exatamente para 01 · Competições
    expect(
      screen.getAllByText(/Organize a pelada e acompanhe o placar\./i).length
    ).toBeGreaterThanOrEqual(2);

    // Alterna para modo Índice no mesmo espaço e remove galeria da árvore ativa
    const toggleBtn = screen.getByRole("button", { name: /Índice/i });
    await user.click(toggleBtn);
    expect(screen.getByRole("button", { name: /Galeria/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Próximo módulo/i })).not.toBeInTheDocument();

    // Escape retorna à Galeria e devolve o foco ao botão alternador
    await user.keyboard("{Escape}");
    const restoredToggle = screen.getByRole("button", { name: /Índice/i });
    expect(restoredToggle).toBeInTheDocument();
    expect(document.activeElement).toBe(restoredToggle);
  });

  it("Home exibe fallback editorial quando uma foto falha e prioriza pelada ativa em Retomar", () => {
    // Salva Playbook mais recente e uma pelada ativa mais antiga: pelada ativa deve vencer
    saveRecentActivity({
      id: "competicoes-active-session",
      module: "competicoes",
      title: "Pelada de Quarta",
      subtitle: "6+1 · 15 atletas · 1 jogo(s)",
      updatedAtIso: "2026-06-01T18:00:00.000Z",
      href: "/competicoes",
      statusLabel: "Ao vivo",
    });
    saveRecentActivity({
      id: "playbook:holanda-1974",
      module: "playbook",
      title: "Futebol Total",
      updatedAtIso: "2026-06-01T19:30:00.000Z",
      href: "/playbook/holanda-1974",
      statusLabel: "Cap. 2",
    });

    const primary = getPrimaryResumeActivity();
    expect(primary?.id).toBe("competicoes-active-session");
    expect(getResumeActivityHref(primary!)).toBe("/competicoes?retomar=1");

    const { container } = render(
      <AppProviders>
        <HomeView showDesignLabLink={false} />
      </AppProviders>
    );

    // Simula falha de carregamento da primeira foto de pôster
    const firstPosterImg = container.querySelector("img.cover-poster-img");
    expect(firstPosterImg).not.toBeNull();
    fireEvent.error(firstPosterImg!);
    expect(container.querySelector(".cover-poster-fallback")).not.toBeNull();
  });

  it("Controle local discreto de movimento reduzido persiste e sincroniza atributo global", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <HomeView showDesignLabLink={false} />
      </AppProviders>
    );

    const reduceBtn = screen.getByRole("button", { name: /Reduzir movimento/i });
    await user.click(reduceBtn);

    expect(document.documentElement.dataset.reducedMotion).toBe("true");
    expect(window.localStorage.getItem(REDUCED_MOTION_STORAGE_KEY)).toBe("reduced");
    expect(reduceBtn).toHaveAttribute("aria-pressed", "true");
  });

  it("Competições: cliques rápidos de gol não perdem nem duplicam eventos e NumberDisplay separa dígitos tabulares", async () => {
    const user = userEvent.setup();
    let session: PeladaSession = createPeladaSession({ format: "5+1" });
    for (let i = 1; i <= 12; i++) {
      session = addPlayerToSession(session, { name: `Atleta ${i}` }, 1000 + i);
    }
    const drawn = drawTeamsForSession(session);
    expect(drawn.ok).toBe(true);
    session = startNextMatch(drawn.session, 2000);

    let current = session;
    const { rerender } = render(
      <AppProviders>
        <LiveMatchView
          session={current}
          onChangeSession={(next) => {
            current = next;
          }}
          onMutateSession={(updater) => {
            current = updater(current);
          }}
          onFinishMatch={() => {}}
          onExitFocusToHub={() => {}}
        />
      </AppProviders>
    );

    const goalBtns = screen.getAllByRole("button", { name: /^Gol para /i });
    expect(goalBtns).toHaveLength(2);
    const homeGoalBtn = goalBtns[0]!;
    const awayGoalBtn = goalBtns[1]!;

    // 4 cliques rápidos seguidos (3 no Time 1, 1 no Time 2)
    await user.click(homeGoalBtn);
    await user.click(homeGoalBtn);
    await user.click(awayGoalBtn);
    await user.click(homeGoalBtn);

    expect(current.activeMatch?.homeScore).toBe(3);
    expect(current.activeMatch?.awayScore).toBe(1);

    rerender(
      <AppProviders>
        <LiveMatchView
          session={current}
          onChangeSession={(next) => {
            current = next;
          }}
          onMutateSession={(updater) => {
            current = updater(current);
          }}
          onFinishMatch={() => {}}
          onExitFocusToHub={() => {}}
        />
      </AppProviders>
    );

    // Desfazer reverte de verdade o último gol (Time 1: 3 -> 2)
    await user.click(screen.getByRole("button", { name: /Desfazer gol/i }));
    expect(current.activeMatch?.homeScore).toBe(2);
    expect(current.activeMatch?.awayScore).toBe(1);

    // NumberDisplay expõe texto acessível nativo (sem aria-hidden nos dígitos) em slots tabulares mascarados
    const { container } = render(
      <AppProviders>
        <NumberDisplay value={12} size="xl" />
      </AppProviders>
    );
    const numEl = container.querySelector('[data-number-value="12"]');
    expect(numEl).toBeInTheDocument();
    expect(numEl).toHaveTextContent("12");
    expect(numEl?.querySelectorAll('[aria-hidden="true"]').length).toBe(0);
    expect(container.querySelectorAll(".overflow-hidden").length).toBe(2);

    // Também garante domínio puro em sequência rápida
    const afterManual = recordGoal(current, current.activeMatch!.homeTeamId, 5000);
    expect(afterManual.activeMatch?.homeScore).toBe(3);
  });

  it("Playbook preserva contagens (30/90/360) e sincroniza foto e título na troca rápida Holanda → Barça → Grêmio", async () => {
    const user = userEvent.setup();
    expect(PLAYBOOK_LESSONS).toHaveLength(30);
    expect(PLAYBOOK_LESSONS.filter((l) => l.collection === "world")).toHaveLength(20);
    expect(PLAYBOOK_LESSONS.filter((l) => l.collection === "brasileirao")).toHaveLength(10);
    expect(PLAYBOOK_SCENES).toHaveLength(30);
    // 3 capítulos × 30 filosofias = 90 cenas; 4 passos × 90 = 360 passos
    expect(PLAYBOOK_ENRICHED_LESSONS).toHaveLength(30);
    expect(
      PLAYBOOK_ENRICHED_LESSONS.reduce(
        (acc, item) =>
          acc +
          item.plus.preparation.steps.length +
          item.lesson.steps.length +
          item.plus.response.steps.length,
        0
      )
    ).toBe(360);

    const { container } = render(
      <AppProviders>
        <PlaybookCatalogView />
      </AppProviders>
    );

    await user.click(screen.getByRole("button", { name: /Holanda.*1974/i }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Holanda|Futebol Total|Carrossel/i);
    const holandaImgs = Array.from(container.querySelectorAll("img")).map((i) => i.getAttribute("src"));
    expect(holandaImgs.some((s) => s?.includes("holanda-1974"))).toBe(true);

    await user.click(screen.getByRole("button", { name: /Barcelona.*Guardiola/i }));
    const barcaImgs = Array.from(container.querySelectorAll("img")).map((i) => i.getAttribute("src"));
    expect(barcaImgs.some((s) => s?.includes("barcelona-guardiola"))).toBe(true);
    expect(barcaImgs.some((s) => s?.includes("holanda-1974"))).toBe(false);

    await user.click(screen.getByRole("button", { name: /Grêmio.*2017/i }));
    const gremioImgs = Array.from(container.querySelectorAll("img")).map((i) => i.getAttribute("src"));
    expect(gremioImgs.some((s) => s?.includes("gremio-2017"))).toBe(true);
    expect(gremioImgs.some((s) => s?.includes("barcelona-guardiola"))).toBe(false);
  });

  it("VisionFieldTransitionOverlay respeita modo degradado, soft-cut honesto, interrupção e movimento reduzido", () => {
    const onDissolve = vi.fn();
    const onComplete = vi.fn();

    const { container, rerender } = render(
      <VisionFieldTransitionOverlay
        active={true}
        stageReady={false}
        reducedMotion={false}
        frozenFrameUrl={null}
        videoWidth={1280}
        videoHeight={720}
        correspondences={[]}
        homographyPitchToImg={null}
        calibrationStatus="degraded"
        onBeginDissolve={onDissolve}
        onComplete={onComplete}
      />
    );

    const overlay = container.querySelector('[data-vision-transition-overlay="true"]');
    expect(overlay).not.toBeNull();
    expect(overlay).toHaveAttribute("data-transition-mode", "soft-cut");
    expect(
      screen.getByText(/Posição estimada · Medições em metros bloqueadas/i)
    ).toBeInTheDocument();

    // Interrupção imediata por gesto
    fireEvent.pointerDown(overlay!);
    expect(onComplete).toHaveBeenCalledTimes(1);

    // Em movimento reduzido, encerra imediatamente sem exibir overlay
    const onCompleteReduced = vi.fn();
    const { container: c2 } = render(
      <VisionFieldTransitionOverlay
        active={true}
        stageReady={true}
        reducedMotion={true}
        frozenFrameUrl={null}
        videoWidth={1280}
        videoHeight={720}
        correspondences={[]}
        homographyPitchToImg={null}
        calibrationStatus="valid"
        onBeginDissolve={() => {}}
        onComplete={onCompleteReduced}
      />
    );
    expect(c2.querySelector('[data-vision-transition-overlay="true"]')).toBeNull();
    expect(onCompleteReduced).toHaveBeenCalled();

    // Evita warning unused
    rerender(
      <VisionFieldTransitionOverlay
        active={false}
        stageReady={true}
        reducedMotion={false}
        frozenFrameUrl={null}
        videoWidth={1280}
        videoHeight={720}
        correspondences={[]}
        homographyPitchToImg={null}
        calibrationStatus="valid"
        onBeginDissolve={onDissolve}
        onComplete={onComplete}
      />
    );
  });
});
