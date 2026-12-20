import type { PlaybookScene } from "@ginga/contracts";
import { buildPlaybookScene } from "./sceneBuilder";

/**
 * 10 cenas do Capítulo 1 (Preparação, passos 1–4) dos primeiros 10 modelos mundiais (1970–2004).
 */
export const WORLD_A_PREP_SCENES: PlaybookScene[] = [
  // 1. Brasil 1970 — Preparar o lado fraco
  buildPlaybookScene({
    slug: "brasil-1970",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · preparação pelo lado esquerdo",
    contextSummary:
      "Piazza, Gérson e Rivellino atraem o bloco adversário para a esquerda antes de devolver a bola ao centro com o lado direito liberado.",
    actors: [
      { id: "piazza", side: "home", number: "2", label: "Piazza", pos: [26, 26] },
      { id: "clodoaldo", side: "home", number: "5", label: "Clodoaldo", pos: [41, 34] },
      { id: "gerson", side: "home", number: "8", label: "Gérson", pos: [50, 27] },
      { id: "rivelino", side: "home", number: "11", label: "Rivellino", pos: [60, 12] },
      { id: "pele", side: "home", number: "10", label: "Pelé", pos: [66, 36] },
      { id: "carlos", side: "home", number: "4", label: "C. Alberto", pos: [48, 57] },
      { id: "r_a1", side: "away", number: "9", pos: [44, 24] },
      { id: "r_m1", side: "away", number: "6", pos: [55, 29] },
      { id: "r_m2", side: "away", number: "8", pos: [58, 17] },
      { id: "r_ld", side: "away", number: "2", pos: [70, 16] },
      { id: "r_z1", side: "away", number: "5", pos: [74, 33] },
    ],
    steps: [
      {
        move: { piazza: [37, 25], r_a1: [42, 25], clodoaldo: [43, 36] },
        ball: { kind: "carry", carrierId: "piazza" },
        drawings: [
          { kind: "run", from: [26, 26], to: [37, 25], label: "Piazza conduz e atrai" },
          { kind: "pressure", from: [44, 24], to: [42, 25], label: "Atacante sai no bote" },
        ],
        zone: [32, 18, 15, 16, "ATRAÇÃO NA SAÍDA"],
      },
      {
        move: { gerson: [44, 29], r_m1: [52, 28], clodoaldo: [44, 38] },
        ball: { kind: "pass", fromActorId: "piazza", toActorId: "gerson", startFrac: 0.22, endFrac: 0.84, curveOffsetY: 1 },
        drawings: [
          { kind: "run", from: [50, 27], to: [44, 29], label: "Gérson baixa ao lado" },
          { kind: "pass", from: [37, 25], to: [44, 29], label: "Passe de apoio" },
        ],
        zone: [40, 24, 14, 16, "DUPLA DE CONSTRUÇÃO"],
      },
      {
        move: { rivelino: [55, 21], r_m2: [57, 22], r_ld: [66, 22], gerson: [47, 27] },
        ball: { kind: "pass", fromActorId: "gerson", toActorId: "rivelino", startFrac: 0.2, endFrac: 0.82, curveOffsetY: -2 },
        drawings: [
          { kind: "run", from: [60, 12], to: [55, 21], label: "Rivellino entra da ponta" },
          { kind: "pass", from: [47, 27], to: [55, 21], curveOffsetY: -2, label: "Tabela interior" },
        ],
        zone: [49, 14, 16, 16, "TABELA PELA ESQUERDA"],
      },
      {
        move: { clodoaldo: [52, 35], pele: [65, 38], carlos: [58, 58], r_m1: [56, 25], r_z1: [72, 27] },
        ball: { kind: "pass", fromActorId: "rivelino", toActorId: "clodoaldo", startFrac: 0.16, endFrac: 0.84, curveOffsetY: 2 },
        drawings: [
          { kind: "pass", from: [55, 21], to: [52, 35], curveOffsetY: 2, label: "Volta ao centro" },
          { kind: "run", from: [48, 57], to: [58, 58], label: "Lado fraco prepara" },
        ],
        zone: [47, 29, 18, 16, "CENTRO LIVRE PARA VIRAR"],
      },
    ],
  }),

  // 2. Holanda 1974 — Tirar a referência do marcador (CRITÉRIO DE REVISÃO!)
  buildPlaybookScene({
    slug: "holanda-1974",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · saída do zagueiro e cobertura do volante",
    contextSummary:
      "O zagueiro conduz para quebrar a primeira pressão enquanto o volante cobre suas costas, o ponta fixa o lateral na linha e Cruyff mostra o ponto de recepção.",
    actors: [
      { id: "z_h", side: "home", number: "20", label: "Haan", pos: [28, 38] },
      { id: "vol", side: "home", number: "6", label: "Jansen", pos: [41, 34] },
      { id: "meia", side: "home", number: "13", label: "Neeskens", pos: [54, 42] },
      { id: "pe", side: "home", number: "15", label: "Rensenbrink", pos: [62, 14] },
      { id: "c9", side: "home", number: "14", label: "Cruyff", pos: [70, 32] },
      { id: "lat", side: "home", number: "12", label: "Krol", pos: [42, 13] },
      { id: "r_a1", side: "away", number: "9", pos: [46, 40] },
      { id: "r_m1", side: "away", number: "8", pos: [57, 36] },
      { id: "r_ld", side: "away", number: "2", pos: [70, 14] },
      { id: "r_z1", side: "away", number: "4", pos: [78, 28] },
      { id: "r_z2", side: "away", number: "5", pos: [78, 42] },
    ],
    steps: [
      {
        durationMs: 3000,
        move: { z_h: [45, 37], r_m1: [51, 37], r_a1: [47, 45] },
        ball: { kind: "carry", carrierId: "z_h" },
        drawings: [
          { kind: "run", from: [28, 38], to: [45, 37], label: "Zagueiro conduz livre" },
          { kind: "pressure", from: [57, 36], to: [51, 37], label: "Meia rival precisa sair" },
        ],
        zone: [38, 30, 17, 15, "CONDUÇÃO QUEBRA LINHA"],
      },
      {
        durationMs: 3000,
        move: { vol: [33, 38], z_h: [49, 36], meia: [56, 44] },
        ball: { kind: "carry", carrierId: "z_h" },
        drawings: [
          { kind: "run", from: [41, 34], to: [33, 38], curveOffsetY: 2, label: "Volante cobre a zaga" },
        ],
        zone: [27, 31, 16, 15, "COBERTURA DO ESPAÇO"],
      },
      {
        durationMs: 2900,
        move: { pe: [68, 7], r_ld: [72, 10], lat: [51, 13] },
        ball: { kind: "carry", carrierId: "z_h" },
        drawings: [
          { kind: "run", from: [62, 14], to: [68, 7], label: "Ponta abre junto à linha" },
          { kind: "pressure", from: [70, 14], to: [72, 10], label: "Lateral fica fixado" },
        ],
        zone: [62, 4, 16, 12, "AMPLITUDE FIXA LATERAL"],
      },
      {
        durationMs: 3100,
        move: { c9: [64, 28], r_z1: [74, 28], z_h: [52, 35] },
        ball: { kind: "pass", fromActorId: "z_h", toActorId: "c9", startFrac: 0.22, endFrac: 0.86, curveOffsetY: -2 },
        drawings: [
          { kind: "run", from: [70, 32], to: [64, 28], label: "Cruyff mostra o ponto" },
          { kind: "pass", from: [52, 35], to: [64, 28], curveOffsetY: -2, label: "Recebe à frente da defesa" },
        ],
        zone: [59, 22, 16, 15, "ENTRELINHAS DE CRUYFF"],
      },
    ],
  }),

  // 3. Brasil 1982 — Abrir espaço por dentro
  buildPlaybookScene({
    slug: "brasil-1982",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · construção até Sócrates entre dois rivais",
    contextSummary:
      "Cerezo supera a primeira pressão enquanto Éder fixa fora, Júnior aproxima por dentro e Sócrates se perfila entre dois marcadores.",
    actors: [
      { id: "cerezo", side: "home", number: "8", label: "Cerezo", pos: [38, 36] },
      { id: "junior", side: "home", number: "6", label: "Júnior", pos: [44, 14] },
      { id: "eder", side: "home", number: "11", label: "Éder", pos: [66, 8] },
      { id: "socrates", side: "home", number: "18", label: "Sócrates", pos: [64, 30] },
      { id: "zico", side: "home", number: "10", label: "Zico", pos: [70, 42] },
      { id: "falcao", side: "home", number: "5", label: "Falcão", pos: [47, 46] },
      { id: "r_a1", side: "away", number: "9", pos: [34, 32] },
      { id: "r_ld", side: "away", number: "2", pos: [70, 11] },
      { id: "r_m1", side: "away", number: "4", pos: [57, 25] },
      { id: "r_m2", side: "away", number: "6", pos: [60, 39] },
      { id: "r_z1", side: "away", number: "3", pos: [78, 31] },
    ],
    steps: [
      {
        move: { cerezo: [46, 35], r_a1: [40, 34] },
        ball: { kind: "carry", carrierId: "cerezo" },
        drawings: [
          { kind: "run", from: [38, 36], to: [46, 35], label: "Cerezo atrás da pressão" },
        ],
        zone: [40, 29, 14, 14, "SAÍDA LIMPA"],
      },
      {
        move: { eder: [71, 7], r_ld: [73, 10], cerezo: [49, 34] },
        ball: { kind: "carry", carrierId: "cerezo" },
        drawings: [
          { kind: "run", from: [66, 8], to: [71, 7], label: "Éder prende na esquerda" },
          { kind: "pressure", from: [70, 11], to: [73, 10] },
        ],
        zone: [64, 4, 15, 11, "FIXAÇÃO NA PONTA"],
      },
      {
        move: { junior: [53, 22], r_m1: [58, 23] },
        ball: { kind: "pass", fromActorId: "cerezo", toActorId: "junior", startFrac: 0.2, endFrac: 0.84, curveOffsetY: -2 },
        drawings: [
          { kind: "run", from: [44, 14], to: [53, 22], label: "Júnior entra por dentro" },
          { kind: "pass", from: [49, 34], to: [53, 22], curveOffsetY: -2, label: "Passe diagonal" },
        ],
        zone: [48, 16, 14, 14, "APOIO INTERIOR"],
      },
      {
        move: { socrates: [66, 32], r_m1: [61, 26], r_m2: [63, 38], zico: [72, 41] },
        ball: { kind: "pass", fromActorId: "junior", toActorId: "socrates", startFrac: 0.2, endFrac: 0.85, curveOffsetY: 1 },
        drawings: [
          { kind: "run", from: [64, 30], to: [66, 32], label: "Sócrates se perfila" },
          { kind: "pass", from: [53, 22], to: [66, 32], label: "Recebe de lado entre dois" },
        ],
        zone: [60, 25, 14, 15, "ENTRE DOIS MARCADORES"],
      },
    ],
  }),

  // 4. Argentina 1986 — Contar os atacantes
  buildPlaybookScene({
    slug: "argentina-1986",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · organização da sobra antes da pressão",
    contextSummary:
      "Ruggeri e Cuciuffo dividem os dois atacantes em alturas diferentes enquanto Brown sustenta a sobra e libera o salto do ala.",
    actors: [
      { id: "gk", side: "home", number: "18", role: "gk", pos: [8, 34] },
      { id: "brown", side: "home", number: "5", label: "Brown", pos: [21, 34] },
      { id: "cuci", side: "home", number: "9", label: "Cuciuffo", pos: [30, 23] },
      { id: "rug", side: "home", number: "19", label: "Ruggeri", pos: [33, 45] },
      { id: "ala", side: "home", number: "16", label: "Olarticoechea", pos: [41, 14] },
      { id: "meia", side: "home", number: "10", label: "Maradona", pos: [54, 36] },
      { id: "riv_port", side: "away", number: "7", pos: [57, 13] },
      { id: "riv_a1", side: "away", number: "11", pos: [37, 45] },
      { id: "riv_a2", side: "away", number: "9", pos: [33, 24] },
      { id: "riv_m", side: "away", number: "8", pos: [52, 30] },
    ],
    steps: [
      {
        move: { riv_a1: [42, 46], riv_a2: [32, 23], riv_port: [55, 13] },
        ball: { kind: "carry", carrierId: "riv_port" },
        drawings: [
          { kind: "run", from: [37, 45], to: [42, 46], label: "Alturas distintas" },
          { kind: "run", from: [33, 24], to: [32, 23] },
        ],
        zone: [30, 18, 17, 34, "DOIS ATACANTES ESCALONADOS"],
      },
      {
        move: { rug: [39, 46], cuci: [30, 23] },
        ball: { kind: "carry", carrierId: "riv_port" },
        drawings: [
          { kind: "pressure", from: [33, 45], to: [39, 46], label: "Ruggeri assume o 1º duelo" },
          { kind: "pressure", from: [30, 23], to: [32, 23], label: "Cuciuffo acompanha o 2º" },
        ],
        zone: [28, 18, 15, 33, "ENCAIXE INDIVIDUAL"],
      },
      {
        move: { brown: [20, 32], riv_a2: [31, 21] },
        ball: { kind: "carry", carrierId: "riv_port" },
        drawings: [
          { kind: "run", from: [21, 34], to: [20, 32], label: "Brown preserva profundidade" },
        ],
        zone: [14, 22, 13, 24, "SOBRA DO LÍBERO"],
      },
      {
        move: { ala: [51, 13], riv_port: [53, 12], brown: [21, 28] },
        ball: { kind: "carry", carrierId: "riv_port" },
        drawings: [
          { kind: "pressure", from: [41, 14], to: [51, 13], label: "Ala salta com sobra pronta" },
        ],
        zone: [46, 7, 14, 14, "PRESSÃO SEGURA PELO ALA"],
      },
    ],
  }),

  // 5. Dynamo Kyiv 1986 — Preparar a recuperação
  buildPlaybookScene({
    slug: "dynamo-1986",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · indução lateral e armadilha central",
    contextSummary:
      "Belanov orienta o zagueiro para fora, o meia externo encurta, Blokhin fecha o retorno e Yaremchuk antecipa o passe interior.",
    actors: [
      { id: "vol", side: "home", number: "8", label: "Yaremchuk", pos: [51, 41] },
      { id: "apoio", side: "home", number: "9", label: "Zavarov", pos: [57, 30] },
      { id: "ext_e", side: "home", number: "11", label: "Blokhin", pos: [66, 20] },
      { id: "cen", side: "home", number: "19", label: "Belanov", pos: [70, 38] },
      { id: "ext_d", side: "home", number: "7", label: "Yakovenko", pos: [60, 52] },
      { id: "r_z1", side: "away", number: "4", pos: [81, 43] },
      { id: "r_z2", side: "away", number: "5", pos: [81, 23] },
      { id: "r_le", side: "away", number: "3", pos: [70, 59] },
      { id: "r_v", side: "away", number: "6", pos: [61, 42] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [98, 34] },
    ],
    steps: [
      {
        move: { cen: [76, 40], r_z1: [79, 46] },
        ball: { kind: "carry", carrierId: "r_z1" },
        drawings: [
          { kind: "pressure", from: [70, 38], to: [76, 40], curveOffsetY: -2, label: "Orienta para a lateral" },
        ],
        zone: [72, 36, 14, 18, "INDUÇÃO PARA FORA"],
      },
      {
        move: { ext_d: [67, 56], r_le: [69, 59] },
        ball: { kind: "pass", fromActorId: "r_z1", toActorId: "r_le", startFrac: 0.16, endFrac: 0.78, curveOffsetY: 2 },
        drawings: [
          { kind: "pass", from: [79, 46], to: [69, 59], label: "Saída forçada" },
          { kind: "pressure", from: [60, 52], to: [67, 56], label: "Meia encurta no receptor" },
        ],
        zone: [62, 50, 14, 15, "ENCURTAMENTO LATERAL"],
      },
      {
        move: { ext_e: [74, 28], cen: [75, 44], r_z2: [80, 24] },
        ball: { kind: "carry", carrierId: "r_le" },
        drawings: [
          { kind: "pressure", from: [66, 20], to: [74, 28], label: "Fecha retorno ao outro zagueiro" },
        ],
        zone: [70, 22, 15, 24, "RETORNO BLOQUEADO"],
      },
      {
        move: { vol: [60, 46], r_v: [62, 43], apoio: [61, 34] },
        ball: { kind: "interception", fromActorId: "r_le", interceptorId: "vol", startFrac: 0.18, endFrac: 0.82, curveOffsetY: -1 },
        drawings: [
          { kind: "pass", from: [69, 59], to: [60, 46], label: "Passe interior iscado" },
          { kind: "pressure", from: [51, 41], to: [60, 46], label: "Volante intercepta" },
        ],
        zone: [55, 38, 15, 16, "INTERCEPTAÇÃO CENTRAL"],
      },
    ],
  }),

  // 6. Milan de Sacchi — Conduzir o rival ao gatilho (11×11)
  buildPlaybookScene({
    slug: "milan-sacchi",
    isReducedClip: false,
    scopeNote: "Equipe completa (11×11) · armadilha até o passe para trás",
    contextSummary:
      "Van Basten e Gullit tapam os volantes, forçam o passe ao lateral e Donadoni salta no voo da bola até provocar o recuo que ativa o bloco.",
    homeColor: "#EF4444",
    awayColor: "#E2E8F0",
    actors: [
      { id: "m_gk", side: "home", number: "1", role: "gk", pos: [15, 34] },
      { id: "m_le", side: "home", number: "3", label: "Maldini", pos: [33, 14] },
      { id: "m_z2", side: "home", number: "5", label: "Costacurta", pos: [32, 28] },
      { id: "m_z1", side: "home", number: "6", label: "Baresi", pos: [32, 40] },
      { id: "m_ld", side: "home", number: "2", label: "Tassotti", pos: [33, 54] },
      { id: "m_me", side: "home", number: "11", label: "Colombo", pos: [48, 16] },
      { id: "m_mc2", side: "home", number: "8", label: "Rijkaard", pos: [47, 28] },
      { id: "m_mc1", side: "home", number: "4", label: "Ancelotti", pos: [47, 39] },
      { id: "m_md", side: "home", number: "7", label: "Donadoni", pos: [49, 52] },
      { id: "m_a2", side: "home", number: "10", label: "Gullit", pos: [63, 27] },
      { id: "m_a1", side: "home", number: "9", label: "Van Basten", pos: [63, 39] },
      { id: "r_gk", side: "away", number: "1", role: "gk", pos: [97, 34] },
      { id: "r_z1", side: "away", number: "4", pos: [84, 24] },
      { id: "r_z2", side: "away", number: "5", pos: [84, 44] },
      { id: "r_ld", side: "away", number: "2", pos: [73, 10] },
      { id: "r_le", side: "away", number: "3", pos: [73, 57] },
      { id: "r_v1", side: "away", number: "6", pos: [69, 28] },
      { id: "r_v2", side: "away", number: "8", pos: [69, 41] },
      { id: "r_me", side: "away", number: "11", pos: [54, 11] },
      { id: "r_md", side: "away", number: "7", pos: [54, 56] },
      { id: "r_a1", side: "away", number: "9", pos: [39, 30] },
      { id: "r_a2", side: "away", number: "10", pos: [39, 45] },
    ],
    steps: [
      {
        move: { m_a2: [65, 28], m_a1: [65, 40], r_z2: [83, 46] },
        ball: { kind: "pass", fromActorId: "r_gk", toActorId: "r_z2", startFrac: 0.2, endFrac: 0.82, curveOffsetY: 2 },
        drawings: [
          { kind: "pressure", from: [63, 27], to: [65, 28], label: "Atacantes tapam volantes" },
          { kind: "pass", from: [97, 34], to: [83, 46], label: "Saída ao zagueiro" },
        ],
        zone: [61, 23, 14, 24, "CENTRO BLOQUEADO"],
      },
      {
        move: { r_z2: [79, 48], m_a1: [70, 43], m_mc1: [53, 42], m_mc2: [53, 30] },
        ball: { kind: "carry", carrierId: "r_z2" },
        drawings: [
          { kind: "run", from: [83, 46], to: [79, 48], label: "Zagueiro vê centro fechado" },
        ],
        zone: [68, 38, 16, 16, "OPÇÃO ÚNICA POR FORA"],
      },
      {
        move: { m_md: [64, 56], m_ld: [45, 55], r_le: [70, 58] },
        ball: { kind: "pass", fromActorId: "r_z2", toActorId: "r_le", startFrac: 0.14, endFrac: 0.78, curveOffsetY: 2 },
        drawings: [
          { kind: "pass", from: [79, 48], to: [70, 58], label: "Bola viaja ao lateral" },
          { kind: "pressure", from: [49, 52], to: [64, 56], label: "Meia salta no passe" },
        ],
        zone: [60, 49, 16, 15, "PRESSÃO NO VOO DA BOLA"],
      },
      {
        move: { r_z2: [83, 45], m_md: [67, 57], m_a1: [73, 44] },
        ball: { kind: "pass", fromActorId: "r_le", toActorId: "r_z2", startFrac: 0.22, endFrac: 0.86, curveOffsetY: 0 },
        drawings: [
          { kind: "pass", from: [70, 58], to: [83, 45], label: "Devolução ao zagueiro (gatilho)" },
        ],
        zone: [71, 41, 16, 20, "GATILHO ATIVADO"],
      },
    ],
  }),

  // 7. Barcelona de Cruyff — Encontrar o vértice livre
  buildPlaybookScene({
    slug: "barcelona-cruyff",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · abertura da base 3+1",
    contextSummary:
      "Goleiro e zagueiros externos separam os atacantes rivais, Guardiola sai da sombra e Koeman espera o bote para escolher o passe.",
    actors: [
      { id: "gk", side: "home", number: "1", role: "gk", pos: [9, 34] },
      { id: "z_e", side: "home", number: "3", label: "Nadal", pos: [23, 22] },
      { id: "z_c", side: "home", number: "4", label: "Koeman", pos: [21, 34] },
      { id: "z_d", side: "home", number: "2", label: "Ferrer", pos: [23, 46] },
      { id: "piv", side: "home", number: "10", label: "Guardiola", pos: [35, 34] },
      { id: "int_e", side: "home", number: "6", label: "Amor", pos: [48, 22] },
      { id: "int_d", side: "home", number: "8", label: "Bakero", pos: [48, 46] },
      { id: "r_a1", side: "away", number: "9", pos: [31, 28] },
      { id: "r_a2", side: "away", number: "10", pos: [31, 40] },
      { id: "r_m1", side: "away", number: "6", pos: [45, 30] },
      { id: "r_m2", side: "away", number: "8", pos: [45, 42] },
    ],
    steps: [
      {
        move: { z_c: [20, 34], gk: [10, 34] },
        ball: { kind: "pass", fromActorId: "gk", toActorId: "z_c", startFrac: 0.16, endFrac: 0.78, curveOffsetY: 0 },
        drawings: [
          { kind: "pass", from: [10, 34], to: [20, 34], label: "Devolução ao central" },
        ],
        zone: [8, 26, 16, 16, "INÍCIO COM O CENTRAL"],
      },
      {
        move: { z_e: [26, 13], z_d: [26, 55], r_a1: [30, 22], r_a2: [30, 46] },
        ball: { kind: "carry", carrierId: "z_c" },
        drawings: [
          { kind: "run", from: [23, 22], to: [26, 13], label: "Externos separam a dupla" },
          { kind: "run", from: [23, 46], to: [26, 55] },
        ],
        zone: [21, 10, 14, 48, "ABERTURA DOS DEFENSORES"],
      },
      {
        move: { piv: [36, 28], r_m1: [43, 29] },
        ball: { kind: "carry", carrierId: "z_c" },
        drawings: [
          { kind: "run", from: [35, 34], to: [36, 28], label: "Volante sai da sombra" },
        ],
        zone: [31, 22, 13, 14, "LINHA DE PASSE ABERTA"],
      },
      {
        move: { z_c: [25, 34], r_a1: [29, 28], piv: [37, 26], z_e: [32, 12] },
        ball: { kind: "pass", fromActorId: "z_c", toActorId: "piv", startFrac: 0.25, endFrac: 0.86, curveOffsetY: -1 },
        drawings: [
          { kind: "pressure", from: [30, 22], to: [29, 28], label: "Atacante precisa escolher" },
          { kind: "pass", from: [25, 34], to: [37, 26], label: "Vértice livre acionado" },
        ],
        zone: [24, 21, 18, 18, "DILEMA DO PRIMEIRO ATACANTE"],
      },
    ],
  }),

  // 8. Ajax 1995 — Atrair por um lado
  buildPlaybookScene({
    slug: "ajax-1995",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · circulação na base e ponta distante aberto",
    contextSummary:
      "A base de três circula com apoio de Rijkaard enquanto o interior atrai o bloco para um lado e deixa o extremo oposto isolado.",
    actors: [
      { id: "z_e", side: "home", number: "5", label: "F. de Boer", pos: [31, 18] },
      { id: "z_c", side: "home", number: "3", label: "Blind", pos: [29, 34] },
      { id: "z_d", side: "home", number: "2", label: "Reiziger", pos: [31, 50] },
      { id: "vol", side: "home", number: "4", label: "Rijkaard", pos: [43, 35] },
      { id: "int", side: "home", number: "8", label: "Davids", pos: [54, 22] },
      { id: "pd", side: "home", number: "7", label: "Finidi", pos: [69, 59] },
      { id: "r_a1", side: "away", number: "9", pos: [41, 24] },
      { id: "r_m1", side: "away", number: "6", pos: [53, 27] },
      { id: "r_m2", side: "away", number: "8", pos: [55, 42] },
      { id: "r_le", side: "away", number: "3", pos: [69, 49] },
    ],
    steps: [
      {
        move: { z_e: [33, 18], r_a1: [39, 21] },
        ball: { kind: "pass", fromActorId: "z_c", toActorId: "z_e", startFrac: 0.16, endFrac: 0.8, curveOffsetY: -1 },
        drawings: [
          { kind: "pass", from: [29, 34], to: [33, 18], label: "Circulação na base de três" },
        ],
        zone: [25, 14, 15, 26, "BASE DE TRÊS"],
      },
      {
        move: { vol: [41, 29], z_c: [31, 33] },
        ball: { kind: "pass", fromActorId: "z_e", toActorId: "vol", startFrac: 0.2, endFrac: 0.82, curveOffsetY: 1 },
        drawings: [
          { kind: "run", from: [43, 35], to: [41, 29], label: "Rijkaard apoia à frente" },
          { kind: "pass", from: [33, 18], to: [41, 29], label: "Apoio frontal" },
        ],
        zone: [36, 23, 14, 15, "APOIO DE RIJKAARD"],
      },
      {
        move: { int: [49, 20], r_m1: [51, 22], r_m2: [54, 33], r_le: [67, 44] },
        ball: { kind: "pass", fromActorId: "vol", toActorId: "int", startFrac: 0.18, endFrac: 0.82, curveOffsetY: -1 },
        drawings: [
          { kind: "run", from: [54, 22], to: [49, 20], label: "Interior atrai o meio rival" },
          { kind: "pressure", from: [53, 27], to: [51, 22] },
        ],
        zone: [45, 15, 16, 18, "ATRAÇÃO POR UM LADO"],
      },
      {
        move: { pd: [72, 60], vol: [45, 35], int: [51, 23] },
        ball: { kind: "pass", fromActorId: "int", toActorId: "pd", startFrac: 0.18, endFrac: 0.88, curveOffsetY: 6 },
        drawings: [
          { kind: "pass", from: [51, 23], to: [72, 60], curveOffsetY: 6, label: "Inversão ao ponta aberto" },
          { kind: "run", from: [69, 59], to: [72, 60] },
        ],
        zone: [64, 52, 16, 13, "LADO OPOSTO ISOLADO"],
      },
    ],
  }),

  // 9. Manchester United 1999 — Ganhar tempo para cruzar
  buildPlaybookScene({
    slug: "united-1999",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · atração pela esquerda e virada a Beckham",
    contextSummary:
      "Giggs atrai o volante à esquerda, Scholes baixa para sair da pressão e a virada encontra Beckham de frente antes da chegada do bloco.",
    actors: [
      { id: "giggs", side: "home", number: "11", label: "Giggs", pos: [55, 12] },
      { id: "mc1", side: "home", number: "16", label: "Keane", pos: [50, 38] },
      { id: "mc2", side: "home", number: "18", label: "Scholes", pos: [58, 28] },
      { id: "neville", side: "home", number: "2", label: "G. Neville", pos: [56, 59] },
      { id: "beckham", side: "home", number: "7", label: "Beckham", pos: [68, 54] },
      { id: "r_ld", side: "away", number: "2", pos: [66, 13] },
      { id: "r_v", side: "away", number: "6", pos: [61, 25] },
      { id: "r_m", side: "away", number: "8", pos: [62, 39] },
      { id: "r_le", side: "away", number: "3", pos: [73, 47] },
    ],
    steps: [
      {
        move: { giggs: [63, 12], r_ld: [67, 13], r_v: [64, 18] },
        ball: { kind: "carry", carrierId: "giggs" },
        drawings: [
          { kind: "run", from: [55, 12], to: [63, 12], label: "Giggs conduz e atrai" },
          { kind: "pressure", from: [61, 25], to: [64, 18], label: "Volante cobre a esquerda" },
        ],
        zone: [57, 7, 15, 16, "SOBRECARGA À ESQUERDA"],
      },
      {
        move: { mc2: [52, 27], r_m: [60, 31] },
        ball: { kind: "pass", fromActorId: "giggs", toActorId: "mc2", startFrac: 0.2, endFrac: 0.82, curveOffsetY: 1 },
        drawings: [
          { kind: "run", from: [58, 28], to: [52, 27], label: "Meia recua da pressão" },
          { kind: "pass", from: [63, 12], to: [52, 27], label: "Passe de desafogo" },
        ],
        zone: [47, 21, 14, 14, "TEMPO NO CENTRO"],
      },
      {
        move: { neville: [64, 60], beckham: [72, 55], r_le: [73, 51] },
        ball: { kind: "pass", fromActorId: "mc2", toActorId: "beckham", startFrac: 0.16, endFrac: 0.86, curveOffsetY: 5 },
        drawings: [
          { kind: "pass", from: [52, 27], to: [72, 55], curveOffsetY: 5, label: "Inversão cruza o campo" },
          { kind: "run", from: [56, 59], to: [64, 60], label: "Lateral oferece apoio" },
        ],
        zone: [62, 48, 18, 16, "MUDANÇA DE CORREDOR"],
      },
      {
        move: { beckham: [76, 55], neville: [72, 61], r_le: [76, 52], r_m: [68, 43] },
        ball: { kind: "carry", carrierId: "beckham" },
        drawings: [
          { kind: "run", from: [72, 55], to: [76, 55], label: "Beckham domina de frente" },
        ],
        zone: [70, 48, 15, 16, "TEMPO PARA O CRUZAMENTO"],
      },
    ],
  }),

  // 10. Arsenal 2004 — Liberar o lado esquerdo
  buildPlaybookScene({
    slug: "arsenal-2004",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · recuperação e aceleração de Henry à esquerda",
    contextSummary:
      "Vieira conduz após recuperar, Bergkamp serve de parede entre volantes, Pirès traz o lateral para dentro e Henry dispara na faixa aberta.",
    actors: [
      { id: "vieira", side: "home", number: "4", label: "Vieira", pos: [38, 36] },
      { id: "bergkamp", side: "home", number: "10", label: "Bergkamp", pos: [62, 34] },
      { id: "pires", side: "home", number: "7", label: "Pirès", pos: [57, 15] },
      { id: "henry", side: "home", number: "14", label: "Henry", pos: [66, 26] },
      { id: "cole", side: "home", number: "3", label: "A. Cole", pos: [45, 12] },
      { id: "r_v1", side: "away", number: "6", pos: [53, 33] },
      { id: "r_v2", side: "away", number: "8", pos: [58, 43] },
      { id: "r_ld", side: "away", number: "2", pos: [66, 15] },
      { id: "r_z1", side: "away", number: "4", pos: [77, 28] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [99, 34] },
    ],
    steps: [
      {
        move: { vieira: [48, 34], r_v1: [51, 34] },
        ball: { kind: "carry", carrierId: "vieira" },
        drawings: [
          { kind: "run", from: [38, 36], to: [48, 34], label: "Vieira conduz e atrai" },
          { kind: "pressure", from: [53, 33], to: [51, 34] },
        ],
        zone: [42, 28, 14, 14, "CONDUÇÃO VERTICAL"],
      },
      {
        move: { bergkamp: [58, 35], r_v2: [59, 40] },
        ball: { kind: "pass", fromActorId: "vieira", toActorId: "bergkamp", startFrac: 0.2, endFrac: 0.82, curveOffsetY: 0 },
        drawings: [
          { kind: "run", from: [62, 34], to: [58, 35], label: "Bergkamp oferece parede" },
          { kind: "pass", from: [48, 34], to: [58, 35], label: "Passe entre volantes" },
        ],
        zone: [53, 29, 13, 14, "PAREDE DE BERGKAMP"],
      },
      {
        move: { pires: [63, 24], r_ld: [68, 23] },
        ball: { kind: "carry", carrierId: "bergkamp" },
        drawings: [
          { kind: "run", from: [57, 15], to: [63, 24], curveOffsetY: 2, label: "Pirès arrasta lateral" },
          { kind: "pressure", from: [66, 15], to: [68, 23] },
        ],
        zone: [58, 16, 15, 14, "CORREDOR DESOCUPADO"],
      },
      {
        move: { henry: [75, 13], cole: [58, 11], r_z1: [79, 22] },
        ball: { kind: "pass", fromActorId: "bergkamp", toActorId: "henry", startFrac: 0.16, endFrac: 0.85, curveOffsetY: -3 },
        drawings: [
          { kind: "run", from: [66, 26], to: [75, 13], curveOffsetY: -3, label: "Henry acelera à esquerda" },
          { kind: "pass", from: [58, 35], to: [75, 13], curveOffsetY: -3, label: "Recebe em movimento" },
        ],
        zone: [67, 7, 16, 15, "ESPAÇO DE HENRY"],
      },
    ],
  }),
];
