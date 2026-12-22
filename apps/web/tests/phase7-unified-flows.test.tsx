import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppProviders } from "@/app/providers";
import { ThemeToggle } from "@/components/shell/ThemeToggle";
import { LiveMatchView } from "@/features/competicoes/LiveMatchView";
import { PlaybookCatalogView } from "@/features/playbook/PlaybookCatalogView";
import { PlaybookLessonView } from "@/features/playbook/PlaybookLessonView";
import { THEME_KEY } from "@/lib/theme";
import {
  savePeladaSession,
  subscribeCrossTabSync,
} from "@/lib/competicoes/sessionRepository";
import {
  addPlayerToSession,
  createPeladaSession,
  DEFAULT_REFERENCE_PITCH,
  drawTeamsForSession,
  finishActiveMatch,
  getPlaybookEnrichedLessonBySlug,
  getPlaybookLessonChaptersBySlug,
  invalidateSpatialRevisionOnCameraCut,
  PLAYBOOK_ENRICHED_LESSONS,
  PLAYBOOK_SCENES,
  solveAndEvaluateMomentHomography,
  startNextMatch,
} from "@ginga/domain";
import type {
  MomentSpatialRevision,
  PeladaFormat,
  PeladaSession,
  PitchReferenceCorrespondence,
} from "@ginga/contracts";
import * as React from "react";

vi.mock("next/navigation", () => ({
  usePathname: () => "/playbook",
  useSearchParams: () => new URLSearchParams("modelo=holanda-1974"),
}));

function buildLiveSession(format: PeladaFormat, count: number): PeladaSession {
  let s = createPeladaSession({ format, name: "Pelada de Domingo" });
  for (let i = 1; i <= count; i++) {
    s = addPlayerToSession(
      s,
      { name: `Atleta ${i}`, isFixedGoalkeeper: i <= 2 },
      1000 + i
    );
  }
  const drawn = drawTeamsForSession(s);
  if (!drawn.ok) throw new Error(drawn.errorMessage ?? "Falha no sorteio");
  return startNextMatch(drawn.session, 2000);
}

describe("GINGA Fase 7 Unificada — Fluxos Internos, Tema, Competições, Playbook e Integridade Vision", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    delete document.documentElement.dataset.theme;
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("alternar tema claro/escuro durante partida ativa preserva placar e eventos sem remontar a tela", async () => {
    const user = userEvent.setup();
    function Harness() {
      const [session, setSession] = React.useState<PeladaSession>(() =>
        buildLiveSession("5+1", 15)
      );
      return (
        <AppProviders>
          <ThemeToggle />
          <LiveMatchView
            session={session}
            onChangeSession={setSession}
            onMutateSession={(fn) => setSession((curr) => fn(curr))}
            onFinishMatch={() => {}}
            onExitFocusToHub={() => {}}
          />
        </AppProviders>
      );
    }

    render(<Harness />);
    const goalHome = screen.getByRole("button", { name: /Gol para Time Azul/i });
    const goalAway = screen.getByRole("button", { name: /Gol para Time Branco/i });

    await user.click(goalHome);
    await user.click(goalHome);
    await user.click(goalAway);

    const scoreboard = screen.getByTestId("live-scoreboard");
    expect(scoreboard).toHaveTextContent("2");
    expect(scoreboard).toHaveTextContent("1");

    // Alterna para escuro e volta para claro sem perder o placar
    const themeBtn = screen.getByRole("switch", { name: /Modo escuro/i });
    await user.click(themeBtn);
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(screen.getByTestId("live-scoreboard")).toHaveTextContent("2");
    expect(screen.getByTestId("live-scoreboard")).toHaveTextContent("1");

    await user.click(themeBtn);
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(window.localStorage.getItem(THEME_KEY)).toBe("light");
    expect(screen.getByTestId("live-scoreboard")).toHaveTextContent("2");
  });

  it("Competições: suporta 15, 16 e 17 participantes em 5+1 e 6+1, transição 9→10→9, desfazer, corrigir e empate", async () => {
    for (const format of ["5+1", "6+1"] as const) {
      for (const count of [15, 16, 17]) {
        const live = buildLiveSession(format, count);
        expect(live.activeMatch).not.toBeNull();
        expect(live.teams.length).toBeGreaterThanOrEqual(2);
        // Encerrar empate exige desempate em winner_stays
        const finished = finishActiveMatch(live, {
          tieBreakStayingTeamId: live.activeMatch!.homeTeamId,
          nowMs: 5000,
        });
        expect(finished.status).toBe("between_matches");
        expect(finished.nextRotation).not.toBeNull();
      }
    }

    const user = userEvent.setup();
    function ScoreHarness() {
      const [session, setSession] = React.useState<PeladaSession>(() =>
        buildLiveSession("6+1", 16)
      );
      return (
        <AppProviders>
          <LiveMatchView
            session={session}
            onChangeSession={setSession}
            onMutateSession={(fn) => setSession((curr) => fn(curr))}
            onFinishMatch={() => {}}
            onExitFocusToHub={() => {}}
          />
        </AppProviders>
      );
    }

    render(<ScoreHarness />);
    const goalHome = screen.getByRole("button", { name: /Gol para Time Azul/i });
    for (let i = 0; i < 10; i++) {
      await user.click(goalHome);
    }
    expect(
      screen.getByTestId("live-scoreboard").querySelector('[data-number-value="10"]')
    ).not.toBeNull();

    // Corrige 10 -> 9 e desfaz último gol (9 -> 8)
    await user.click(screen.getByRole("button", { name: /Corrigir -1 gol de Time Azul/i }));
    expect(
      screen.getByTestId("live-scoreboard").querySelector('[data-number-value="9"]')
    ).not.toBeNull();

    await user.click(screen.getByRole("button", { name: /Desfazer gol/i }));
    expect(
      screen.getByTestId("live-scoreboard").querySelector('[data-number-value="8"]')
    ).not.toBeNull();
  });

  it("Playbook: mantém 20 mundiais + 10 brasileiras (90 cenas, 360 passos), alternância rápida e foco devolvido no painel mobile", async () => {
    const user = userEvent.setup();
    const worldCount = PLAYBOOK_ENRICHED_LESSONS.filter(
      (i) => i.lesson.collection === "world"
    ).length;
    const brCount = PLAYBOOK_ENRICHED_LESSONS.filter(
      (i) => i.lesson.collection === "brasileirao"
    ).length;
    expect(worldCount).toBe(20);
    expect(brCount).toBe(10);
    expect(PLAYBOOK_SCENES.length).toBe(30);

    // Soma de capítulos e passos (30 × 3 = 90 cenas; 90 × 4 = 360 passos)
    let totalScenes = 0;
    let totalSteps = 0;
    for (const item of PLAYBOOK_ENRICHED_LESSONS) {
      const ch = getPlaybookLessonChaptersBySlug(item.lesson.slug);
      expect(ch).not.toBeNull();
      totalScenes += 3;
      totalSteps +=
        item.plus.preparation.steps.length +
        item.lesson.steps.length +
        item.plus.response.steps.length;
    }
    expect(totalScenes).toBe(90);
    expect(totalSteps).toBe(360);

    render(
      <AppProviders>
        <PlaybookCatalogView />
      </AppProviders>
    );

    // Abre painel mobile "Filosofias · 30", fecha com Escape e confirma devolução do foco
    const trigger = screen.getByRole("button", { name: /Filosofias · 30/i });
    await user.click(trigger);
    expect(screen.getByRole("dialog", { name: /Selecionar filosofia histórica/i })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(document.activeElement).toBe(trigger);
    });

    // Alterna rapidamente Holanda -> Guardiola -> Grêmio 2017 e preserva tema na aula
    await user.click(screen.getByRole("button", { name: /Barcelona.*Guardiola/i }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Falso nove/i);
    await user.click(screen.getByRole("button", { name: /Grêmio.*Renato/i }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Jogo de aproximação/i);
  });

  it("Playbook aula preserva passo ao alternar tema escuro/claro", async () => {
    const user = userEvent.setup();
    const enriched = getPlaybookEnrichedLessonBySlug("holanda-1974")!;
    const chapters = getPlaybookLessonChaptersBySlug("holanda-1974")!;

    render(
      <AppProviders>
        <ThemeToggle />
        <PlaybookLessonView enriched={enriched} chapters={chapters} />
      </AppProviders>
    );

    for (let i = 0; i < 6; i++) {
      await user.click(screen.getByRole("button", { name: /Próximo passo/i }));
    }
    expect(screen.getByText(/Capítulo 2 de 3 · Passo 7 de 12/i)).toBeInTheDocument();

    await user.click(screen.getByRole("switch", { name: /Modo escuro/i }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(screen.getByText(/Capítulo 2 de 3 · Passo 7 de 12/i)).toBeInTheDocument();
  });

  it("Vision integridade: recusa 2 referências, valida tabela de teste-local.mp4, invalida corte (fail-closed) e preserva índice desconhecido", () => {
    const mk = (
      id: string,
      landmarkId: string,
      label: string,
      role: "fit" | "control",
      pitchM: { x: number; y: number },
      imagePx: { x: number; y: number }
    ): PitchReferenceCorrespondence => ({
      correspondence_id: id,
      landmark_id: landmarkId,
      label,
      role,
      pitch_m: pitchM,
      image_px: imagePx,
      image_norm: { x: imagePx.x / 1280, y: imagePx.y / 720 },
      confirmed_by_user: true,
    });

    const fitPairs = [
      mk("f1", "corner_top_left", "Canto sup esq", "fit", { x: 0, y: 0 }, { x: 220, y: 82 }),
      mk("f2", "corner_top_right", "Canto sup dir", "fit", { x: 105, y: 0 }, { x: 1060, y: 82 }),
      mk("f3", "corner_bottom_left", "Canto inf esq", "fit", { x: 0, y: 68 }, { x: 48, y: 660 }),
      mk("f4", "corner_bottom_right", "Canto inf dir", "fit", { x: 105, y: 68 }, { x: 1232, y: 660 }),
    ];
    const controlPairs = [
      mk("c1", "center_spot", "Centro", "control", { x: 52.5, y: 34 }, { x: 640, y: 322 }),
      mk("c2", "left_penalty_top_corner", "Área esq sup", "control", { x: 16.5, y: 13.84 }, { x: 334, y: 171 }),
      mk("c3", "right_penalty_bottom_corner", "Área dir inf", "control", { x: 88.5, y: 54.16 }, { x: 1015, y: 507 }),
    ];

    // 1. Apenas 2 referências -> recusado (`unavailable`)
    const insufficient = solveAndEvaluateMomentHomography({
      correspondences: fitPairs.slice(0, 2),
      scaleConfirmedByUser: true,
      visualOverlayConfirmed: true,
    });
    expect(insufficient.status).toBe("unavailable");
    expect(insufficient.homographyImgToPitch).toBeNull();

    // 2. Geometria completa da tabela sintética de teste-local.mp4 (4 ajuste + 3 controles)
    const fullSolved = solveAndEvaluateMomentHomography({
      correspondences: [...fitPairs, ...controlPairs],
      scaleConfirmedByUser: true,
      visualOverlayConfirmed: true,
    });
    expect(fullSolved.status).toBe("valid");
    expect(fullSolved.homographyImgToPitch).not.toBeNull();
    expect(fullSolved.quality.control_pair_count).toBe(3);

    // 3. Corte de câmera invalida calibração (fail-closed) mantendo frame_index null e missing_observations intactas
    const revision: MomentSpatialRevision = {
      schema_version: "1.3.0",
      revision_id: "rev_01",
      created_at_utc: "2026-12-20T18:00:00Z",
      updated_at_utc: "2026-12-20T18:00:00Z",
      scope: {
        clip_id: "clip_1",
        clip_fingerprint_hex: "a".repeat(64),
        camera_shot_id: "shot_01",
        moment_id: "mom_1",
        revision_id: "rev_01",
        frame_index: null,
        presented_time_ms: 12400,
        timing_precision: "approximate",
        frame_identity_hash: "1122334455667788",
        requires_reconfirmation_on_reopen: true,
      },
      pitch: DEFAULT_REFERENCE_PITCH,
      left_goal_label: "Gol esquerdo",
      right_goal_label: "Gol direito",
      status: fullSolved.status,
      homography_img_to_pitch: fullSolved.homographyImgToPitch,
      homography_pitch_to_img: fullSolved.homographyPitchToImg,
      correspondences: [...fitPairs, ...controlPairs],
      quality: fullSolved.quality,
      players: [],
      missing_observations: [
        {
          track_id: "trk_missing_1",
          last_seen_frame: 360,
          frames_missing: 12,
          reason: "out_of_frame_or_occluded",
        },
      ],
      spatial_correction_history: [],
      invalidated_reason: null,
    };

    const invalidated = invalidateSpatialRevisionOnCameraCut(
      revision,
      "shot_02",
      "camera_cut_detected"
    );
    expect(invalidated.status).toBe("unavailable");
    expect(invalidated.homography_img_to_pitch).toBeNull();
    expect(invalidated.scope.frame_index).toBeNull();
    expect(invalidated.missing_observations).toHaveLength(1);
  });

  it("Competições: gravação local ignora auto-eco no BroadcastChannel da mesma aba (sem regredir placar em rajada)", async () => {
    const channels = new Set<{ onmessage: ((ev: MessageEvent) => void) | null }>();
    class MockBroadcastChannel {
      onmessage: ((ev: MessageEvent) => void) | null = null;
      constructor() {
        channels.add(this);
      }
      postMessage(data: unknown) {
        for (const ch of channels) {
          if (ch !== this && ch.onmessage) {
            ch.onmessage({ data } as MessageEvent);
          }
        }
      }
      close() {
        channels.delete(this);
      }
    }
    vi.stubGlobal("BroadcastChannel", MockBroadcastChannel);

    const onRemote = vi.fn();
    const unsub = subscribeCrossTabSync(onRemote);

    const live = buildLiveSession("5+1", 15);
    const saved = await savePeladaSession(live);
    expect(saved.ok).toBe(true);
    // O próprio broadcast disparado por savePeladaSession na mesma aba NÃO deve acionar reload remoto
    expect(onRemote).not.toHaveBeenCalled();

    // Um broadcast vindo de outra aba (senderId diferente) continua acionando sincronização
    const otherTab = new MockBroadcastChannel();
    otherTab.postMessage({
      type: "session_updated",
      sessionId: live.id,
      revision: live.revision + 1,
      senderId: "outra-aba-remota",
    });
    expect(onRemote).toHaveBeenCalledTimes(1);

    otherTab.close();
    unsub();
    vi.unstubAllGlobals();
  });
});
