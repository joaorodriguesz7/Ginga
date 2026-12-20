import type { PlaybookScene } from "@ginga/contracts";
import { buildPlaybookScene } from "./sceneBuilder";

/**
 * 10 segundas cenas mundiais (2008–2026), incluindo o modelo de referência
 * Barcelona de Pep Guardiola (11×11 completo — falso nove cria o homem livre).
 */
export const WORLD_SCENES_B: PlaybookScene[] = [
  // 11. REFERÊNCIA CONTRASTANTE — Barcelona de Pep Guardiola (11×11 COMPLETO!)
  buildPlaybookScene({
    slug: "barcelona-guardiola",
    isReducedClip: false,
    scopeNote: "Equipe completa (11×11) · falso nove e ataque à profundidade",
    contextSummary:
      "Ao recuar para o meio-campo como falso nove, Messi criava um dilema imediato para o zagueiro: se saísse para persegui-lo, abria a diagonal para o ponta atacar a área.",
    glossaryTip: {
      term: "Falso nove",
      explanation:
        "Atacante central que recua entre as linhas para criar superioridade no meio e atrair zagueiros, liberando suas costas para infiltrações.",
    },
    homeColor: "#2F6BFF",
    awayColor: "#E2E8F0",
    actors: [
      // Barcelona (11)
      { id: "b_gk", side: "home", number: "1", role: "gk", pos: [8, 34] },
      { id: "b_le", side: "home", number: "22", label: "Abidal", pos: [40, 12] },
      { id: "b_z1", side: "home", number: "5", label: "Puyol", pos: [38, 27] },
      { id: "b_z2", side: "home", number: "3", label: "Piqué", pos: [38, 42] },
      { id: "b_ld", side: "home", number: "2", label: "Alves", pos: [48, 59] },
      { id: "b_vol", side: "home", number: "16", label: "Busquets", pos: [49, 34] },
      { id: "b_ini", side: "home", number: "8", label: "Iniesta", pos: [60, 22] },
      { id: "b_xavi", side: "home", number: "6", label: "Xavi", pos: [59, 44] },
      { id: "b_pe", side: "home", number: "7", label: "Villa", pos: [76, 9] },
      { id: "b_messi", side: "home", number: "10", label: "Messi", pos: [77, 34] },
      { id: "b_pd", side: "home", number: "17", label: "Pedro", pos: [76, 59] },
      // Adversário (11) em 4-4-2 compacto
      { id: "r_gk", side: "away", number: "1", role: "gk", pos: [98, 34] },
      { id: "r_ld", side: "away", number: "2", pos: [83, 13] },
      { id: "r_z1", side: "away", number: "4", pos: [82, 28] },
      { id: "r_z2", side: "away", number: "5", pos: [82, 41] },
      { id: "r_le", side: "away", number: "3", pos: [83, 56] },
      { id: "r_md", side: "away", number: "7", pos: [68, 14] },
      { id: "r_mc1", side: "away", number: "6", pos: [68, 28] },
      { id: "r_mc2", side: "away", number: "8", pos: [68, 42] },
      { id: "r_me", side: "away", number: "11", pos: [68, 55] },
      { id: "r_a1", side: "away", number: "9", pos: [57, 27] },
      { id: "r_a2", side: "away", number: "10", pos: [57, 44] },
    ],
    steps: [
      {
        durationMs: 2900,
        move: { b_pe: [76, 8], b_pd: [76, 59], b_xavi: [62, 45], b_vol: [50, 35], r_ld: [84, 12], r_le: [84, 56] },
        ball: { kind: "pass", fromActorId: "b_vol", toActorId: "b_xavi", startFrac: 0.18, endFrac: 0.82, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [50, 35], to: [62, 45], label: "Bola chega ao interior" },
          { kind: "run", from: [76, 9], to: [76, 8], label: "Pontas mantêm amplitude" },
        ],
        zone: [56, 38, 14, 15, "CONTROLE DO INTERIOR"],
      },
      {
        durationMs: 3100,
        move: { b_messi: [69, 35], r_mc1: [70, 26], r_mc2: [70, 44], b_ini: [64, 21] },
        ball: { kind: "pass", fromActorId: "b_xavi", toActorId: "b_messi", startFrac: 0.25, endFrac: 0.86, curveOffsetY: -1 },
        drawings: [
          { kind: "run", from: [77, 34], to: [69, 35], label: "Messi recua entre linhas" },
          { kind: "pass", from: [62, 45], to: [69, 35], label: "Passe no falso nove" },
        ],
        zone: [64, 28, 12, 14, "ENTRELINHAS DO FALSO NOVE"],
      },
      {
        durationMs: 3100,
        // Dilema real: zagueiro r_z1 avança atrás de Messi; Villa ataca em diagonal suas costas!
        move: { r_z1: [75, 32], b_pe: [85, 22], b_pd: [84, 52], b_messi: [70, 35], r_ld: [85, 14] },
        ball: { kind: "carry", carrierId: "b_messi" },
        drawings: [
          { kind: "pressure", from: [82, 28], to: [75, 32], label: "Zagueiro sai para seguir" },
          { kind: "run", from: [76, 8], to: [85, 22], curveOffsetY: 3, label: "Ponta inicia diagonal" },
        ],
        zone: [78, 17, 15, 15, "COSTAS DO ZAGUEIRO"],
      },
      {
        durationMs: 3100,
        move: { b_pe: [92, 26], r_z2: [86, 37], r_gk: [96, 31], b_messi: [72, 34] },
        ball: { kind: "pass", fromActorId: "b_messi", toActorId: "b_pe", startFrac: 0.14, endFrac: 0.84, curveOffsetY: -3 },
        drawings: [
          { kind: "pass", from: [70, 35], to: [92, 26], curveOffsetY: -3, label: "Passe em profundidade" },
          { kind: "run", from: [85, 21], to: [92, 26], label: "Corrida por dentro" },
        ],
        zone: [84, 18, 14, 16, "HOMEM LIVRE NA ÁREA"],
      },
    ],
  }),

  // 12. Inter de Milão 2009–2010 — José Mourinho
  buildPlaybookScene({
    slug: "inter-2010",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · saída de bloco baixo",
    contextSummary:
      "Mesmo defendendo baixo, a Inter mantinha um meia livre para o primeiro passe limpo e lançava a diagonal de Milito nas costas do lateral.",
    actors: [
      { id: "gk", side: "home", number: "12", role: "gk", pos: [8, 34] },
      { id: "lat", side: "home", number: "13", label: "Maicon", pos: [24, 54] },
      { id: "zag", side: "home", number: "6", label: "Lúcio", pos: [22, 41] },
      { id: "ext", side: "home", number: "9", label: "Eto'o", pos: [33, 56] },
      { id: "sneijder", side: "home", number: "10", label: "Sneijder", pos: [44, 37] },
      { id: "milito", side: "home", number: "22", label: "Milito", pos: [57, 31] },
      { id: "r_ext", side: "away", number: "11", pos: [31, 59] },
      { id: "r_vol", side: "away", number: "6", pos: [47, 46] },
      { id: "r_le", side: "away", number: "3", pos: [60, 52] },
      { id: "r_z1", side: "away", number: "4", pos: [65, 34] },
    ],
    steps: [
      {
        move: { ext: [28, 57], lat: [25, 55], r_ext: [30, 59] },
        ball: { kind: "carry", carrierId: "r_ext" },
        drawings: [
          { kind: "pressure", from: [33, 56], to: [28, 57], label: "Extremo recua e fecha" },
        ],
        zone: [22, 50, 14, 14, "CERCO NA LATERAL"],
      },
      {
        move: { zag: [26, 44], sneijder: [45, 39], r_vol: [46, 44] },
        ball: { kind: "interception", fromActorId: "r_ext", interceptorId: "zag", startFrac: 0.14, endFrac: 0.65, curveOffsetY: 0 },
        drawings: [
          { kind: "pass", from: [26, 44], to: [45, 39], label: "Procura Sneijder antes do cerco" },
        ],
        zone: [39, 32, 14, 14, "PRIMEIRO PASSE LIMPO"],
      },
      {
        move: { milito: [72, 45], r_z1: [71, 37], r_le: [67, 51] },
        ball: { kind: "pass", fromActorId: "zag", toActorId: "sneijder", startFrac: 0.1, endFrac: 0.6, curveOffsetY: 0 },
        drawings: [
          { kind: "run", from: [57, 31], to: [72, 45], curveOffsetY: 4, label: "Milito curva entre lateral e zagueiro" },
        ],
        zone: [64, 37, 18, 16, "INTERVALO LATERAL-ZAGUEIRO"],
      },
      {
        move: { milito: [84, 43], r_z1: [78, 39] },
        ball: { kind: "pass", fromActorId: "sneijder", toActorId: "milito", startFrac: 0.15, endFrac: 0.86, curveOffsetY: 3 },
        drawings: [
          { kind: "pass", from: [45, 39], to: [84, 43], curveOffsetY: 3, label: "Passe vertical tira da pressão" },
        ],
        zone: [76, 35, 18, 17, "TRANSIÇÃO LANÇADA"],
      },
    ],
  }),

  // 13. Espanha 2010–2012 — Vicente del Bosque
  buildPlaybookScene({
    slug: "espanha-2012",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · posse interior e ruptura do lateral",
    contextSummary:
      "Com meias técnicos atraindo a defesa para o centro, o lateral esquerdo rompia em diagonal para dar profundidade inesperada.",
    actors: [
      { id: "alba", side: "home", number: "18", label: "J. Alba", pos: [34, 13] },
      { id: "busq", side: "home", number: "16", label: "Busquets", pos: [44, 32] },
      { id: "xavi", side: "home", number: "8", label: "Xavi", pos: [58, 34] },
      { id: "iniesta", side: "home", number: "6", label: "Iniesta", pos: [65, 24] },
      { id: "silva", side: "home", number: "21", label: "Silva", pos: [70, 44] },
      { id: "r_mc1", side: "away", number: "6", pos: [62, 29] },
      { id: "r_mc2", side: "away", number: "8", pos: [63, 40] },
      { id: "r_ld", side: "away", number: "2", pos: [74, 16] },
      { id: "r_z1", side: "away", number: "4", pos: [78, 29] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [99, 34] },
    ],
    steps: [
      {
        move: { alba: [41, 14], busq: [48, 30] },
        ball: { kind: "pass", fromActorId: "alba", toActorId: "busq", startFrac: 0.16, endFrac: 0.82, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [34, 13], to: [48, 30], label: "Alba participa da saída" },
        ],
        zone: [32, 9, 22, 24, "COMBINAÇÃO NA SAÍDA"],
      },
      {
        move: { iniesta: [63, 29], xavi: [61, 35], r_mc1: [64, 31], r_ld: [74, 21] },
        ball: { kind: "pass", fromActorId: "busq", toActorId: "xavi", startFrac: 0.18, endFrac: 0.8, curveOffsetY: 0 },
        drawings: [
          { kind: "pass", from: [48, 30], to: [61, 35], label: "Atração pelo centro" },
          { kind: "pressure", from: [74, 16], to: [74, 21], label: "Marcação fecha por dentro" },
        ],
        zone: [56, 24, 20, 20, "MARCAÇÃO ATRAÍDA AO CENTRO"],
      },
      {
        move: { alba: [73, 13], xavi: [64, 34], r_ld: [77, 20] },
        ball: { kind: "carry", carrierId: "xavi" },
        drawings: [
          { kind: "run", from: [41, 14], to: [73, 13], label: "Alba acelera sem bola" },
        ],
        zone: [54, 7, 28, 12, "CORRIDA SEM BOLA DO LATERAL"],
      },
      {
        move: { alba: [88, 19], r_z1: [83, 26], gk: [96, 30] },
        ball: { kind: "pass", fromActorId: "xavi", toActorId: "alba", startFrac: 0.14, endFrac: 0.86, curveOffsetY: -4 },
        drawings: [
          { kind: "pass", from: [64, 34], to: [88, 19], curveOffsetY: -4, label: "Passe diagonal na ruptura" },
        ],
        zone: [80, 12, 16, 16, "RUPTURA ALÉM DO MEIO RIVAL"],
      },
    ],
  }),

  // 14. Bayern de Munique 2012–2013 — Jupp Heynckes
  buildPlaybookScene({
    slug: "bayern-2013",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · recuperação e inversão rápida",
    contextSummary:
      "Após recuperar com a dupla de volantes, o Bayern verticalizava rapidamente para o meia e invertia no lado oposto para o 1×1 do ponta com ultrapassagem.",
    actors: [
      { id: "v1", side: "home", number: "8", label: "J. Martínez", pos: [38, 22] },
      { id: "v2", side: "home", number: "31", label: "Schweinsteiger", pos: [41, 31] },
      { id: "meia", side: "home", number: "25", label: "Müller", pos: [57, 34] },
      { id: "robben", side: "home", number: "10", label: "Robben", pos: [65, 57] },
      { id: "lahm", side: "home", number: "21", label: "Lahm", pos: [49, 60] },
      { id: "r_port", side: "away", number: "10", pos: [42, 19] },
      { id: "r_le", side: "away", number: "3", pos: [74, 52] },
      { id: "r_z1", side: "away", number: "4", pos: [75, 36] },
      { id: "r_z2", side: "away", number: "5", pos: [74, 24] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [99, 34] },
    ],
    steps: [
      {
        move: { v1: [40, 20], v2: [43, 27] },
        ball: { kind: "interception", fromActorId: "r_port", interceptorId: "v1", startFrac: 0.18, endFrac: 0.78, curveOffsetY: 0 },
        drawings: [
          { kind: "pressure", from: [38, 22], to: [40, 20], label: "Dupla de volantes recupera" },
        ],
        zone: [35, 14, 14, 18, "RECUPERAÇÃO COM APOIO"],
      },
      {
        move: { meia: [61, 33], r_z2: [72, 26] },
        ball: { kind: "pass", fromActorId: "v1", toActorId: "meia", startFrac: 0.18, endFrac: 0.82, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [40, 20], to: [61, 33], label: "Passe vertical ao meia" },
        ],
        zone: [55, 26, 14, 14, "MEIA RECEBE DE FRENTE"],
      },
      {
        move: { robben: [78, 56], lahm: [75, 62], r_le: [80, 52] },
        ball: { kind: "carry", carrierId: "meia" },
        drawings: [
          { kind: "run", from: [65, 57], to: [78, 56], label: "Ponta acelera" },
          { kind: "run", from: [49, 60], to: [75, 62], label: "Ultrapassagem do lateral" },
        ],
        zone: [68, 48, 18, 17, "DUPLA NO LADO OPOSTO"],
      },
      {
        move: { robben: [86, 45], lahm: [89, 61], r_le: [86, 56], gk: [96, 37] },
        ball: { kind: "pass", fromActorId: "meia", toActorId: "robben", startFrac: 0.14, endFrac: 0.72, curveOffsetY: 4 },
        drawings: [
          { kind: "pass", from: [61, 33], to: [82, 52], curveOffsetY: 4, label: "Inversão rápida" },
          { kind: "run", from: [78, 56], to: [86, 45], label: "Corte para dentro" },
        ],
        zone: [78, 40, 16, 18, "CORTE PARA FINALIZAÇÃO"],
      },
    ],
  }),

  // 15. Atlético de Madrid 2013–2014 — Diego Simeone (11×11 COMPLETO!)
  buildPlaybookScene({
    slug: "atletico-2014",
    isReducedClip: false,
    scopeNote: "Equipe completa (11×11) · armadilha lateral no 4-4-2",
    contextSummary:
      "Duas linhas de quatro fechavam o corredor central para induzir o passe ao lateral adversário e acionar um cerco coordenado junto à linha lateral.",
    glossaryTip: {
      term: "Armadilha lateral",
      explanation:
        "Uso da linha lateral como 'defensor extra', convidando o passe para a beirada e bloqueando todas as saídas de retorno.",
    },
    homeColor: "#EF4444",
    awayColor: "#E2E8F0",
    actors: [
      // Atlético (11) em 4-4-2 defendendo a esquerda
      { id: "a_gk", side: "home", number: "13", role: "gk", pos: [10, 34] },
      { id: "a_le", side: "home", number: "3", label: "Filipe", pos: [32, 18] },
      { id: "a_z1", side: "home", number: "2", label: "Godín", pos: [31, 29] },
      { id: "a_z2", side: "home", number: "23", label: "Miranda", pos: [31, 39] },
      { id: "a_ld", side: "home", number: "20", label: "Juanfran", pos: [32, 50] },
      { id: "a_me", side: "home", number: "6", label: "Koke", pos: [45, 20] },
      { id: "a_v1", side: "home", number: "14", label: "Gabi", pos: [44, 30] },
      { id: "a_v2", side: "home", number: "5", label: "Tiago", pos: [44, 39] },
      { id: "a_md", side: "home", number: "10", label: "Arda", pos: [45, 49] },
      { id: "a_at1", side: "home", number: "19", label: "D. Costa", pos: [56, 30] },
      { id: "a_at2", side: "home", number: "9", label: "Villa", pos: [56, 39] },
      // Adversário (11)
      { id: "r_gk", side: "away", number: "1", role: "gk", pos: [97, 34] },
      { id: "r_z1", side: "away", number: "4", pos: [72, 26] },
      { id: "r_z2", side: "away", number: "5", pos: [72, 42] },
      { id: "r_ld", side: "away", number: "2", pos: [60, 8] },
      { id: "r_le", side: "away", number: "3", pos: [63, 60] },
      { id: "r_v1", side: "away", number: "6", pos: [61, 31] },
      { id: "r_v2", side: "away", number: "8", pos: [60, 44] },
      { id: "r_pe", side: "away", number: "11", pos: [42, 10] },
      { id: "r_pd", side: "away", number: "7", pos: [44, 58] },
      { id: "r_9", side: "away", number: "9", pos: [37, 33] },
      { id: "r_10", side: "away", number: "10", pos: [48, 35] },
    ],
    steps: [
      {
        move: { a_me: [45, 22], a_md: [45, 46], a_v1: [44, 31], a_v2: [44, 38] },
        ball: { kind: "carry", carrierId: "r_z1" },
        drawings: [
          { kind: "pressure", from: [45, 20], to: [45, 22], label: "Duas linhas estreitam o centro" },
          { kind: "pressure", from: [45, 49], to: [45, 46] },
        ],
        zone: [30, 21, 20, 26, "CENTRO FECHADO EM 4-4-2"],
      },
      {
        move: { r_ld: [57, 7] },
        ball: { kind: "pass", fromActorId: "r_z1", toActorId: "r_ld", startFrac: 0.16, endFrac: 0.84, curveOffsetY: -2 },
        drawings: [
          { kind: "pass", from: [72, 26], to: [57, 7], label: "Passe induzido ao lateral" },
        ],
        zone: [51, 3, 14, 12, "LATERAL APARENTEMENTE LIVRE"],
      },
      {
        move: { a_me: [54, 10], a_v1: [51, 18], a_at1: [63, 16], a_le: [41, 12], a_z1: [35, 23], a_v2: [47, 30] },
        ball: { kind: "carry", carrierId: "r_ld" },
        drawings: [
          { kind: "pressure", from: [45, 22], to: [54, 10], label: "Meia salta" },
          { kind: "pressure", from: [56, 30], to: [63, 16], label: "Atacante corta retorno" },
          { kind: "run", from: [44, 31], to: [51, 18], label: "Volante cobre" },
        ],
        zone: [48, 3, 20, 19, "GAIOLA JUNTO À LATERAL"],
      },
      {
        move: { a_me: [56, 8], a_le: [45, 10] },
        ball: { kind: "interception", fromActorId: "r_ld", interceptorId: "a_v1", startFrac: 0.2, endFrac: 0.84, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [57, 7], to: [51, 18], label: "Sem saída: recuperação" },
        ],
        zone: [47, 4, 18, 18, "RECEPTOR PRESO NO BLOCO"],
      },
    ],
  }),

  // 16. Liverpool 2018–2020 — Jürgen Klopp
  buildPlaybookScene({
    slug: "liverpool-klopp",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · reação pós-perda no terço ofensivo",
    contextSummary:
      "Logo após perder a bola perto da área adversária, o Liverpool cercava o novo portador em menos de três segundos para finalizar antes da reorganização rival.",
    glossaryTip: {
      term: "Gegenpressing (pressão pós-perda)",
      explanation:
        "Pressão imediata no instante em que a equipe perde a posse, aproveitando o momento em que o adversário ainda está desorganizado para atacar.",
    },
    homeColor: "#EF4444",
    awayColor: "#E2E8F0",
    actors: [
      { id: "fabinho", side: "home", number: "3", label: "Fabinho", pos: [57, 34] },
      { id: "hendo", side: "home", number: "14", label: "Henderson", pos: [67, 45] },
      { id: "gini", side: "home", number: "5", label: "Wijnaldum", pos: [68, 22] },
      { id: "firmino", side: "home", number: "9", label: "Firmino", pos: [76, 34] },
      { id: "salah", side: "home", number: "11", label: "Salah", pos: [81, 52] },
      { id: "mane", side: "home", number: "10", label: "Mané", pos: [82, 16] },
      { id: "r_z", side: "away", number: "4", pos: [80, 33] },
      { id: "r_v", side: "away", number: "6", pos: [73, 41] },
      { id: "r_ld", side: "away", number: "2", pos: [79, 17] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [99, 34] },
    ],
    steps: [
      {
        move: { r_z: [78, 34], firmino: [75, 35] },
        ball: { kind: "interception", fromActorId: "hendo", interceptorId: "r_z", startFrac: 0.16, endFrac: 0.8, curveOffsetY: 0 },
        drawings: [
          { kind: "pass", from: [67, 45], to: [78, 34], label: "Passe cortado no ataque" },
        ],
        zone: [72, 27, 13, 15, "PERDA NO TERÇO OFENSIVO"],
      },
      {
        move: { firmino: [77, 34], r_z: [79, 35] },
        ball: { kind: "carry", carrierId: "r_z" },
        drawings: [
          { kind: "pressure", from: [75, 35], to: [77, 34], label: "Mais próximo pressiona já" },
        ],
        zone: [73, 28, 12, 13, "GATILHO IMEDIATO"],
      },
      {
        move: { hendo: [73, 42], gini: [75, 22], fabinho: [64, 34], salah: [84, 46] },
        ball: { kind: "carry", carrierId: "r_z" },
        drawings: [
          { kind: "pressure", from: [67, 45], to: [73, 42], label: "Bloqueia passe curto" },
          { kind: "pressure", from: [68, 22], to: [75, 22] },
          { kind: "run", from: [57, 34], to: [64, 34], label: "Volante protege longa" },
        ],
        zone: [68, 19, 16, 28, "CERCO DE PASSES CURTOS"],
      },
      {
        move: { hendo: [76, 39], salah: [91, 41], mane: [91, 24], gk: [96, 36] },
        ball: { kind: "interception", fromActorId: "r_z", interceptorId: "hendo", startFrac: 0.14, endFrac: 0.52, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [76, 39], to: [91, 41], label: "Ataque antes da reorganização" },
          { kind: "run", from: [84, 46], to: [91, 41], label: "Infiltração rápida" },
        ],
        zone: [74, 32, 21, 18, "RECUPERAÇÃO E FINALIZAÇÃO"],
      },
    ],
  }),

  // 17. Manchester City 2022–2023 — Pep Guardiola (11×11 COMPLETO!)
  buildPlaybookScene({
    slug: "city-2023",
    isReducedClip: false,
    scopeNote: "Equipe completa (11×11) · transição estrutural 4-3-3 → 3-2-4-1",
    contextSummary:
      "Sem fazer substituições, o City deslocava John Stones da linha de quatro para o lado de Rodri, criando um quadrado central superior atrás da pressão adversária.",
    glossaryTip: {
      term: "Zagueiro que vira volante (box midfield)",
      explanation:
        "Movimento de um defensor para a zona de meio-campo durante a posse, formando um quadrado de 4 meias contra 2 ou 3 rivais.",
    },
    homeColor: "#00D1FF",
    awayColor: "#E2E8F0",
    actors: [
      { id: "c_gk", side: "home", number: "31", role: "gk", pos: [9, 34] },
      { id: "c_le", side: "home", number: "6", label: "Aké", pos: [26, 15] },
      { id: "c_z1", side: "home", number: "3", label: "R. Dias", pos: [24, 29] },
      { id: "c_stones", side: "home", number: "5", label: "Stones", pos: [24, 41] },
      { id: "c_ld", side: "home", number: "25", label: "Akanji", pos: [26, 54] },
      { id: "c_rodri", side: "home", number: "16", label: "Rodri", pos: [41, 31] },
      { id: "c_gundo", side: "home", number: "8", label: "Gündogan", pos: [58, 22] },
      { id: "c_kdb", side: "home", number: "17", label: "De Bruyne", pos: [58, 46] },
      { id: "c_pe", side: "home", number: "10", label: "Grealish", pos: [68, 8] },
      { id: "c_pd", side: "home", number: "20", label: "B. Silva", pos: [68, 60] },
      { id: "c_9", side: "home", number: "9", label: "Haaland", pos: [78, 34] },
      // Adversário (11)
      { id: "r_gk", side: "away", number: "1", role: "gk", pos: [98, 34] },
      { id: "r_ld", side: "away", number: "2", pos: [79, 12] },
      { id: "r_z1", side: "away", number: "4", pos: [81, 28] },
      { id: "r_z2", side: "away", number: "5", pos: [81, 41] },
      { id: "r_le", side: "away", number: "3", pos: [79, 56] },
      { id: "r_md", side: "away", number: "7", pos: [60, 15] },
      { id: "r_mc1", side: "away", number: "6", pos: [57, 29] },
      { id: "r_mc2", side: "away", number: "8", pos: [57, 42] },
      { id: "r_me", side: "away", number: "11", pos: [60, 54] },
      { id: "r_a1", side: "away", number: "9", pos: [40, 27] },
      { id: "r_a2", side: "away", number: "10", pos: [40, 41] },
    ],
    steps: [
      {
        move: { c_z1: [25, 30], c_stones: [25, 42] },
        ball: { kind: "carry", carrierId: "c_z1" },
        drawings: [
          { kind: "run", from: [24, 41], to: [25, 42], label: "Saída com 4 defensores" },
        ],
        zone: [19, 11, 13, 46, "ESTRUTURA INICIAL DE 4"],
      },
      {
        move: { c_stones: [43, 42], c_z1: [27, 34], c_le: [29, 17], c_ld: [29, 51], c_rodri: [43, 27] },
        ball: { kind: "pass", fromActorId: "c_z1", toActorId: "c_stones", startFrac: 0.35, endFrac: 0.9, curveOffsetY: 1 },
        drawings: [
          { kind: "run", from: [25, 42], to: [43, 42], label: "Stones sobe ao lado de Rodri" },
          { kind: "run", from: [26, 15], to: [29, 17], label: "Linha de 3 atrás" },
        ],
        zone: [38, 22, 12, 26, "DUPLA DE VOLANTES 3-2"],
      },
      {
        move: { c_gundo: [65, 22], c_kdb: [65, 46], c_pe: [73, 7], c_pd: [73, 61], r_mc1: [56, 30], r_mc2: [56, 40] },
        ball: { kind: "carry", carrierId: "c_stones" },
        drawings: [
          { kind: "run", from: [58, 46], to: [65, 46], label: "Meias atrás da pressão" },
          { kind: "run", from: [58, 22], to: [65, 22] },
        ],
        zone: [59, 16, 13, 36, "QUADRADO CENTRAL 3-2-4-1"],
      },
      {
        move: { c_kdb: [71, 47], c_9: [83, 33], r_z2: [80, 44] },
        ball: { kind: "pass", fromActorId: "c_stones", toActorId: "c_kdb", startFrac: 0.16, endFrac: 0.84, curveOffsetY: 2 },
        drawings: [
          { kind: "pass", from: [43, 42], to: [71, 47], curveOffsetY: 2, label: "Passe no corredor interior" },
        ],
        zone: [64, 40, 15, 14, "MEIA LIVRE NO MEIO-ESPAÇO"],
      },
    ],
  }),

  // 18. Real Madrid 2021–2024 (recorte 2023/24) — Carlo Ancelotti
  buildPlaybookScene({
    slug: "real-ancelotti",
    isReducedClip: true,
    scopeNote: "Recorte 2023/24 · losango flexível e chegada do meia",
    contextSummary:
      "No recorte de 2023/24 sem centroavante fixo, os atacantes abriam espaços pelos lados para a entrada tardia de Bellingham no coração da área.",
    actors: [
      { id: "kroos", side: "home", number: "8", label: "Kroos", pos: [51, 31] },
      { id: "valverde", side: "home", number: "15", label: "Valverde", pos: [57, 47] },
      { id: "bellingham", side: "home", number: "5", label: "Bellingham", pos: [65, 36] },
      { id: "vini", side: "home", number: "7", label: "Vinícius", pos: [73, 13] },
      { id: "rodrygo", side: "home", number: "11", label: "Rodrygo", pos: [77, 50] },
      { id: "r_ld", side: "away", number: "2", pos: [79, 15] },
      { id: "r_z1", side: "away", number: "4", pos: [84, 27] },
      { id: "r_z2", side: "away", number: "5", pos: [84, 41] },
      { id: "r_v", side: "away", number: "6", pos: [72, 34] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [99, 34] },
    ],
    steps: [
      {
        move: { vini: [77, 9], rodrygo: [80, 54], kroos: [55, 29] },
        ball: { kind: "pass", fromActorId: "valverde", toActorId: "kroos", startFrac: 0.16, endFrac: 0.8, curveOffsetY: -1 },
        drawings: [
          { kind: "pass", from: [57, 47], to: [55, 29], label: "Circulação na base" },
          { kind: "run", from: [73, 13], to: [77, 9], label: "Atacantes se afastam" },
        ],
        zone: [50, 24, 15, 26, "LOSANGO CIRCULA A BOLA"],
      },
      {
        move: { vini: [85, 11], r_ld: [85, 14], r_z1: [87, 21] },
        ball: { kind: "pass", fromActorId: "kroos", toActorId: "vini", startFrac: 0.16, endFrac: 0.82, curveOffsetY: -3 },
        drawings: [
          { kind: "pass", from: [55, 29], to: [85, 11], curveOffsetY: -3, label: "Vinícius atrai na esquerda" },
          { kind: "pressure", from: [84, 27], to: [87, 21], label: "Defensor desliza" },
        ],
        zone: [78, 6, 15, 16, "ATRAÇÃO NO 1×1 ESQUERDO"],
      },
      {
        move: { bellingham: [84, 32], r_v: [76, 29], r_z2: [88, 43] },
        ball: { kind: "carry", carrierId: "vini" },
        drawings: [
          { kind: "run", from: [65, 36], to: [84, 32], label: "Bellingham sai do campo de visão" },
        ],
        zone: [77, 26, 15, 14, "CHEGADA TARDIA NO CENTRO"],
      },
      {
        move: { bellingham: [89, 32], vini: [91, 13], gk: [96, 31] },
        ball: { kind: "pass", fromActorId: "vini", toActorId: "bellingham", startFrac: 0.15, endFrac: 0.85, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [91, 13], to: [89, 32], label: "Passe para trás de frente" },
        ],
        zone: [83, 25, 13, 16, "FINALIZAÇÃO DO MEIA LIVRE"],
      },
    ],
  }),

  // 19. Bayer Leverkusen 2023–2024 — Xabi Alonso
  buildPlaybookScene({
    slug: "leverkusen-2024",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · quadrado central e alas assimétricos",
    contextSummary:
      "Grimaldo aproximava-se por dentro para combinar com o quadrado central enquanto Frimpong mantinha distância à direita para atacar o espaço às costas da defesa.",
    actors: [
      { id: "xhaka", side: "home", number: "34", label: "Xhaka", pos: [52, 26] },
      { id: "palacios", side: "home", number: "25", label: "Palacios", pos: [52, 42] },
      { id: "wirtz", side: "home", number: "10", label: "Wirtz", pos: [65, 25] },
      { id: "hofmann", side: "home", number: "7", label: "Hofmann", pos: [65, 42] },
      { id: "grimaldo", side: "home", number: "20", label: "Grimaldo", pos: [60, 10] },
      { id: "frimpong", side: "home", number: "30", label: "Frimpong", pos: [66, 61] },
      { id: "r_ld", side: "away", number: "2", pos: [76, 13] },
      { id: "r_z1", side: "away", number: "4", pos: [80, 26] },
      { id: "r_z2", side: "away", number: "5", pos: [80, 39] },
      { id: "r_le", side: "away", number: "3", pos: [78, 52] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [99, 34] },
    ],
    steps: [
      {
        move: { xhaka: [54, 27], palacios: [54, 41], wirtz: [66, 26], hofmann: [66, 41] },
        ball: { kind: "pass", fromActorId: "palacios", toActorId: "xhaka", startFrac: 0.18, endFrac: 0.8, curveOffsetY: 0 },
        drawings: [
          { kind: "pass", from: [54, 41], to: [54, 27], label: "Quadrado central" },
        ],
        zone: [50, 21, 20, 25, "QUADRADO DE QUATRO MEIAS"],
      },
      {
        move: { grimaldo: [67, 17], frimpong: [70, 62] },
        ball: { kind: "pass", fromActorId: "xhaka", toActorId: "grimaldo", startFrac: 0.2, endFrac: 0.82, curveOffsetY: -2 },
        drawings: [
          { kind: "run", from: [60, 10], to: [67, 17], label: "Ala esquerdo combina por dentro" },
          { kind: "run", from: [66, 61], to: [70, 62], label: "Ala direito mantém amplitude" },
        ],
        zone: [60, 11, 14, 18, "ASSIMETRIA DOS ALAS"],
      },
      {
        move: { r_ld: [75, 16], r_z1: [78, 22], r_z2: [79, 33], r_le: [79, 43], wirtz: [71, 24] },
        ball: { kind: "pass", fromActorId: "grimaldo", toActorId: "wirtz", startFrac: 0.16, endFrac: 0.78, curveOffsetY: 0 },
        drawings: [
          { kind: "pressure", from: [78, 52], to: [79, 43], label: "Defesa bascula à esquerda" },
        ],
        zone: [72, 14, 13, 32, "DEFESA DESLOCADA"],
      },
      {
        move: { frimpong: [89, 51], r_le: [84, 48], gk: [96, 38] },
        ball: { kind: "pass", fromActorId: "wirtz", toActorId: "frimpong", startFrac: 0.15, endFrac: 0.86, curveOffsetY: 5 },
        drawings: [
          { kind: "run", from: [70, 62], to: [89, 51], label: "Ala oposto acelera à área" },
          { kind: "pass", from: [71, 24], to: [89, 51], curveOffsetY: 5, label: "Inversão nas costas" },
        ],
        zone: [81, 44, 16, 17, "RUPTURA NO LADO OPOSTO"],
      },
    ],
  }),

  // 20. Paris Saint-Germain 2024–2026 — Luis Enrique
  buildPlaybookScene({
    slug: "psg-enrique",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · pressão orientada pelo centroavante",
    contextSummary:
      "A corrida em curva do centroavante direciona a saída rival para um único lado, onde ponta e meia já fecham os apoios para recuperar e trocar posições.",
    actors: [
      { id: "dembele", side: "home", number: "10", label: "Dembélé", pos: [74, 34] },
      { id: "pe", side: "home", number: "29", label: "Barcola", pos: [69, 14] },
      { id: "pd", side: "home", number: "14", label: "Doué", pos: [69, 52] },
      { id: "m1", side: "home", number: "17", label: "Vitinha", pos: [59, 42] },
      { id: "m2", side: "home", number: "87", label: "Neves", pos: [59, 25] },
      { id: "r_gk", side: "away", number: "1", role: "gk", pos: [97, 34] },
      { id: "r_z1", side: "away", number: "4", pos: [88, 22] },
      { id: "r_z2", side: "away", number: "5", pos: [88, 46] },
      { id: "r_le", side: "away", number: "3", pos: [76, 58] },
      { id: "r_vol", side: "away", number: "6", pos: [76, 40] },
    ],
    steps: [
      {
        move: { r_z1: [89, 21], r_z2: [89, 47] },
        ball: { kind: "carry", carrierId: "r_gk" },
        drawings: [
          { kind: "run", from: [88, 46], to: [89, 47], label: "Saída curta preparada" },
        ],
        zone: [86, 18, 14, 34, "SAÍDA CURTA DO GOLEIRO"],
      },
      {
        move: { dembele: [86, 35], r_z2: [87, 48] },
        ball: { kind: "pass", fromActorId: "r_gk", toActorId: "r_z2", startFrac: 0.25, endFrac: 0.85, curveOffsetY: 2 },
        drawings: [
          { kind: "pressure", from: [74, 34], to: [86, 35], curveOffsetY: -4, label: "Pressão em curva fecha zagueiro 4" },
          { kind: "pass", from: [97, 34], to: [87, 48], label: "Induzido ao lado direito" },
        ],
        zone: [80, 26, 13, 26, "CORRIDA EM CURVA ORIENTA LADO"],
      },
      {
        move: { pd: [80, 52], m1: [75, 42], m2: [67, 31] },
        ball: { kind: "carry", carrierId: "r_z2" },
        drawings: [
          { kind: "pressure", from: [69, 52], to: [80, 52], label: "Ponta encurta" },
          { kind: "pressure", from: [59, 42], to: [75, 42], label: "Meia bloqueia apoio" },
        ],
        zone: [72, 38, 18, 22, "LADO INDUZIDO FECHADO"],
      },
      {
        move: { m1: [82, 43], dembele: [89, 28], pd: [90, 44], pe: [88, 19] },
        ball: { kind: "interception", fromActorId: "r_z2", interceptorId: "m1", startFrac: 0.16, endFrac: 0.78, curveOffsetY: 0 },
        drawings: [
          { kind: "pass", from: [87, 48], to: [82, 43], label: "Recuperação alta" },
          { kind: "run", from: [86, 35], to: [89, 28], label: "Troca móvel na área" },
        ],
        zone: [79, 22, 16, 28, "RECUPERAÇÃO E ATAQUE MÓVEL"],
      },
    ],
  }),
];
