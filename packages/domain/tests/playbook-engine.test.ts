import { describe, expect, it } from "vitest";
import { PlaybookCatalogSchema } from "@ginga/contracts";
import {
  evaluateSceneAtTime,
  filterPlaybookLessons,
  getPlaybookLessonBySlug,
  getPlaybookSceneBySlug,
  getSceneTotalDurationMs,
  getStepStartTimesMs,
  PLAYBOOK_CATALOG,
  PLAYBOOK_LESSONS,
  PLAYBOOK_SCENES,
  validatePlaybookScene,
} from "@ginga/domain";

describe("GINGA Playbook — Catálogo Canônico (30 modelos) e Motor 2D", () => {
  it("valida o catálogo canônico: 30 slugs únicos, 20 world, 10 brasileirao (ranks 1..10), 1970–2026 e fontes HTTPS", () => {
    const parsed = PlaybookCatalogSchema.safeParse(PLAYBOOK_CATALOG);
    expect(parsed.success).toBe(true);
    expect(PLAYBOOK_LESSONS).toHaveLength(30);
    expect(PLAYBOOK_LESSONS.filter((l) => l.collection === "world")).toHaveLength(20);
    const br = PLAYBOOK_LESSONS.filter((l) => l.collection === "brasileirao");
    expect(br).toHaveLength(10);
    expect(br.map((l) => l.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(getPlaybookLessonBySlug("slug-que-nao-existe")).toBeNull();
  });

  it("verifica automaticamente todas as 30 cenas: zero ausentes, zero idênticas, limites 105×68, IDs e passes válidos", () => {
    expect(PLAYBOOK_SCENES).toHaveLength(30);
    const fingerprints = new Set<string>();

    for (const lesson of PLAYBOOK_LESSONS) {
      const scene = getPlaybookSceneBySlug(lesson.slug);
      expect(scene, `Cena ausente para slug '${lesson.slug}'`).not.toBeNull();

      const report = validatePlaybookScene(scene!);
      expect(report.valid, `Cena '${lesson.slug}' inválida: ${report.errors.join("; ")}`).toBe(
        true
      );
      expect(
        fingerprints.has(report.fingerprint),
        `Cena duplicada detectada para '${lesson.slug}'`
      ).toBe(false);
      fingerprints.add(report.fingerprint);

      // Verifica coerência entre duração total, inícios de etapa e avaliação nas fronteiras
      const total = getSceneTotalDurationMs(scene!);
      const starts = getStepStartTimesMs(scene!);
      expect(total).toBeGreaterThan(4000);
      expect(starts[0]).toBe(0);
      expect(starts[3]).toBeLessThan(total);

      const frameStart = evaluateSceneAtTime(scene!, 0);
      const frameEnd = evaluateSceneAtTime(scene!, total);
      expect(frameStart.stepIndex).toBe(0);
      expect(frameEnd.stepIndex).toBe(3);
    }

    expect(fingerprints.size).toBe(30);
  });

  it("garante determinismo temporal (equivalência ao buscar/retroceder) e bola coerente no meio do passe", () => {
    const scene = getPlaybookSceneBySlug("barcelona-guardiola")!;
    const starts = getStepStartTimesMs(scene);
    // Meio do passe da etapa 4 (Messi -> Villa)
    const midPassTime = starts[3] + Math.round(scene.steps[3].durationMs * 0.5);

    const forwardEval = evaluateSceneAtTime(scene, midPassTime);
    // Avaliar outro ponto (fim e início) e retornar ao mesmo instante produz resultado idêntico
    evaluateSceneAtTime(scene, getSceneTotalDurationMs(scene));
    evaluateSceneAtTime(scene, 0);
    const seekEval = evaluateSceneAtTime(scene, midPassTime);

    expect(seekEval).toEqual(forwardEval);
    expect(forwardEval.ballInFlight).toBe(true);
    expect(forwardEval.ball.x).toBeGreaterThan(70);
    expect(forwardEval.ball.x).toBeLessThan(93);
  });

  it("valida a coerência tática das 3 cenas de referência contrastantes (Guardiola, Sacchi e Tite)", () => {
    // 1. Barcelona de Guardiola: Messi recua em X na etapa 2, zagueiro avança na etapa 3 e ponta recebe na etapa 4
    const guardiola = getPlaybookSceneBySlug("barcelona-guardiola")!;
    const gStart = evaluateSceneAtTime(guardiola, 0);
    const gStarts = getStepStartTimesMs(guardiola);
    const gStep2End = evaluateSceneAtTime(guardiola, gStarts[2] - 1);
    const gStep3End = evaluateSceneAtTime(guardiola, gStarts[3] - 1);
    const gEnd = evaluateSceneAtTime(guardiola, getSceneTotalDurationMs(guardiola));

    const messiInit = gStart.actors.find((a) => a.actor.id === "b_messi")!;
    const messiStep2 = gStep2End.actors.find((a) => a.actor.id === "b_messi")!;
    expect(messiStep2.x).toBeLessThan(messiInit.x);

    const z1Init = gStart.actors.find((a) => a.actor.id === "r_z1")!;
    const z1Step3 = gStep3End.actors.find((a) => a.actor.id === "r_z1")!;
    expect(z1Step3.x).toBeLessThan(z1Init.x); // zagueiro saiu da linha atrás de Messi
    expect(gEnd.carrierId).toBe("b_pe"); // ponta recebeu o passe em profundidade

    // 2. Milan de Sacchi (11×11): distância vertical entre zaga e ataque diminui na etapa 3
    const sacchi = getPlaybookSceneBySlug("milan-sacchi")!;
    expect(sacchi.actors).toHaveLength(22);
    const sInit = evaluateSceneAtTime(sacchi, 0);
    const sStarts = getStepStartTimesMs(sacchi);
    const sStep3End = evaluateSceneAtTime(sacchi, sStarts[3] - 1);

    const distInit =
      sInit.actors.find((a) => a.actor.id === "m_a2")!.x -
      sInit.actors.find((a) => a.actor.id === "m_z2")!.x;
    const distStep3 =
      sStep3End.actors.find((a) => a.actor.id === "m_a2")!.x -
      sStep3End.actors.find((a) => a.actor.id === "m_z2")!.x;
    expect(distStep3).toBeLessThan(distInit);

    // 3. Corinthians de Tite: triângulo Fagner, Elias e Jadson com Elias infiltrando no fim
    const tite = getPlaybookSceneBySlug("corinthians-2015")!;
    const tInit = evaluateSceneAtTime(tite, 0);
    const tEnd = evaluateSceneAtTime(tite, getSceneTotalDurationMs(tite));
    expect(tEnd.actors.find((a) => a.actor.id === "elias")!.x).toBeGreaterThan(
      tInit.actors.find((a) => a.actor.id === "elias")!.x + 20
    );
    expect(tEnd.carrierId).toBe("elias");
  });

  it("busca sem acentos/caixa e combina filtros de coleção e fase", () => {
    expect(filterPlaybookLessons({ query: "gremio" }).map((l) => l.slug)).toEqual([
      "gremio-2017",
    ]);
    expect(filterPlaybookLessons({ query: "TELE SANTANA" }).map((l) => l.slug)).toEqual([
      "brasil-1982",
    ]);
    expect(filterPlaybookLessons({ query: "falso nove" }).map((l) => l.slug)).toEqual([
      "barcelona-guardiola",
    ]);
    expect(
      filterPlaybookLessons({ collection: "brasileirao", phase: "pressao" }).map(
        (l) => l.slug
      )
    ).toEqual(["flamengo-2019"]);
    expect(filterPlaybookLessons({ collection: "world" })).toHaveLength(20);
  });
});
