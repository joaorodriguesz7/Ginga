import type { PlaybookScene } from "@ginga/contracts";
import { buildPlaybookScene } from "./sceneBuilder";

/**
 * 10 cenas do Capítulo 3 (Resposta, passos 9–12) dos modelos mundiais 11–20 (2008–2026).
 */
export const WORLD_B_RESP_SCENES: PlaybookScene[] = [
  // 11. Barcelona de Guardiola — Se o zagueiro ficar na linha (11×11 — CRITÉRIO DE REVISÃO!)
  buildPlaybookScene({
    slug: "barcelona-guardiola",
    isReducedClip: false,
    scopeNote: "Equipe completa (11×11) · resposta quando o zagueiro não segue Messi",
    contextSummary:
      "Quando o zagueiro mantém a linha em vez de perseguir o falso nove, Messi gira livre, Iniesta fixa o volante e a condução abre a inversão ao lado oposto.",
    homeColor: "#2F6BFF",
    awayColor: "#E2E8F0",
    actors: [
      { id: "b_gk", side: "home", number: "1", role: "gk", pos: [8, 34] },
      { id: "b_le", side: "home", number: "22", label: "Abidal", pos: [41, 12] },
      { id: "b_z1", side: "home", number: "5", label: "Puyol", pos: [39, 27] },
      { id: "b_z2", side: "home", number: "3", label: "Piqué", pos: [39, 42] },
      { id: "b_ld", side: "home", number: "2", label: "Alves", pos: [55, 59] },
      { id: "b_vol", side: "home", number: "16", label: "Busquets", pos: [51, 35] },
      { id: "b_ini", side: "home", number: "8", label: "Iniesta", pos: [63, 21] },
      { id: "b_xavi", side: "home", number: "6", label: "Xavi", pos: [60, 46] },
      { id: "b_pe", side: "home", number: "7", label: "Villa", pos: [77, 9] },
      { id: "b_messi", side: "home", number: "10", label: "Messi", pos: [68, 35] },
      { id: "b_pd", side: "home", number: "17", label: "Pedro", pos: [77, 58] },
      { id: "r_gk", side: "away", number: "1", role: "gk", pos: [98, 34] },
      { id: "r_ld", side: "away", number: "2", pos: [83, 13] },
      { id: "r_z1", side: "away", number: "4", pos: [83, 28] },
      { id: "r_z2", side: "away", number: "5", pos: [83, 41] },
      { id: "r_le", side: "away", number: "3", pos: [83, 55] },
      { id: "r_md", side: "away", number: "7", pos: [68, 14] },
      { id: "r_mc1", side: "away", number: "6", pos: [69, 26] },
      { id: "r_mc2", side: "away", number: "8", pos: [69, 44] },
      { id: "r_me", side: "away", number: "11", pos: [68, 55] },
      { id: "r_a1", side: "away", number: "9", pos: [57, 27] },
      { id: "r_a2", side: "away", number: "10", pos: [57, 44] },
    ],
    steps: [
      {
        durationMs: 2900,
        // Zagueiro r_z1 NÃO sai: mantém a linha defensiva em x=83!
        move: { r_z1: [83, 29], r_z2: [83, 41], b_messi: [67, 35] },
        ball: { kind: "pass", fromActorId: "b_xavi", toActorId: "b_messi", startFrac: 0.18, endFrac: 0.82, curveOffsetY: -1 },
        drawings: [
          { kind: "pass", from: [60, 46], to: [67, 35], label: "Zagueiro fica na linha" },
        ],
        zone: [78, 23, 10, 24, "LINHA MANTIDA (SEM SAIR)"],
      },
      {
        durationMs: 3000,
        move: { b_messi: [71, 35], r_mc2: [70, 43] },
        ball: { kind: "carry", carrierId: "b_messi" },
        drawings: [
          { kind: "run", from: [67, 35], to: [71, 35], label: "Messi recebe e gira livre" },
        ],
        zone: [65, 29, 13, 13, "GIRO SEM PRESSÃO NAS COSTAS"],
      },
      {
        durationMs: 3000,
        move: { b_ini: [74, 23], r_mc1: [73, 25], b_messi: [74, 34] },
        ball: { kind: "carry", carrierId: "b_messi" },
        drawings: [
          { kind: "run", from: [63, 21], to: [74, 23], curveOffsetY: 2, label: "Interior impede dobra do volante" },
          { kind: "pressure", from: [69, 26], to: [73, 25] },
        ],
        zone: [67, 18, 13, 14, "VOLANTE PRESO POR INIESTA"],
      },
      {
        durationMs: 3200,
        move: { b_messi: [78, 36], r_z2: [80, 39], b_pd: [89, 53], r_le: [85, 53], r_gk: [96, 36] },
        ball: { kind: "pass", fromActorId: "b_messi", toActorId: "b_pd", startFrac: 0.22, endFrac: 0.86, curveOffsetY: 3 },
        drawings: [
          { kind: "run", from: [74, 34], to: [78, 36], label: "Conduz até atrair zagueiro" },
          { kind: "pass", from: [78, 36], to: [89, 53], curveOffsetY: 3, label: "Solta no lado oposto" },
        ],
        zone: [80, 46, 16, 16, "LADO OPOSTO ACIONADO"],
      },
    ],
  }),

  // 12. Inter 2010 — Se Sneijder estiver bloqueado
  buildPlaybookScene({
    slug: "inter-2010",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · saída direta no pivô de Milito",
    contextSummary:
      "Quando o rival bloqueia Sneijder, o volante aciona Milito de costas, o atacante amortece de frente e Eto'o dispara no corredor oposto.",
    actors: [
      { id: "vol", side: "home", number: "19", label: "Cambiasso", pos: [31, 42] },
      { id: "sneijder", side: "home", number: "10", label: "Sneijder", pos: [48, 36] },
      { id: "milito", side: "home", number: "22", label: "Milito", pos: [62, 34] },
      { id: "ext", side: "home", number: "9", label: "Eto'o", pos: [54, 16] },
      { id: "lat", side: "home", number: "13", label: "Maicon", pos: [36, 56] },
      { id: "r_vol", side: "away", number: "6", pos: [45, 37] },
      { id: "r_z1", side: "away", number: "4", pos: [67, 34] },
      { id: "r_ld", side: "away", number: "2", pos: [66, 17] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [98, 34] },
    ],
    steps: [
      {
        move: { r_vol: [43, 38], vol: [33, 41] },
        ball: { kind: "carry", carrierId: "vol" },
        drawings: [
          { kind: "pressure", from: [45, 37], to: [43, 38], label: "Primeiro passe no 10 bloqueado" },
        ],
        zone: [39, 31, 14, 13, "SNEIJDER FECHADO"],
      },
      {
        move: { milito: [59, 35], r_z1: [64, 35] },
        ball: { kind: "pass", fromActorId: "vol", toActorId: "milito", startFrac: 0.16, endFrac: 0.84, curveOffsetY: -2 },
        drawings: [
          { kind: "pass", from: [33, 41], to: [59, 35], curveOffsetY: -2, label: "Passe direto em Milito" },
        ],
        zone: [54, 29, 14, 13, "PIVÔ DE COSTAS"],
      },
      {
        move: { sneijder: [55, 39], r_vol: [49, 41] },
        ball: { kind: "pass", fromActorId: "milito", toActorId: "sneijder", startFrac: 0.18, endFrac: 0.82, curveOffsetY: 1 },
        drawings: [
          { kind: "run", from: [48, 36], to: [55, 39], label: "Meia chega de frente" },
          { kind: "pass", from: [59, 35], to: [55, 39], label: "Amortecimento" },
        ],
        zone: [50, 32, 14, 14, "DESCARGA DE FRENTE"],
      },
      {
        move: { ext: [82, 14], r_ld: [77, 19], gk: [96, 30] },
        ball: { kind: "pass", fromActorId: "sneijder", toActorId: "ext", startFrac: 0.16, endFrac: 0.86, curveOffsetY: -3 },
        drawings: [
          { kind: "run", from: [54, 16], to: [82, 14], label: "Extremo distante dispara" },
          { kind: "pass", from: [55, 39], to: [82, 14], curveOffsetY: -3, label: "Lançamento no corredor" },
        ],
        zone: [74, 8, 16, 15, "CORREDOR ABERTO"],
      },
    ],
  }),

  // 13. Espanha 2012 — Se o lateral for acompanhado
  buildPlaybookScene({
    slug: "espanha-2012",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · tabela Iniesta–Fàbregas quando Alba é marcado",
    contextSummary:
      "Se o ponta rival segue Jordi Alba até o fundo, Iniesta fica livre por dentro, tabela com Fàbregas e conduz até a entrada da área.",
    actors: [
      { id: "xavi", side: "home", number: "8", label: "Xavi", pos: [57, 34] },
      { id: "alba", side: "home", number: "18", label: "J. Alba", pos: [65, 10] },
      { id: "iniesta", side: "home", number: "6", label: "Iniesta", pos: [66, 25] },
      { id: "fabregas", side: "home", number: "10", label: "Fàbregas", pos: [79, 30] },
      { id: "silva", side: "home", number: "21", label: "Silva", pos: [77, 47] },
      { id: "r_md", side: "away", number: "7", pos: [68, 12] },
      { id: "r_mc", side: "away", number: "6", pos: [68, 36] },
      { id: "r_z1", side: "away", number: "4", pos: [84, 27] },
      { id: "r_z2", side: "away", number: "5", pos: [84, 41] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [98, 34] },
    ],
    steps: [
      {
        move: { alba: [82, 9], r_md: [83, 11] },
        ball: { kind: "carry", carrierId: "xavi" },
        drawings: [
          { kind: "run", from: [65, 10], to: [82, 9], label: "Alba seguido até o fundo" },
          { kind: "pressure", from: [68, 12], to: [83, 11] },
        ],
        zone: [72, 6, 16, 10, "CORREDOR ACOMPANHADO"],
      },
      {
        move: { iniesta: [71, 24], r_mc: [69, 34] },
        ball: { kind: "pass", fromActorId: "xavi", toActorId: "iniesta", startFrac: 0.16, endFrac: 0.82, curveOffsetY: -1 },
        drawings: [
          { kind: "pass", from: [57, 34], to: [71, 24], label: "Iniesta livre por dentro" },
        ],
        zone: [65, 19, 14, 13, "MEIA LIVRE POR DENTRO"],
      },
      {
        move: { fabregas: [77, 29], iniesta: [76, 23] },
        ball: { kind: "pass", fromActorId: "iniesta", toActorId: "fabregas", startFrac: 0.18, endFrac: 0.8, curveOffsetY: 1 },
        drawings: [
          { kind: "run", from: [79, 30], to: [77, 29], label: "Fàbregas aproxima" },
          { kind: "pass", from: [71, 24], to: [77, 29], label: "Tabela curta" },
        ],
        zone: [71, 22, 13, 13, "PAREDE NO INTERVALO"],
      },
      {
        move: { iniesta: [84, 24], r_z1: [86, 28], gk: [96, 32] },
        ball: { kind: "pass", fromActorId: "fabregas", toActorId: "iniesta", startFrac: 0.14, endFrac: 0.82, curveOffsetY: -1 },
        drawings: [
          { kind: "pass", from: [77, 29], to: [84, 24], label: "Devolução de primeira" },
          { kind: "run", from: [76, 23], to: [84, 24], label: "Condução até a área" },
        ],
        zone: [78, 18, 14, 14, "ENTRADA DA ÁREA LIVRE"],
      },
    ],
  }),

  // 14. Bayern 2013 — Se o rival fechar o corte para dentro
  buildPlaybookScene({
    slug: "bayern-2013",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · ultrapassagem de Lahm e chegada de Müller",
    contextSummary:
      "Com o corte de Robben fechado por dentro, Lahm ultrapassa por fora, chega à linha de fundo e aciona a corrida de Müller atrás do primeiro zagueiro.",
    actors: [
      { id: "robben", side: "home", number: "10", label: "Robben", pos: [73, 52] },
      { id: "lahm", side: "home", number: "21", label: "Lahm", pos: [65, 59] },
      { id: "meia", side: "home", number: "25", label: "Müller", pos: [74, 34] },
      { id: "mandzu", side: "home", number: "9", label: "Mandžukić", pos: [83, 41] },
      { id: "v2", side: "home", number: "31", label: "Schweinsteiger", pos: [62, 42] },
      { id: "r_le", side: "away", number: "3", pos: [77, 49] },
      { id: "r_v", side: "away", number: "6", pos: [75, 43] },
      { id: "r_z1", side: "away", number: "4", pos: [86, 42] },
      { id: "r_z2", side: "away", number: "5", pos: [87, 30] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [98, 35] },
    ],
    steps: [
      {
        move: { r_le: [76, 50], robben: [75, 52] },
        ball: { kind: "carry", carrierId: "robben" },
        drawings: [
          { kind: "pressure", from: [77, 49], to: [76, 50], label: "Fecha corte para o pé esquerdo" },
        ],
        zone: [71, 46, 12, 12, "CORTE INTERNO FECHADO"],
      },
      {
        move: { lahm: [83, 60], r_v: [79, 52] },
        ball: { kind: "carry", carrierId: "robben" },
        drawings: [
          { kind: "run", from: [65, 59], to: [83, 60], curveOffsetY: 2, label: "Lahm acelera por fora" },
          { kind: "pressure", from: [75, 43], to: [79, 52], label: "Obriga 2º defensor a sair" },
        ],
        zone: [74, 52, 15, 13, "ULTRAPASSAGEM EXTERNA"],
      },
      {
        move: { lahm: [94, 57], r_le: [89, 54], mandzu: [89, 43] },
        ball: { kind: "pass", fromActorId: "robben", toActorId: "lahm", startFrac: 0.14, endFrac: 0.82, curveOffsetY: 2 },
        drawings: [
          { kind: "pass", from: [75, 52], to: [94, 57], curveOffsetY: 2, label: "Passe na ultrapassagem" },
          { kind: "run", from: [83, 60], to: [94, 57], label: "Chega à linha de fundo" },
        ],
        zone: [86, 50, 15, 13, "LINHA DE FUNDO GANHA"],
      },
      {
        move: { meia: [90, 35], r_z1: [90, 42], r_z2: [91, 29], gk: [97, 38] },
        ball: { kind: "pass", fromActorId: "lahm", toActorId: "meia", startFrac: 0.18, endFrac: 0.86, curveOffsetY: -1 },
        drawings: [
          { kind: "run", from: [74, 34], to: [90, 35], label: "Müller atrás do 1º zagueiro" },
          { kind: "pass", from: [94, 57], to: [90, 35], label: "Bola rasteira para trás" },
        ],
        zone: [84, 29, 13, 14, "ESPAÇO ATRÁS DO 1º ZAGUEIRO"],
      },
    ],
  }),

  // 15. Atlético 2014 — Se o rival inverter rápido (11×11)
  buildPlaybookScene({
    slug: "atletico-2014",
    isReducedClip: false,
    scopeNote: "Equipe completa (11×11) · basculação rápida contra inversão",
    contextSummary:
      "Quando o rival devolve ao zagueiro e vira o lado antes do cerco, o bloco desliza junto: o lateral retarda, o volante cobre o intervalo e o meia chega.",
    homeColor: "#EF4444",
    awayColor: "#E2E8F0",
    actors: [
      { id: "a_gk", side: "home", number: "13", role: "gk", pos: [11, 34] },
      { id: "a_le", side: "home", number: "3", label: "Filipe", pos: [34, 13] },
      { id: "a_z1", side: "home", number: "2", label: "Godín", pos: [31, 24] },
      { id: "a_z2", side: "home", number: "23", label: "Miranda", pos: [31, 36] },
      { id: "a_ld", side: "home", number: "20", label: "Juanfran", pos: [32, 48] },
      { id: "a_me", side: "home", number: "6", label: "Koke", pos: [52, 13] },
      { id: "a_v1", side: "home", number: "14", label: "Gabi", pos: [46, 25] },
      { id: "a_v2", side: "home", number: "5", label: "Tiago", pos: [45, 36] },
      { id: "a_md", side: "home", number: "10", label: "Arda", pos: [46, 46] },
      { id: "a_at1", side: "home", number: "19", label: "D. Costa", pos: [60, 22] },
      { id: "a_at2", side: "home", number: "9", label: "Villa", pos: [59, 34] },
      { id: "r_gk", side: "away", number: "1", role: "gk", pos: [97, 34] },
      { id: "r_ld", side: "away", number: "2", pos: [59, 10] },
      { id: "r_z1", side: "away", number: "4", pos: [73, 25] },
      { id: "r_z2", side: "away", number: "5", pos: [73, 43] },
      { id: "r_le", side: "away", number: "3", pos: [61, 58] },
      { id: "r_v1", side: "away", number: "6", pos: [63, 35] },
      { id: "r_v2", side: "away", number: "8", pos: [52, 23] },
      { id: "r_10", side: "away", number: "10", pos: [51, 47] },
      { id: "r_pe", side: "away", number: "11", pos: [41, 12] },
      { id: "r_pd", side: "away", number: "7", pos: [41, 57] },
      { id: "r_9", side: "away", number: "9", pos: [35, 34] },
    ],
    steps: [
      {
        move: { r_z2: [72, 43], r_le: [59, 58] },
        ball: { kind: "pass", fromActorId: "r_ld", toActorId: "r_z2", startFrac: 0.14, endFrac: 0.84, curveOffsetY: 4 },
        drawings: [
          { kind: "pass", from: [59, 10], to: [72, 43], curveOffsetY: 4, label: "Rival muda de lado" },
        ],
        zone: [58, 12, 20, 36, "ESCAPE DO CERCO"],
      },
      {
        move: { a_md: [53, 55], r_le: [56, 58], a_at2: [61, 44] },
        ball: { kind: "pass", fromActorId: "r_z2", toActorId: "r_le", startFrac: 0.14, endFrac: 0.78, curveOffsetY: 2 },
        drawings: [
          { kind: "pass", from: [72, 43], to: [56, 58] },
          { kind: "run", from: [46, 46], to: [53, 55], label: "Meia oposto corre ao portador" },
        ],
        zone: [48, 48, 15, 16, "PERCURSO DO MEIA OPOSTO"],
      },
      {
        move: { a_ld: [37, 54], a_v2: [43, 46], r_pd: [42, 56] },
        ball: { kind: "carry", carrierId: "r_le" },
        drawings: [
          { kind: "pressure", from: [32, 48], to: [37, 54], label: "Lateral retarda duelo" },
          { kind: "run", from: [45, 36], to: [43, 46], label: "Volante ocupa intervalo" },
        ],
        zone: [34, 42, 16, 18, "INTERVALO PROTEGIDO"],
      },
      {
        move: {
          a_le: [31, 21],
          a_z1: [30, 32],
          a_z2: [30, 43],
          a_v1: [44, 34],
          a_me: [46, 26],
          a_md: [54, 56],
        },
        ball: { kind: "carry", carrierId: "r_le" },
        drawings: [
          { kind: "run", from: [31, 24], to: [30, 32], label: "Bloco recompõe o centro" },
          { kind: "run", from: [52, 13], to: [46, 26] },
        ],
        zone: [28, 22, 22, 34, "RECOMPOSIÇÃO EM BLOCO"],
      },
    ],
  }),

  // 16. Liverpool de Klopp — Se o primeiro cerco falhar
  buildPlaybookScene({
    slug: "liverpool-klopp",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · contenção de Fabinho e fechamento do lateral oposto",
    contextSummary:
      "Quando o rival supera o primeiro cerco de três, Fabinho temporiza sem dar bote seco, Robertson fecha por dentro e o time recompõe atrás da bola.",
    homeColor: "#EF4444",
    actors: [
      { id: "fabinho", side: "home", number: "3", label: "Fabinho", pos: [54, 41] },
      { id: "robbo", side: "home", number: "26", label: "Robertson", pos: [48, 14] },
      { id: "vvd", side: "home", number: "4", label: "Van Dijk", pos: [35, 34] },
      { id: "hendo", side: "home", number: "14", label: "Henderson", pos: [66, 49] },
      { id: "salah", side: "home", number: "11", label: "Salah", pos: [73, 52] },
      { id: "r_v", side: "away", number: "6", pos: [70, 50] },
      { id: "r_10", side: "away", number: "10", pos: [57, 46] },
      { id: "r_9", side: "away", number: "9", pos: [44, 31] },
      { id: "r_ext", side: "away", number: "7", pos: [47, 17] },
    ],
    steps: [
      {
        move: { r_10: [55, 45], hendo: [65, 48] },
        ball: { kind: "pass", fromActorId: "r_v", toActorId: "r_10", startFrac: 0.14, endFrac: 0.78, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [70, 50], to: [55, 45], label: "Passe supera o 1º cerco" },
        ],
        zone: [52, 40, 16, 14, "CERCO SUPERADO"],
      },
      {
        move: { fabinho: [47, 42], r_10: [50, 44] },
        ball: { kind: "carry", carrierId: "r_10" },
        drawings: [
          { kind: "pressure", from: [54, 41], to: [47, 42], label: "Volante atrasa sem bote isolado" },
        ],
        zone: [43, 36, 14, 14, "TEMPORIZAÇÃO CENTRAL"],
      },
      {
        move: { robbo: [38, 25], vvd: [33, 36], r_9: [39, 32] },
        ball: { kind: "carry", carrierId: "r_10" },
        drawings: [
          { kind: "run", from: [48, 14], to: [38, 25], label: "Lateral oposto fecha por dentro" },
        ],
        zone: [31, 22, 13, 19, "PROTEÇÃO AO ZAGUEIRO"],
      },
      {
        move: { hendo: [49, 49], salah: [56, 51], fabinho: [44, 43], r_10: [47, 45] },
        ball: { kind: "carry", carrierId: "r_10" },
        drawings: [
          { kind: "run", from: [65, 48], to: [49, 49], label: "Bloco recompõe atrás da bola" },
          { kind: "run", from: [73, 52], to: [56, 51] },
        ],
        zone: [33, 25, 22, 28, "BLOCO RECOMPOSTO"],
      },
    ],
  }),

  // 17. Manchester City 2023 — Se o meia acompanhar Stones (11×11)
  buildPlaybookScene({
    slug: "city-2023",
    isReducedClip: false,
    scopeNote: "Equipe completa (11×11) · ataque ao espaço atrás do meia que persegue Stones",
    contextSummary:
      "Quando o meia rival sobe para marcar Stones, De Bruyne ocupa as costas dele, recebe o passe direto do zagueiro e aciona Bernardo Silva aberto.",
    homeColor: "#00D1FF",
    awayColor: "#E2E8F0",
    actors: [
      { id: "c_gk", side: "home", number: "31", role: "gk", pos: [12, 34] },
      { id: "c_le", side: "home", number: "6", label: "Aké", pos: [32, 18] },
      { id: "c_z1", side: "home", number: "3", label: "R. Dias", pos: [30, 34] },
      { id: "c_ld", side: "home", number: "25", label: "Akanji", pos: [33, 50] },
      { id: "c_rodri", side: "home", number: "16", label: "Rodri", pos: [46, 27] },
      { id: "c_stones", side: "home", number: "5", label: "Stones", pos: [47, 43] },
      { id: "c_gundo", side: "home", number: "8", label: "Gündogan", pos: [62, 22] },
      { id: "c_kdb", side: "home", number: "17", label: "De Bruyne", pos: [65, 44] },
      { id: "c_pe", side: "home", number: "10", label: "Grealish", pos: [73, 9] },
      { id: "c_pd", side: "home", number: "20", label: "B. Silva", pos: [74, 60] },
      { id: "c_9", side: "home", number: "9", label: "Haaland", pos: [79, 34] },
      { id: "r_gk", side: "away", number: "1", role: "gk", pos: [98, 34] },
      { id: "r_ld", side: "away", number: "2", pos: [81, 13] },
      { id: "r_z1", side: "away", number: "4", pos: [83, 28] },
      { id: "r_z2", side: "away", number: "5", pos: [83, 41] },
      { id: "r_le", side: "away", number: "3", pos: [81, 55] },
      { id: "r_md", side: "away", number: "7", pos: [65, 15] },
      { id: "r_mc1", side: "away", number: "6", pos: [60, 28] },
      { id: "r_mc2", side: "away", number: "8", pos: [60, 43] },
      { id: "r_me", side: "away", number: "11", pos: [66, 54] },
      { id: "r_a1", side: "away", number: "9", pos: [43, 29] },
      { id: "r_a2", side: "away", number: "10", pos: [44, 41] },
    ],
    steps: [
      {
        move: { r_mc2: [50, 44], c_ld: [35, 50] },
        ball: { kind: "carry", carrierId: "c_ld" },
        drawings: [
          { kind: "pressure", from: [60, 43], to: [50, 44], label: "Meia sobe em Stones" },
        ],
        zone: [44, 37, 14, 13, "STONES PERSEGUIDO"],
      },
      {
        move: { c_kdb: [61, 45], r_me: [66, 52] },
        ball: { kind: "carry", carrierId: "c_ld" },
        drawings: [
          { kind: "run", from: [65, 44], to: [61, 45], label: "Interior ocupa o espaço aberto" },
        ],
        zone: [56, 39, 14, 14, "ENTRELINHAS VAZIA"],
      },
      {
        move: { c_kdb: [64, 46], r_le: [75, 50] },
        ball: { kind: "pass", fromActorId: "c_ld", toActorId: "c_kdb", startFrac: 0.16, endFrac: 0.84, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [35, 50], to: [64, 46], label: "Zagueiro busca interior direto" },
          { kind: "pressure", from: [81, 55], to: [75, 50], label: "Lateral rival sai no meia" },
        ],
        zone: [59, 41, 16, 14, "PASSE VERTICAL DIRETO"],
      },
      {
        move: { c_pd: [84, 60], c_9: [86, 36], r_gk: [96, 36] },
        ball: { kind: "pass", fromActorId: "c_kdb", toActorId: "c_pd", startFrac: 0.16, endFrac: 0.84, curveOffsetY: 2 },
        drawings: [
          { kind: "pass", from: [64, 46], to: [84, 60], curveOffsetY: 2, label: "Ponta recebe livre aberto" },
          { kind: "run", from: [74, 60], to: [84, 60] },
        ],
        zone: [76, 53, 16, 13, "LARGURA MÁXIMA LIVRE"],
      },
    ],
  }),

  // 18. Real Madrid de Ancelotti — Se o volante seguir Bellingham
  buildPlaybookScene({
    slug: "real-ancelotti",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · inversão para Rodrygo quando Bellingham arrasta o volante",
    contextSummary:
      "Quando o volante acompanha Bellingham até a área, Valverde conduz à frente da defesa e inverte para Rodrygo sem dobra defensiva.",
    actors: [
      { id: "valverde", side: "home", number: "15", label: "Valverde", pos: [57, 37] },
      { id: "kroos", side: "home", number: "8", label: "Kroos", pos: [51, 24] },
      { id: "bellingham", side: "home", number: "5", label: "Bellingham", pos: [70, 32] },
      { id: "vini", side: "home", number: "7", label: "Vinícius", pos: [75, 13] },
      { id: "rodrygo", side: "home", number: "11", label: "Rodrygo", pos: [74, 57] },
      { id: "r_v", side: "away", number: "6", pos: [69, 34] },
      { id: "r_z1", side: "away", number: "4", pos: [83, 28] },
      { id: "r_z2", side: "away", number: "5", pos: [83, 40] },
      { id: "r_le", side: "away", number: "3", pos: [80, 52] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [98, 34] },
    ],
    steps: [
      {
        move: { bellingham: [82, 33], r_v: [80, 34] },
        ball: { kind: "carry", carrierId: "valverde" },
        drawings: [
          { kind: "run", from: [70, 32], to: [82, 33], label: "1ª corrida leva o volante" },
          { kind: "pressure", from: [69, 34], to: [80, 34] },
        ],
        zone: [74, 27, 14, 14, "VOLANTE ARRASTADO"],
      },
      {
        move: { valverde: [70, 36], kroos: [57, 26] },
        ball: { kind: "carry", carrierId: "valverde" },
        drawings: [
          { kind: "run", from: [57, 37], to: [70, 36], label: "Interior conduz livre" },
        ],
        zone: [62, 30, 15, 13, "ESPAÇO À FRENTE DA DEFESA"],
      },
      {
        move: { bellingham: [81, 35], r_v: [79, 36], r_z2: [84, 40] },
        ball: { kind: "carry", carrierId: "valverde" },
        drawings: [
          { kind: "run", from: [82, 33], to: [81, 35], label: "Prende marcador no centro" },
        ],
        zone: [76, 30, 13, 14, "CENTRO FIXADO"],
      },
      {
        move: { rodrygo: [84, 57], r_le: [82, 53], gk: [96, 36] },
        ball: { kind: "pass", fromActorId: "valverde", toActorId: "rodrygo", startFrac: 0.16, endFrac: 0.84, curveOffsetY: 3 },
        drawings: [
          { kind: "pass", from: [70, 36], to: [84, 57], curveOffsetY: 3, label: "Inversão sem dobra" },
          { kind: "run", from: [74, 57], to: [84, 57] },
        ],
        zone: [76, 49, 16, 15, "RODRYGO NO 1 CONTRA 1"],
      },
    ],
  }),

  // 19. Bayer Leverkusen 2024 — Se a defesa já esperava a inversão
  buildPlaybookScene({
    slug: "leverkusen-2024",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · infiltração interior de Grimaldo",
    contextSummary:
      "Quando o lateral vigia Frimpong de perto, Wirtz tabela com o centroavante no intervalo e Grimaldo ataca a entrada da área.",
    actors: [
      { id: "frimpong", side: "home", number: "30", label: "Frimpong", pos: [74, 59] },
      { id: "wirtz", side: "home", number: "10", label: "Wirtz", pos: [68, 43] },
      { id: "c9", side: "home", number: "22", label: "Boniface", pos: [80, 36] },
      { id: "grimaldo", side: "home", number: "20", label: "Grimaldo", pos: [66, 17] },
      { id: "xhaka", side: "home", number: "34", label: "Xhaka", pos: [57, 36] },
      { id: "r_le", side: "away", number: "3", pos: [76, 56] },
      { id: "r_z2", side: "away", number: "5", pos: [84, 42] },
      { id: "r_z1", side: "away", number: "4", pos: [84, 29] },
      { id: "r_ld", side: "away", number: "2", pos: [81, 16] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [98, 34] },
    ],
    steps: [
      {
        move: { r_le: [76, 58], frimpong: [76, 60] },
        ball: { kind: "carry", carrierId: "xhaka" },
        drawings: [
          { kind: "pressure", from: [76, 56], to: [76, 58], label: "Lateral cola em Frimpong" },
        ],
        zone: [71, 52, 13, 12, "INVERSÃO ANTECIPADA"],
      },
      {
        move: { frimpong: [79, 61], r_le: [79, 58] },
        ball: { kind: "pass", fromActorId: "xhaka", toActorId: "wirtz", startFrac: 0.18, endFrac: 0.82, curveOffsetY: 1 },
        drawings: [
          { kind: "run", from: [76, 60], to: [79, 61], label: "Ala tira lateral do centro" },
          { kind: "pass", from: [57, 36], to: [68, 43] },
        ],
        zone: [64, 37, 14, 14, "INTERVALO LIBERADO"],
      },
      {
        move: { c9: [77, 37], wirtz: [75, 42], r_z2: [83, 41] },
        ball: { kind: "pass", fromActorId: "wirtz", toActorId: "c9", startFrac: 0.18, endFrac: 0.82, curveOffsetY: -1 },
        drawings: [
          { kind: "pass", from: [68, 43], to: [77, 37], label: "Tabela com o centroavante" },
        ],
        zone: [71, 33, 14, 14, "PAREDE INTERIOR"],
      },
      {
        move: { grimaldo: [81, 27], r_z1: [85, 31], r_ld: [82, 18], gk: [96, 32] },
        ball: { kind: "pass", fromActorId: "c9", toActorId: "grimaldo", startFrac: 0.14, endFrac: 0.84, curveOffsetY: -2 },
        drawings: [
          { kind: "run", from: [66, 17], to: [81, 27], curveOffsetY: 2, label: "Grimaldo entra na área" },
          { kind: "pass", from: [77, 37], to: [81, 27], label: "Passe de chegada" },
        ],
        zone: [75, 21, 14, 15, "CHEGADA NA ENTRADA DA ÁREA"],
      },
    ],
  }),

  // 20. PSG de Luis Enrique — Se o rival romper a pressão
  buildPlaybookScene({
    slug: "psg-enrique",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · proteção à bola longa no lateral distante",
    contextSummary:
      "Quando o goleiro salta a pressão encontrando o lateral distante, o interior impede o giro interno, o lateral recua para a corrida longa e a linha volta a encurtar.",
    actors: [
      { id: "dembele", side: "home", number: "10", label: "Dembélé", pos: [83, 30] },
      { id: "m2", side: "home", number: "87", label: "Neves", pos: [65, 44] },
      { id: "hakimi", side: "home", number: "2", label: "Hakimi", pos: [54, 56] },
      { id: "z_p", side: "home", number: "5", label: "Marquinhos", pos: [46, 38] },
      { id: "m1", side: "home", number: "17", label: "Vitinha", pos: [58, 30] },
      { id: "r_gk", side: "away", number: "1", role: "gk", pos: [96, 34] },
      { id: "r_le", side: "away", number: "3", pos: [66, 59] },
      { id: "r_pe", side: "away", number: "11", pos: [49, 57] },
      { id: "r_z2", side: "away", number: "5", pos: [80, 47] },
    ],
    steps: [
      {
        move: { r_le: [64, 60], dembele: [81, 34] },
        ball: { kind: "pass", fromActorId: "r_gk", toActorId: "r_le", startFrac: 0.14, endFrac: 0.86, curveOffsetY: 5 },
        drawings: [
          { kind: "pass", from: [96, 34], to: [64, 60], curveOffsetY: 5, label: "Goleiro salta para lateral" },
        ],
        zone: [58, 52, 16, 13, "PRESSÃO ROMPIDA"],
      },
      {
        move: { m2: [62, 54], r_le: [62, 59] },
        ball: { kind: "carry", carrierId: "r_le" },
        drawings: [
          { kind: "pressure", from: [65, 44], to: [62, 54], label: "Interior impede giro interno" },
        ],
        zone: [57, 49, 13, 15, "GIRO INTERNO BLOQUEADO"],
      },
      {
        move: { hakimi: [41, 56], r_pe: [42, 57], z_p: [40, 41] },
        ball: { kind: "carry", carrierId: "r_le" },
        drawings: [
          { kind: "run", from: [54, 56], to: [41, 56], label: "Lateral recua para bola longa" },
        ],
        zone: [36, 49, 16, 14, "CONTROLE DA PROFUNDIDADE"],
      },
      {
        move: { r_z2: [78, 48], z_p: [49, 41], hakimi: [50, 56], m1: [62, 37] },
        ball: { kind: "pass", fromActorId: "r_le", toActorId: "r_z2", startFrac: 0.18, endFrac: 0.82, curveOffsetY: -1 },
        drawings: [
          { kind: "pass", from: [62, 59], to: [78, 48], label: "Rival joga para trás" },
          { kind: "run", from: [40, 41], to: [49, 41], label: "Linha volta a encurtar" },
        ],
        zone: [45, 36, 18, 24, "REENCURTAMENTO"],
      },
    ],
  }),
];
