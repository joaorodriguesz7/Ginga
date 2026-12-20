import { describe, expect, it } from "vitest";
import {
  PlaybookCatalogSchema,
  PlaybookPhotoManifestSchema,
  PlaybookPlusCatalogSchema,
  PLAYBOOK_CHAPTER_ORDER,
} from "@ginga/contracts";
import {
  ALL_PLAYBOOK_SCENES,
  evaluateSceneAtTime,
  filterPlaybookEnrichedLessons,
  filterPlaybookLessons,
  formatCoachQuoteCredit,
  getPlaybookEnrichedLessonBySlug,
  getPlaybookLessonBySlug,
  getPlaybookLessonChaptersBySlug,
  getPlaybookSceneBySlug,
  getSceneTotalDurationMs,
  getStepStartTimesMs,
  PLAYBOOK_CATALOG,
  PLAYBOOK_ENRICHED_LESSONS,
  PLAYBOOK_LESSONS,
  PLAYBOOK_PHOTO_MANIFEST,
  PLAYBOOK_PLUS_CATALOG,
  PLAYBOOK_SCENES,
  validatePlaybookScene,
} from "@ginga/domain";

describe("GINGA Playbook — Catálogo (30 modelos), Complemento Plus e Motor 2D (90 cenas / 360 passos)", () => {
  it("valida 30 slugs (20+10), correspondência exata com Plus, Grêmio 2017 com Renato Gaúcho, 360 descrições e créditos", () => {
    expect(PlaybookCatalogSchema.safeParse(PLAYBOOK_CATALOG).success).toBe(true);
    expect(PlaybookPlusCatalogSchema.safeParse(PLAYBOOK_PLUS_CATALOG).success).toBe(true);
    expect(PlaybookPhotoManifestSchema.safeParse(PLAYBOOK_PHOTO_MANIFEST).success).toBe(true);

    expect(PLAYBOOK_LESSONS).toHaveLength(30);
    expect(PLAYBOOK_ENRICHED_LESSONS).toHaveLength(30);
    expect(PLAYBOOK_LESSONS.filter((l) => l.collection === "world")).toHaveLength(20);
    const br = PLAYBOOK_LESSONS.filter((l) => l.collection === "brasileirao");
    expect(br).toHaveLength(10);
    expect(br.map((l) => l.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

    const gremio = getPlaybookEnrichedLessonBySlug("gremio-2017")!;
    expect(gremio.lesson.coach).toBe("Renato Gaúcho");
    expect(gremio.plus.coachQuote?.author).toBe("Renato Gaúcho");

    // 360 descrições preenchidas (30 modelos × 3 capítulos × 4 passos) e fontes deduplicadas
    let totalStepDescriptions = 0;
    for (const item of PLAYBOOK_ENRICHED_LESSONS) {
      for (const s of [
        ...item.plus.preparation.steps,
        ...item.lesson.steps,
        ...item.plus.response.steps,
      ]) {
        expect(s.trim().length).toBeGreaterThan(8);
        totalStepDescriptions++;
      }
      expect(item.analysisSources.length).toBeGreaterThanOrEqual(1);
      expect(new Set(item.analysisSources).size).toBe(item.analysisSources.length);
      expect(item.contextSource.startsWith("https://")).toBe(true);
    }
    expect(totalStepDescriptions).toBe(360);

    // Regras de atribuição de citações (história oral, reprodução Folha e tradução livre)
    const pal73 = getPlaybookEnrichedLessonBySlug("palmeiras-1973")!;
    const pal73Credit = formatCoachQuoteCredit(pal73.plus.coachQuote!);
    expect(pal73Credit.speakerLabel).toBe("Oswaldo Brandão, segundo Alfredo Mostarda");

    const cru03 = getPlaybookEnrichedLessonBySlug("cruzeiro-2003")!;
    const cru03Credit = formatCoachQuoteCredit(cru03.plus.coachQuote!);
    expect(cru03Credit.noteLabel).toContain("reprodução da Folha");

    const hol74 = getPlaybookEnrichedLessonBySlug("holanda-1974")!;
    const hol74Credit = formatCoachQuoteCredit(hol74.plus.coachQuote!);
    expect(hol74Credit.noteLabel).toContain("tradução livre");

    // Cobertura fotográfica: aprovadas + pendentes = 30 slugs exatos, sem pendente publicada
    expect(
      PLAYBOOK_PHOTO_MANIFEST.approved.length +
        PLAYBOOK_PHOTO_MANIFEST.pending.length
    ).toBe(30);
    expect(getPlaybookLessonBySlug("slug-que-nao-existe")).toBeNull();
  });

  it("verifica automaticamente todas as 90 cenas (30×3): zero ausentes, zero duplicadas, limites 105×68, início/meio/fim e relógio determinístico", () => {
    expect(PLAYBOOK_SCENES).toHaveLength(30);
    expect(ALL_PLAYBOOK_SCENES).toHaveLength(90);

    const fingerprints = new Set<string>();

    for (const lesson of PLAYBOOK_LESSONS) {
      const chapters = getPlaybookLessonChaptersBySlug(lesson.slug);
      expect(chapters, `Capítulos ausentes para '${lesson.slug}'`).not.toBeNull();

      for (const chKey of PLAYBOOK_CHAPTER_ORDER) {
        const scene = chapters![chKey];
        const report = validatePlaybookScene(scene);
        expect(
          report.valid,
          `Cena '${lesson.slug}/${chKey}' inválida: ${report.errors.join("; ")}`
        ).toBe(true);

        const uniqueFp = `${chKey}::${report.fingerprint}`;
        expect(
          fingerprints.has(report.fingerprint),
          `Cena duplicada detectada em '${lesson.slug}/${chKey}'`
        ).toBe(false);
        fingerprints.add(report.fingerprint);
        expect(uniqueFp.length).toBeGreaterThan(10);

        // Início, meio e fim das ações + equivalência determinística ao retroceder
        const total = getSceneTotalDurationMs(scene);
        const starts = getStepStartTimesMs(scene);
        expect(total).toBeGreaterThan(4000);
        expect(starts[0]).toBe(0);
        expect(starts[3]).toBeLessThan(total);

        const frameStart = evaluateSceneAtTime(scene, 0);
        const midTime = Math.round(total * 0.5);
        const frameMidForward = evaluateSceneAtTime(scene, midTime);
        const frameEnd = evaluateSceneAtTime(scene, total);
        const frameMidBack = evaluateSceneAtTime(scene, midTime);

        expect(frameStart.stepIndex).toBe(0);
        expect(frameEnd.stepIndex).toBe(3);
        expect(frameMidBack).toEqual(frameMidForward);
        expect(frameMidForward.ball.x).toBeGreaterThanOrEqual(0);
        expect(frameMidForward.ball.x).toBeLessThanOrEqual(105);
        expect(frameMidForward.ball.y).toBeGreaterThanOrEqual(0);
        expect(frameMidForward.ball.y).toBeLessThanOrEqual(68);
      }
    }

    expect(fingerprints.size).toBe(90);
  });

  it("garante determinismo temporal no meio do passe e bola coerente em voo", () => {
    const scene = getPlaybookSceneBySlug("barcelona-guardiola")!;
    const starts = getStepStartTimesMs(scene);
    const midPassTime = starts[3] + Math.round(scene.steps[3].durationMs * 0.5);

    const forwardEval = evaluateSceneAtTime(scene, midPassTime);
    evaluateSceneAtTime(scene, getSceneTotalDurationMs(scene));
    evaluateSceneAtTime(scene, 0);
    const seekEval = evaluateSceneAtTime(scene, midPassTime);

    expect(seekEval).toEqual(forwardEval);
    expect(forwardEval.ballInFlight).toBe(true);
    expect(forwardEval.ball.x).toBeGreaterThan(70);
    expect(forwardEval.ball.x).toBeLessThan(93);
  });

  it("valida os critérios táticos específicos de Holanda 1974, Grêmio 2017 e Barcelona de Guardiola nos 3 capítulos", () => {
    // 1. Holanda 1974: Prep (zagueiro sobe, volante cobre); Resp (linha sobe no passo 3 e recua no passo 4)
    const hol = getPlaybookLessonChaptersBySlug("holanda-1974")!;
    const hPrepStart = evaluateSceneAtTime(hol.preparation, 0);
    const hPrepStarts = getStepStartTimesMs(hol.preparation);
    const hPrepStep2 = evaluateSceneAtTime(hol.preparation, hPrepStarts[2] - 1);
    expect(hPrepStep2.actors.find((a) => a.actor.id === "z_h")!.x).toBeGreaterThan(
      hPrepStart.actors.find((a) => a.actor.id === "z_h")!.x + 15
    );
    expect(hPrepStep2.actors.find((a) => a.actor.id === "vol")!.x).toBeLessThan(
      hPrepStart.actors.find((a) => a.actor.id === "vol")!.x - 5
    );

    const hRespStart = evaluateSceneAtTime(hol.response, 0);
    const hRespStarts = getStepStartTimesMs(hol.response);
    const hRespStep3 = evaluateSceneAtTime(hol.response, hRespStarts[3] - 1);
    const hRespStep4 = evaluateSceneAtTime(hol.response, getSceneTotalDurationMs(hol.response));
    const zInitX = hRespStart.actors.find((a) => a.actor.id === "z_h1")!.x;
    const zUpX = hRespStep3.actors.find((a) => a.actor.id === "z_h1")!.x;
    const zDropX = hRespStep4.actors.find((a) => a.actor.id === "z_h1")!.x;
    expect(zUpX).toBeGreaterThan(zInitX + 8); // linha sobe com rival de costas
    expect(zDropX).toBeLessThan(zUpX - 10); // linha recua quando rival ergue a cabeça

    // 2. Grêmio 2017: Prep (Michel apoia Arthur e devolve de frente); Resp (Ramiro, Edílson e Barrios libertam Luan)
    const gre = getPlaybookLessonChaptersBySlug("gremio-2017")!;
    expect(gre.preparation.actors.some((a) => a.id === "michel")).toBe(true);
    expect(gre.preparation.actors.some((a) => a.id === "arthur")).toBe(true);
    const gPrepEnd = evaluateSceneAtTime(gre.preparation, getSceneTotalDurationMs(gre.preparation));
    expect(gPrepEnd.carrierId).toBe("arthur");

    expect(gre.response.actors.some((a) => a.id === "ramiro")).toBe(true);
    expect(gre.response.actors.some((a) => a.id === "edilson")).toBe(true);
    expect(gre.response.actors.some((a) => a.id === "barrios")).toBe(true);
    const gRespStart = evaluateSceneAtTime(gre.response, 0);
    const gRespEnd = evaluateSceneAtTime(gre.response, getSceneTotalDurationMs(gre.response));
    expect(gRespEnd.carrierId).toBe("luan");
    expect(gRespEnd.actors.find((a) => a.actor.id === "luan")!.x).toBeGreaterThan(
      gRespStart.actors.find((a) => a.actor.id === "luan")!.x + 10
    );

    // 3. Barcelona de Guardiola (11×11): Mecanismo (zagueiro sai atrás de Messi -> ponta recebe) vs Resposta (zagueiro fica na linha -> Messi gira e inverte ao lado oposto)
    const bar = getPlaybookLessonChaptersBySlug("barcelona-guardiola")!;
    const mechStarts = getStepStartTimesMs(bar.mechanism);
    const mechInitZ = evaluateSceneAtTime(bar.mechanism, 0).actors.find((a) => a.actor.id === "r_z1")!.x;
    const mechStep3Z = evaluateSceneAtTime(bar.mechanism, mechStarts[3] - 1).actors.find((a) => a.actor.id === "r_z1")!.x;
    expect(mechStep3Z).toBeLessThan(mechInitZ - 4); // zagueiro saiu
    expect(evaluateSceneAtTime(bar.mechanism, getSceneTotalDurationMs(bar.mechanism)).carrierId).toBe("b_pe");

    const respStarts = getStepStartTimesMs(bar.response);
    const respInitZ = evaluateSceneAtTime(bar.response, 0).actors.find((a) => a.actor.id === "r_z1")!.x;
    const respStep1Z = evaluateSceneAtTime(bar.response, respStarts[1] - 1).actors.find((a) => a.actor.id === "r_z1")!.x;
    expect(respStep1Z).toBe(respInitZ); // zagueiro manteve a linha
    expect(evaluateSceneAtTime(bar.response, getSceneTotalDurationMs(bar.response)).carrierId).toBe("b_pd");

    // 4. Milan de Sacchi (11×11) & Corinthians de Tite preservados
    const sacchi = getPlaybookSceneBySlug("milan-sacchi")!;
    expect(sacchi.actors).toHaveLength(22);
    const tite = getPlaybookSceneBySlug("corinthians-2015")!;
    expect(evaluateSceneAtTime(tite, getSceneTotalDurationMs(tite)).carrierId).toBe("elias");
  });

  it("busca sem acentos/caixa por filosofia, conceito, equipe e treinador", () => {
    expect(filterPlaybookEnrichedLessons({ query: "futebol total" }).map((i) => i.lesson.slug)).toEqual([
      "holanda-1974",
    ]);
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
