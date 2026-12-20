import type { PlaybookScene } from "@ginga/contracts";
import { buildPlaybookScene } from "./sceneBuilder";

/**
 * 10 cenas do Capítulo 3 (Resposta, passos 9–12) das 10 campanhas do Brasileirão.
 */
export const BRASILEIRAO_RESP_SCENES: PlaybookScene[] = [
  // #1 Flamengo 2019 — Se o rival lançar às costas (11×11)
  buildPlaybookScene({
    slug: "flamengo-2019",
    isReducedClip: false,
    scopeNote: "Equipe completa (11×11) · cobertura à bola longa e segunda bola de Arão",
    contextSummary:
      "Quando o zagueiro rival escapa para lançar, um zagueiro acompanha a corrida, o outro dá sobra, o lateral oposto fecha o centro e Arão ataca a segunda bola.",
    homeColor: "#EF4444",
    awayColor: "#E2E8F0",
    actors: [
      { id: "f_gk", side: "home", number: "1", role: "gk", pos: [26, 34] },
      { id: "f_le", side: "home", number: "16", label: "F. Luís", pos: [52, 14] },
      { id: "f_z1", side: "home", number: "3", label: "R. Caio", pos: [52, 27] },
      { id: "f_z2", side: "home", number: "24", label: "P. Marí", pos: [52, 41] },
      { id: "f_ld", side: "home", number: "13", label: "Rafinha", pos: [53, 53] },
      { id: "f_v1", side: "home", number: "5", label: "Arão", pos: [63, 36] },
      { id: "f_v2", side: "home", number: "8", label: "Gerson", pos: [65, 25] },
      { id: "f_me", side: "home", number: "14", label: "Arrascaeta", pos: [73, 18] },
      { id: "f_md", side: "home", number: "7", label: "É. Ribeiro", pos: [73, 50] },
      { id: "f_gabi", side: "home", number: "9", label: "Gabigol", pos: [81, 31] },
      { id: "f_bh", side: "home", number: "27", label: "B. Henrique", pos: [80, 42] },
      { id: "r_gk", side: "away", number: "1", role: "gk", pos: [97, 34] },
      { id: "r_z1", side: "away", number: "4", pos: [85, 25] },
      { id: "r_z2", side: "away", number: "5", pos: [85, 43] },
      { id: "r_ld", side: "away", number: "2", pos: [75, 11] },
      { id: "r_le", side: "away", number: "3", pos: [75, 57] },
      { id: "r_v", side: "away", number: "6", pos: [71, 35] },
      { id: "r_m1", side: "away", number: "8", pos: [63, 27] },
      { id: "r_m2", side: "away", number: "10", pos: [63, 44] },
      { id: "r_pe", side: "away", number: "11", pos: [54, 15] },
      { id: "r_pd", side: "away", number: "7", pos: [54, 54] },
      { id: "r_9", side: "away", number: "9", pos: [55, 26] },
    ],
    steps: [
      {
        move: { r_z1: [79, 23], f_gabi: [82, 28] },
        ball: { kind: "carry", carrierId: "r_z1" },
        drawings: [
          { kind: "run", from: [85, 25], to: [79, 23], label: "Zagueiro escapa e ergue cabeça" },
        ],
        zone: [74, 17, 15, 14, "PREPARAÇÃO DO LANÇAMENTO"],
      },
      {
        move: { r_9: [39, 22], f_z1: [40, 24], f_z2: [36, 36] },
        ball: { kind: "pass", fromActorId: "r_z1", toActorId: "f_z1", startFrac: 0.14, endFrac: 0.84, curveOffsetY: -4 },
        drawings: [
          { kind: "pass", from: [79, 23], to: [40, 24], curveOffsetY: -4, label: "Lançamento longo" },
          { kind: "run", from: [52, 27], to: [40, 24], label: "Acompanha o duelo" },
          { kind: "run", from: [52, 41], to: [36, 36], label: "Outro faz a sobra" },
        ],
        zone: [33, 18, 15, 23, "DUELO COM SOBRA"],
      },
      {
        move: { f_ld: [41, 44], f_le: [43, 16] },
        ball: { kind: "carry", carrierId: "f_z1" },
        drawings: [
          { kind: "run", from: [53, 53], to: [41, 44], label: "Lateral oposto fecha o centro" },
        ],
        zone: [36, 36, 14, 16, "FECHAMENTO DO CENTRO"],
      },
      {
        move: { f_v1: [47, 32], f_v2: [55, 26], r_m1: [53, 30] },
        ball: { kind: "pass", fromActorId: "f_z1", toActorId: "f_v1", startFrac: 0.16, endFrac: 0.82, curveOffsetY: 1 },
        drawings: [
          { kind: "run", from: [63, 36], to: [47, 32], label: "Arão ocupa a 2ª bola" },
          { kind: "pass", from: [40, 24], to: [47, 32], label: "Reinicia a posse" },
        ],
        zone: [42, 26, 14, 15, "RETOMADA NA 2ª BOLA"],
      },
    ],
  }),

  // #2 Corinthians 2015 — Quando o rival comprime a direita
  buildPlaybookScene({
    slug: "corinthians-2015",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · retorno a Ralf e virada para Renato Augusto",
    contextSummary:
      "Com a direita comprimida, Jadson devolve a Ralf, a inversão encontra Renato Augusto diante do bloco deslocado e o triângulo renasce à esquerda.",
    actors: [
      { id: "ralf", side: "home", number: "5", label: "Ralf", pos: [50, 39] },
      { id: "jadson", side: "home", number: "10", label: "Jadson", pos: [65, 53] },
      { id: "fagner", side: "home", number: "23", label: "Fagner", pos: [63, 61] },
      { id: "renato", side: "home", number: "8", label: "R. Augusto", pos: [62, 24] },
      { id: "uendel", side: "home", number: "6", label: "Uendel", pos: [54, 10] },
      { id: "malcom", side: "home", number: "21", label: "Malcom", pos: [70, 15] },
      { id: "r_le", side: "away", number: "3", pos: [69, 55] },
      { id: "r_v", side: "away", number: "6", pos: [63, 47] },
      { id: "r_m", side: "away", number: "8", pos: [65, 34] },
      { id: "r_ld", side: "away", number: "2", pos: [73, 19] },
    ],
    steps: [
      {
        move: { r_le: [67, 54], r_v: [62, 50] },
        ball: { kind: "carry", carrierId: "jadson" },
        drawings: [
          { kind: "pressure", from: [69, 55], to: [67, 54], label: "Dois rivais comprimem direita" },
          { kind: "pressure", from: [63, 47], to: [62, 50] },
        ],
        zone: [59, 46, 14, 15, "DIREITA BLOQUEADA"],
      },
      {
        move: { ralf: [52, 38] },
        ball: { kind: "pass", fromActorId: "jadson", toActorId: "ralf", startFrac: 0.16, endFrac: 0.82, curveOffsetY: -1 },
        drawings: [
          { kind: "pass", from: [65, 53], to: [52, 38], label: "Devolução segura a Ralf" },
        ],
        zone: [48, 33, 16, 18, "DESAFOGO PELO VOLANTE"],
      },
      {
        move: { renato: [64, 22], r_m: [66, 29] },
        ball: { kind: "pass", fromActorId: "ralf", toActorId: "renato", startFrac: 0.16, endFrac: 0.84, curveOffsetY: -2 },
        drawings: [
          { kind: "pass", from: [52, 38], to: [64, 22], curveOffsetY: -2, label: "Inversão em Renato Augusto" },
        ],
        zone: [58, 17, 15, 14, "BLOCO RIVAL DESLOCADO"],
      },
      {
        move: { uendel: [73, 9], malcom: [74, 22], r_ld: [75, 15] },
        ball: { kind: "pass", fromActorId: "renato", toActorId: "uendel", startFrac: 0.18, endFrac: 0.84, curveOffsetY: -2 },
        drawings: [
          { kind: "run", from: [54, 10], to: [73, 9], label: "Lateral ultrapassa" },
          { kind: "run", from: [70, 15], to: [74, 22], label: "Ponta entra por dentro" },
          { kind: "pass", from: [64, 22], to: [73, 9], label: "Novo triângulo na esquerda" },
        ],
        zone: [62, 6, 18, 20, "TRIÂNGULO RECRIADO"],
      },
    ],
  }),

  // #3 Flamengo 1982 — Recompor após o corte
  buildPlaybookScene({
    slug: "flamengo-1982",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · recomposição imediata atrás da bola",
    contextSummary:
      "Após o corte do zagueiro rival, Lico bloqueia o primeiro passe vertical, Andrade protege a entrada da área e Júnior retorna pelo corredor.",
    homeColor: "#EF4444",
    actors: [
      { id: "andrade", side: "home", number: "5", label: "Andrade", pos: [51, 35] },
      { id: "junior", side: "home", number: "4", label: "Júnior", pos: [70, 11] },
      { id: "lito", side: "home", number: "11", label: "Lico", pos: [72, 26] },
      { id: "zico", side: "home", number: "10", label: "Zico", pos: [76, 36] },
      { id: "mozer", side: "home", number: "3", label: "Mozer", pos: [35, 34] },
      { id: "r_z", side: "away", number: "4", pos: [82, 33] },
      { id: "r_v", side: "away", number: "6", pos: [68, 32] },
      { id: "r_ext", side: "away", number: "7", pos: [57, 13] },
      { id: "r_9", side: "away", number: "9", pos: [46, 34] },
    ],
    steps: [
      {
        move: { r_z: [79, 32], r_v: [69, 32] },
        ball: { kind: "interception", fromActorId: "zico", interceptorId: "r_z", startFrac: 0.14, endFrac: 0.72, curveOffsetY: 0 },
        drawings: [
          { kind: "pass", from: [76, 36], to: [79, 32], label: "Corte do zagueiro" },
        ],
        zone: [74, 26, 13, 14, "PERDA NA ÁREA"],
      },
      {
        move: { lito: [72, 31], r_z: [77, 30] },
        ball: { kind: "carry", carrierId: "r_z" },
        drawings: [
          { kind: "pressure", from: [72, 26], to: [72, 31], label: "Ponta fecha passe vertical" },
        ],
        zone: [68, 25, 14, 13, "SAÍDA VERTICAL BLOQUEADA"],
      },
      {
        move: { andrade: [44, 34], r_ext: [54, 14], r_z: [73, 25] },
        ball: { kind: "pass", fromActorId: "r_z", toActorId: "r_ext", startFrac: 0.2, endFrac: 0.84, curveOffsetY: -3 },
        drawings: [
          { kind: "run", from: [51, 35], to: [44, 34], label: "Andrade fecha frente da zaga" },
          { kind: "pass", from: [73, 25], to: [54, 14], curveOffsetY: -3, label: "Rival forçado para fora" },
        ],
        zone: [40, 27, 14, 15, "CENTRO PROTEGIDO"],
      },
      {
        move: { junior: [46, 14], lito: [56, 26], zico: [59, 35], r_ext: [50, 14] },
        ball: { kind: "carry", carrierId: "r_ext" },
        drawings: [
          { kind: "run", from: [70, 11], to: [46, 14], label: "Lateral volta pelo corredor" },
          { kind: "run", from: [72, 31], to: [56, 26], label: "Todos atrás da bola" },
        ],
        zone: [41, 10, 21, 30, "RECOMPOSIÇÃO COLETIVA"],
      },
    ],
  }),

  // #4 Cruzeiro 2003 — Se Alex receber marcação individual
  buildPlaybookScene({
    slug: "cruzeiro-2003",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · infiltração do interior no espaço aberto por Alex",
    contextSummary:
      "Quando Alex leva seu marcador individual para a lateral, o interior infiltra no centro livre e tabela com o atacante que faz parede.",
    actors: [
      { id: "alex", side: "home", number: "10", label: "Alex", pos: [65, 34] },
      { id: "wendel", side: "home", number: "7", label: "Wendel", pos: [57, 23] },
      { id: "maldonado", side: "home", number: "5", label: "Maldonado", pos: [51, 36] },
      { id: "aristizabal", side: "home", number: "9", label: "Aristizábal", pos: [78, 32] },
      { id: "deivid", side: "home", number: "11", label: "Deivid", pos: [81, 45] },
      { id: "r_v", side: "away", number: "6", pos: [68, 35] },
      { id: "r_z1", side: "away", number: "4", pos: [84, 32] },
      { id: "r_z2", side: "away", number: "5", pos: [84, 44] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [98, 34] },
    ],
    steps: [
      {
        move: { alex: [67, 55], r_v: [69, 53] },
        ball: { kind: "carry", carrierId: "maldonado" },
        drawings: [
          { kind: "run", from: [65, 34], to: [67, 55], label: "Alex leva o marcador fora" },
          { kind: "pressure", from: [68, 35], to: [69, 53] },
        ],
        zone: [62, 46, 13, 15, "MARCAÇÃO INDIVIDUAL ATRAÍDA"],
      },
      {
        move: { wendel: [67, 34] },
        ball: { kind: "pass", fromActorId: "maldonado", toActorId: "wendel", startFrac: 0.18, endFrac: 0.82, curveOffsetY: 0 },
        drawings: [
          { kind: "run", from: [57, 23], to: [67, 34], label: "Interior ocupa o centro livre" },
          { kind: "pass", from: [51, 36], to: [67, 34] },
        ],
        zone: [61, 28, 14, 14, "CENTRO LIBERADO"],
      },
      {
        move: { aristizabal: [75, 33], deivid: [88, 46], r_z2: [88, 44] },
        ball: { kind: "pass", fromActorId: "wendel", toActorId: "aristizabal", startFrac: 0.16, endFrac: 0.8, curveOffsetY: 0 },
        drawings: [
          { kind: "run", from: [78, 32], to: [75, 33], label: "Parede do 1º atacante" },
          { kind: "run", from: [81, 45], to: [88, 46], label: "Outro empurra linha" },
          { kind: "pass", from: [67, 34], to: [75, 33] },
        ],
        zone: [71, 27, 15, 14, "TABELA COM A DUPLA"],
      },
      {
        move: { wendel: [84, 34], r_z1: [86, 29], gk: [96, 34] },
        ball: { kind: "pass", fromActorId: "aristizabal", toActorId: "wendel", startFrac: 0.14, endFrac: 0.84, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [75, 33], to: [84, 34], label: "Devolução na corrida" },
          { kind: "run", from: [67, 34], to: [84, 34], label: "Interior entra livre na área" },
        ],
        zone: [77, 28, 14, 14, "INFILTRAÇÃO NA ÁREA"],
      },
    ],
  }),

  // #5 Grêmio 2017 — Se Luan estiver cercado (CRITÉRIO DE REVISÃO!)
  buildPlaybookScene({
    slug: "gremio-2017",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · alternativa com Ramiro, Edílson e pivô de Barrios",
    contextSummary:
      "Quando o volante impede o giro de Luan, ele devolve de primeira a Ramiro e muda de corredor enquanto Edílson sustenta a largura e Barrios puxa o zagueiro.",
    homeColor: "#00D1FF",
    actors: [
      { id: "arthur", side: "home", number: "29", label: "Arthur", pos: [55, 42] },
      { id: "luan", side: "home", number: "7", label: "Luan", pos: [69, 41] },
      { id: "ramiro", side: "home", number: "17", label: "Ramiro", pos: [64, 52] },
      { id: "edilson", side: "home", number: "2", label: "Edílson", pos: [62, 61] },
      { id: "barrios", side: "home", number: "18", label: "Barrios", pos: [81, 33] },
      { id: "r_v1", side: "away", number: "6", pos: [72, 42] },
      { id: "r_v2", side: "away", number: "8", pos: [68, 33] },
      { id: "r_le", side: "away", number: "3", pos: [73, 57] },
      { id: "r_z1", side: "away", number: "4", pos: [85, 33] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [98, 34] },
    ],
    steps: [
      {
        durationMs: 2900,
        move: { r_v1: [71, 41], luan: [68, 41], edilson: [68, 61] },
        ball: { kind: "pass", fromActorId: "arthur", toActorId: "luan", startFrac: 0.16, endFrac: 0.8, curveOffsetY: 0 },
        drawings: [
          { kind: "pass", from: [55, 42], to: [68, 41] },
          { kind: "pressure", from: [72, 42], to: [71, 41], label: "Volante impede giro de Luan" },
          { kind: "run", from: [62, 61], to: [68, 61], label: "Edílson mantém largura" },
        ],
        zone: [64, 35, 13, 13, "LUAN CERCADO DE COSTAS"],
      },
      {
        durationMs: 3000,
        move: { ramiro: [67, 50], luan: [71, 29], r_le: [73, 58] },
        ball: { kind: "pass", fromActorId: "luan", toActorId: "ramiro", startFrac: 0.14, endFrac: 0.78, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [68, 41], to: [67, 50], label: "Devolução de 1ª a Ramiro" },
          { kind: "run", from: [68, 41], to: [71, 29], curveOffsetY: -2, label: "Luan muda de corredor" },
        ],
        zone: [63, 25, 14, 29, "TROCA DE CORREDOR"],
      },
      {
        durationMs: 3000,
        move: { barrios: [76, 37], r_z1: [80, 38], ramiro: [69, 48] },
        ball: { kind: "pass", fromActorId: "ramiro", toActorId: "barrios", startFrac: 0.18, endFrac: 0.84, curveOffsetY: 0 },
        drawings: [
          { kind: "run", from: [81, 33], to: [76, 37], label: "Barrios recua como pivô" },
          { kind: "pressure", from: [85, 33], to: [80, 38], label: "Tira zagueiro de posição" },
          { kind: "pass", from: [69, 48], to: [76, 37] },
        ],
        zone: [72, 31, 14, 14, "PIVÔ DE BARRIOS"],
      },
      {
        durationMs: 3200,
        move: { luan: [84, 27], r_v2: [75, 32], gk: [96, 31] },
        ball: { kind: "pass", fromActorId: "barrios", toActorId: "luan", startFrac: 0.16, endFrac: 0.84, curveOffsetY: -2 },
        drawings: [
          { kind: "pass", from: [76, 37], to: [84, 27], curveOffsetY: -2, label: "Apoio encontra Luan livre" },
          { kind: "run", from: [71, 29], to: [84, 27], label: "Nova altura para acelerar" },
        ],
        zone: [76, 21, 16, 15, "LUAN LIVRE EM NOVA ALTURA"],
      },
    ],
  }),

  // #6 Palmeiras 1973 — Se o marcador não saltar
  buildPlaybookScene({
    slug: "palmeiras-1973",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · condução paciente de Ademir e tabela com César",
    contextSummary:
      "Sem salto do marcador, Ademir conduz devagar até forçar a reação, tabela com César que arrasta o zagueiro e libera a chegada de Leivinha.",
    homeColor: "#10B981",
    actors: [
      { id: "dudu", side: "home", number: "5", label: "Dudu", pos: [50, 41] },
      { id: "ademir", side: "home", number: "10", label: "Ademir", pos: [58, 33] },
      { id: "cesar", side: "home", number: "9", label: "César", pos: [79, 36] },
      { id: "leivinha", side: "home", number: "8", label: "Leivinha", pos: [71, 23] },
      { id: "edu", side: "home", number: "7", label: "Edu", pos: [74, 57] },
      { id: "r_v", side: "away", number: "6", pos: [69, 35] },
      { id: "r_z1", side: "away", number: "4", pos: [84, 37] },
      { id: "r_z2", side: "away", number: "5", pos: [84, 25] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [98, 34] },
    ],
    steps: [
      {
        move: { r_v: [69, 34], ademir: [61, 33] },
        ball: { kind: "carry", carrierId: "ademir" },
        drawings: [
          { kind: "run", from: [58, 33], to: [61, 33], label: "Rival mantém a zona" },
        ],
        zone: [64, 28, 12, 14, "MARCADOR ESPERA O PASSE"],
      },
      {
        move: { ademir: [67, 34], dudu: [55, 41] },
        ball: { kind: "carry", carrierId: "ademir" },
        drawings: [
          { kind: "run", from: [61, 33], to: [67, 34], label: "Ademir conduz sem pressa" },
        ],
        zone: [61, 28, 13, 13, "CADÊNCIA QUE PROVOCA"],
      },
      {
        move: { cesar: [74, 37], r_z1: [79, 38] },
        ball: { kind: "pass", fromActorId: "ademir", toActorId: "cesar", startFrac: 0.16, endFrac: 0.82, curveOffsetY: 1 },
        drawings: [
          { kind: "run", from: [79, 36], to: [74, 37], label: "Referência recua p/ tabela" },
          { kind: "pressure", from: [84, 37], to: [79, 38], label: "Leva o zagueiro" },
          { kind: "pass", from: [67, 34], to: [74, 37] },
        ],
        zone: [70, 31, 14, 13, "ZAGUEIRO REMOVIDO"],
      },
      {
        move: { leivinha: [86, 32], r_z2: [86, 25], gk: [96, 33] },
        ball: { kind: "pass", fromActorId: "cesar", toActorId: "leivinha", startFrac: 0.16, endFrac: 0.86, curveOffsetY: -2 },
        drawings: [
          { kind: "run", from: [71, 23], to: [86, 32], curveOffsetY: 2, label: "2º atacante ganha o espaço" },
          { kind: "pass", from: [74, 37], to: [86, 32], label: "Devolução na corrida" },
        ],
        zone: [79, 26, 14, 14, "CHEGADA NO VAZIO"],
      },
    ],
  }),

  // #7 São Paulo 2007 — Se o adversário mudar o lado
  buildPlaybookScene({
    slug: "sao-paulo-2007",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · deslize dos três zagueiros e fechamento do ala distante",
    contextSummary:
      "Na inversão rival, o ala distante fecha o segundo poste antes de saltar, a linha de três desliza sem abrir a área e o volante controla o retorno.",
    homeColor: "#EF4444",
    actors: [
      { id: "gk", side: "home", number: "1", role: "gk", pos: [10, 34] },
      { id: "z_e", side: "home", number: "4", label: "Alex Silva", pos: [24, 21] },
      { id: "z_c", side: "home", number: "5", label: "Miranda", pos: [23, 33] },
      { id: "z_d", side: "home", number: "3", label: "A. Dias", pos: [25, 45] },
      { id: "ala_d", side: "home", number: "2", label: "Ilsinho", pos: [33, 56] },
      { id: "vol", side: "home", number: "8", label: "Richarlyson", pos: [37, 29] },
      { id: "r_ext_e", side: "away", number: "11", pos: [41, 11] },
      { id: "r_ext_d", side: "away", number: "7", pos: [43, 58] },
      { id: "r_9", side: "away", number: "9", pos: [30, 36] },
      { id: "r_10", side: "away", number: "10", pos: [46, 44] },
    ],
    steps: [
      {
        move: { r_ext_d: [40, 58] },
        ball: { kind: "pass", fromActorId: "r_ext_e", toActorId: "r_ext_d", startFrac: 0.14, endFrac: 0.86, curveOffsetY: 6 },
        drawings: [
          { kind: "pass", from: [41, 11], to: [40, 58], curveOffsetY: 6, label: "Rival inverte rapidamente" },
        ],
        zone: [34, 48, 16, 16, "MUDANÇA DE LADO"],
      },
      {
        move: { ala_d: [25, 48], r_ext_d: [37, 58] },
        ball: { kind: "carry", carrierId: "r_ext_d" },
        drawings: [
          { kind: "run", from: [33, 56], to: [25, 48], label: "Fecha 2º poste antes de sair" },
        ],
        zone: [20, 42, 14, 15, "SEGUNDO POSTE PROTEGIDO"],
      },
      {
        move: { z_e: [23, 27], z_c: [23, 37], z_d: [29, 49] },
        ball: { kind: "carry", carrierId: "r_ext_d" },
        drawings: [
          { kind: "run", from: [24, 21], to: [23, 27], label: "Três desliza sem abrir área" },
          { kind: "run", from: [23, 33], to: [23, 37] },
        ],
        zone: [19, 25, 13, 27, "ENTRADA DA ÁREA GUARDADA"],
      },
      {
        move: { vol: [37, 45], z_d: [34, 54], ala_d: [31, 51] },
        ball: { kind: "carry", carrierId: "r_ext_d" },
        drawings: [
          { kind: "run", from: [37, 29], to: [37, 45], label: "Volante guarda corredor de retorno" },
          { kind: "pressure", from: [29, 49], to: [34, 54], label: "Zagueiro encurta no receptor" },
        ],
        zone: [29, 40, 15, 20, "COBERTURA POR SETOR"],
      },
    ],
  }),

  // #8 Santos 2002 — Se chegar a segunda marcação
  buildPlaybookScene({
    slug: "santos-2002",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · tabela Robinho–Diego contra a dobra defensiva",
    contextSummary:
      "Quando a cobertura chega para dobrar Robinho, Diego surge atrás dos dois marcadores e devolve no lado cego para a finalização.",
    homeColor: "#E2E8F0",
    actors: [
      { id: "robinho", side: "home", number: "7", label: "Robinho", pos: [70, 18] },
      { id: "diego", side: "home", number: "10", label: "Diego", pos: [60, 29] },
      { id: "elano", side: "home", number: "11", label: "Elano", pos: [68, 48] },
      { id: "renato", side: "home", number: "8", label: "Renato", pos: [52, 34] },
      { id: "r_ld", side: "away", number: "2", pos: [76, 17] },
      { id: "r_v", side: "away", number: "5", pos: [73, 26] },
      { id: "r_z", side: "away", number: "4", pos: [84, 30] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [98, 34] },
    ],
    steps: [
      {
        move: { r_ld: [75, 18], r_v: [74, 21], robinho: [71, 19] },
        ball: { kind: "carry", carrierId: "robinho" },
        drawings: [
          { kind: "pressure", from: [73, 26], to: [74, 21], label: "Cobertura encosta para dobrar" },
        ],
        zone: [68, 13, 12, 13, "DOBRA DEFENSIVA"],
      },
      {
        move: { diego: [64, 24] },
        ball: { kind: "pass", fromActorId: "robinho", toActorId: "diego", startFrac: 0.16, endFrac: 0.8, curveOffsetY: 1 },
        drawings: [
          { kind: "run", from: [60, 29], to: [64, 24], label: "Diego oferece devolução" },
          { kind: "pass", from: [71, 19], to: [64, 24] },
        ],
        zone: [60, 19, 13, 13, "APOIO ATRÁS DA DOBRA"],
      },
      {
        move: { robinho: [82, 14], r_ld: [78, 19], r_v: [73, 24] },
        ball: { kind: "carry", carrierId: "diego" },
        drawings: [
          { kind: "run", from: [71, 19], to: [82, 14], curveOffsetY: -2, label: "Acelera pelo lado cego" },
        ],
        zone: [74, 10, 15, 13, "LADO CEGO DO MARCADOR"],
      },
      {
        move: { robinho: [90, 21], r_z: [87, 27], gk: [96, 30] },
        ball: { kind: "pass", fromActorId: "diego", toActorId: "robinho", startFrac: 0.14, endFrac: 0.84, curveOffsetY: -2 },
        drawings: [
          { kind: "pass", from: [64, 24], to: [90, 21], curveOffsetY: -2, label: "Devolução na frente" },
          { kind: "run", from: [82, 14], to: [90, 21], label: "Chegada para finalizar" },
        ],
        zone: [82, 15, 14, 15, "CHEGADA PARA CONCLUIR"],
      },
    ],
  }),

  // #9 Palmeiras 2022 — Se a dobra não vier
  buildPlaybookScene({
    slug: "palmeiras-2022",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · duelo de Dudu por fora e ataque ao 2º poste",
    contextSummary:
      "Quando o zagueiro não sai para dobrar, Dudu ataca o lateral por fora, Rony puxa o primeiro zagueiro e Scarpa ataca o segundo poste.",
    homeColor: "#10B981",
    actors: [
      { id: "dudu", side: "home", number: "7", label: "Dudu", pos: [73, 59] },
      { id: "rony", side: "home", number: "10", label: "Rony", pos: [81, 41] },
      { id: "scarpa", side: "home", number: "14", label: "Scarpa", pos: [74, 16] },
      { id: "veiga", side: "home", number: "23", label: "Veiga", pos: [70, 35] },
      { id: "r_le", side: "away", number: "3", pos: [78, 56] },
      { id: "r_z2", side: "away", number: "5", pos: [85, 42] },
      { id: "r_z1", side: "away", number: "4", pos: [85, 29] },
      { id: "r_ld", side: "away", number: "2", pos: [83, 18] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [98, 35] },
    ],
    steps: [
      {
        move: { r_z2: [85, 41], r_le: [78, 57] },
        ball: { kind: "carry", carrierId: "dudu" },
        drawings: [
          { kind: "pressure", from: [85, 42], to: [85, 41], label: "Zagueiro protege centro" },
        ],
        zone: [74, 51, 13, 13, "LATERAL SOZINHO NO 1×1"],
      },
      {
        move: { dudu: [89, 61], r_le: [87, 57] },
        ball: { kind: "carry", carrierId: "dudu" },
        drawings: [
          { kind: "run", from: [73, 59], to: [89, 61], curveOffsetY: 2, label: "Dudu ataca por fora" },
        ],
        zone: [80, 54, 16, 12, "FUNDO GANHO POR FORA"],
      },
      {
        move: { rony: [92, 40], r_z2: [91, 41], r_z1: [90, 32] },
        ball: { kind: "carry", carrierId: "dudu" },
        drawings: [
          { kind: "run", from: [81, 41], to: [92, 40], label: "Rony puxa 1º zagueiro" },
        ],
        zone: [86, 35, 11, 13, "PRIMEIRO POSTE ARRASTADO"],
      },
      {
        move: { scarpa: [91, 23], r_ld: [88, 22], gk: [97, 33] },
        ball: { kind: "pass", fromActorId: "dudu", toActorId: "scarpa", startFrac: 0.14, endFrac: 0.86, curveOffsetY: -3 },
        drawings: [
          { kind: "run", from: [74, 16], to: [91, 23], label: "Ponta oposto ao 2º poste" },
          { kind: "pass", from: [89, 61], to: [91, 23], curveOffsetY: -3, label: "Cruzamento na 2ª trave" },
        ],
        zone: [84, 18, 13, 13, "ATAQUE AO SEGUNDO POSTE"],
      },
    ],
  }),

  // #10 Botafogo 2024 — Se o pivô estiver fechado
  buildPlaybookScene({
    slug: "botafogo-2024",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · alternativa pela diagonal de Luiz Henrique",
    contextSummary:
      "Quando o zagueiro antecipa Igor Jesus, Almada aproxima de frente para a direita, Luiz Henrique faz diagonal com o lateral aberto e o centroavante ataca a área.",
    homeColor: "#E2E8F0",
    actors: [
      { id: "marlon", side: "home", number: "17", label: "M. Freitas", pos: [52, 34] },
      { id: "almada", side: "home", number: "18", label: "Almada", pos: [60, 41] },
      { id: "igor", side: "home", number: "99", label: "I. Jesus", pos: [74, 34] },
      { id: "lh", side: "home", number: "7", label: "L. Henrique", pos: [71, 56] },
      { id: "vitinho", side: "home", number: "2", label: "Vitinho", pos: [62, 61] },
      { id: "r_z1", side: "away", number: "4", pos: [77, 34] },
      { id: "r_z2", side: "away", number: "5", pos: [81, 45] },
      { id: "r_le", side: "away", number: "3", pos: [76, 57] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [98, 34] },
    ],
    steps: [
      {
        move: { r_z1: [72, 34], igor: [75, 33] },
        ball: { kind: "carry", carrierId: "marlon" },
        drawings: [
          { kind: "pressure", from: [77, 34], to: [72, 34], label: "Zagueiro antecipa o pivô" },
        ],
        zone: [69, 28, 12, 13, "PASSE NO PÉ FECHADO"],
      },
      {
        move: { almada: [62, 43] },
        ball: { kind: "pass", fromActorId: "marlon", toActorId: "almada", startFrac: 0.16, endFrac: 0.82, curveOffsetY: 1 },
        drawings: [
          { kind: "run", from: [60, 41], to: [62, 43], label: "Meia recebe de frente" },
          { kind: "pass", from: [52, 34], to: [62, 43] },
        ],
        zone: [57, 37, 13, 13, "ORIENTADO AO CORREDOR"],
      },
      {
        move: { lh: [82, 47], vitinho: [74, 61], r_le: [78, 58] },
        ball: { kind: "carry", carrierId: "almada" },
        drawings: [
          { kind: "run", from: [71, 56], to: [82, 47], curveOffsetY: -2, label: "Luiz Henrique em diagonal" },
          { kind: "run", from: [62, 61], to: [74, 61], label: "Lateral oferece fora" },
        ],
        zone: [72, 42, 16, 21, "DIAGONAL + LARGURA"],
      },
      {
        move: { lh: [88, 43], igor: [88, 31], r_z2: [85, 45], gk: [96, 36] },
        ball: { kind: "pass", fromActorId: "almada", toActorId: "lh", startFrac: 0.14, endFrac: 0.84, curveOffsetY: 2 },
        drawings: [
          { kind: "pass", from: [62, 43], to: [88, 43], curveOffsetY: 2, label: "Passe na corrida" },
          { kind: "run", from: [75, 33], to: [88, 31], label: "Atacante muda direção p/ área" },
        ],
        zone: [80, 28, 15, 20, "ATAQUE DUPLO À ÁREA"],
      },
    ],
  }),
];
