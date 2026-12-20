import type { PlaybookScene } from "@ginga/contracts";
import { buildPlaybookScene } from "./sceneBuilder";

/**
 * 10 cenas do Capítulo 1 (Preparação, passos 1–4) das 10 campanhas do Brasileirão.
 */
export const BRASILEIRAO_PREP_SCENES: PlaybookScene[] = [
  // #1 Flamengo 2019 — Preparar a recuperação (11×11)
  buildPlaybookScene({
    slug: "flamengo-2019",
    isReducedClip: false,
    scopeNote: "Equipe completa (11×11) · encaixe da dupla antes da saída rival",
    contextSummary:
      "Gabigol orienta a saída rival de lado, Bruno Henrique vigia o volante e Éverton Ribeiro aproxima-se do lateral antes da bola chegar.",
    homeColor: "#EF4444",
    awayColor: "#E2E8F0",
    actors: [
      { id: "f_gk", side: "home", number: "1", role: "gk", pos: [20, 34] },
      { id: "f_le", side: "home", number: "16", label: "F. Luís", pos: [45, 13] },
      { id: "f_z1", side: "home", number: "3", label: "R. Caio", pos: [44, 27] },
      { id: "f_z2", side: "home", number: "24", label: "P. Marí", pos: [44, 41] },
      { id: "f_ld", side: "home", number: "13", label: "Rafinha", pos: [45, 55] },
      { id: "f_v1", side: "home", number: "5", label: "Arão", pos: [57, 39] },
      { id: "f_v2", side: "home", number: "8", label: "Gerson", pos: [58, 26] },
      { id: "f_me", side: "home", number: "14", label: "Arrascaeta", pos: [65, 16] },
      { id: "f_md", side: "home", number: "7", label: "É. Ribeiro", pos: [65, 51] },
      { id: "f_gabi", side: "home", number: "9", label: "Gabigol", pos: [74, 30] },
      { id: "f_bh", side: "home", number: "27", label: "B. Henrique", pos: [73, 41] },
      { id: "r_gk", side: "away", number: "1", role: "gk", pos: [97, 34] },
      { id: "r_z1", side: "away", number: "4", pos: [85, 25] },
      { id: "r_z2", side: "away", number: "5", pos: [85, 43] },
      { id: "r_ld", side: "away", number: "2", pos: [76, 10] },
      { id: "r_le", side: "away", number: "3", pos: [76, 58] },
      { id: "r_v", side: "away", number: "6", pos: [73, 35] },
      { id: "r_m1", side: "away", number: "8", pos: [61, 24] },
      { id: "r_m2", side: "away", number: "10", pos: [61, 44] },
      { id: "r_pe", side: "away", number: "11", pos: [50, 12] },
      { id: "r_pd", side: "away", number: "7", pos: [50, 56] },
      { id: "r_9", side: "away", number: "9", pos: [47, 34] },
    ],
    steps: [
      {
        move: { r_z1: [86, 20], r_z2: [86, 48] },
        ball: { kind: "carry", carrierId: "r_gk" },
        drawings: [
          { kind: "run", from: [85, 25], to: [86, 20], label: "Zagueiros abrem na saída" },
          { kind: "run", from: [85, 43], to: [86, 48] },
        ],
        zone: [81, 16, 18, 36, "SAÍDA ABERTA NO GOLEIRO"],
      },
      {
        move: { f_gabi: [80, 29], r_z2: [85, 47] },
        ball: { kind: "pass", fromActorId: "r_gk", toActorId: "r_z2", startFrac: 0.2, endFrac: 0.82, curveOffsetY: 2 },
        drawings: [
          { kind: "pressure", from: [74, 30], to: [80, 29], label: "Gabigol fecha um lado" },
          { kind: "pass", from: [97, 34], to: [85, 47] },
        ],
        zone: [76, 24, 14, 24, "ORIENTAÇÃO DA PRIMEIRA SAÍDA"],
      },
      {
        move: { f_bh: [75, 37], r_v: [73, 35] },
        ball: { kind: "carry", carrierId: "r_z2" },
        drawings: [
          { kind: "pressure", from: [73, 41], to: [75, 37], label: "B. Henrique cola no volante" },
        ],
        zone: [69, 31, 13, 13, "VOLANTE RIVAL CONTROLADO"],
      },
      {
        move: { f_md: [72, 55], r_le: [75, 58], f_v1: [62, 43] },
        ball: { kind: "pass", fromActorId: "r_z2", toActorId: "r_le", startFrac: 0.16, endFrac: 0.8, curveOffsetY: 2 },
        drawings: [
          { kind: "pass", from: [85, 47], to: [75, 58], label: "Passe induzido ao lateral" },
          { kind: "pressure", from: [65, 51], to: [72, 55], label: "Encurta antes de dominar" },
        ],
        zone: [66, 49, 15, 14, "CERCO PREPARADO NA LATERAL"],
      },
    ],
  }),

  // #2 Corinthians 2015 — Construir o triângulo
  buildPlaybookScene({
    slug: "corinthians-2015",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · formação da terceira opção na direita",
    contextSummary:
      "Os zagueiros acionam Ralf no centro, Fagner recebe aberto e Elias aproxima em diagonal quando o marcador de Jadson fecha o passe interno.",
    actors: [
      { id: "z_e", side: "home", number: "4", label: "Gil", pos: [31, 25] },
      { id: "z_d", side: "home", number: "28", label: "Felipe", pos: [31, 44] },
      { id: "ralf", side: "home", number: "5", label: "Ralf", pos: [44, 37] },
      { id: "fagner", side: "home", number: "23", label: "Fagner", pos: [52, 59] },
      { id: "elias", side: "home", number: "7", label: "Elias", pos: [54, 42] },
      { id: "jadson", side: "home", number: "10", label: "Jadson", pos: [68, 52] },
      { id: "r_a", side: "away", number: "9", pos: [41, 32] },
      { id: "r_me", side: "away", number: "11", pos: [59, 57] },
      { id: "r_le", side: "away", number: "3", pos: [70, 50] },
      { id: "r_v", side: "away", number: "6", pos: [61, 42] },
    ],
    steps: [
      {
        move: { z_d: [34, 44], ralf: [45, 39], r_a: [40, 38] },
        ball: { kind: "pass", fromActorId: "z_e", toActorId: "z_d", startFrac: 0.16, endFrac: 0.8, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [31, 25], to: [34, 44], label: "Zagueiros circulam" },
          { kind: "run", from: [44, 37], to: [45, 39], label: "Ralf oferece o centro" },
        ],
        zone: [29, 32, 20, 18, "BASE COM RALF"],
      },
      {
        move: { fagner: [57, 60], r_me: [61, 58] },
        ball: { kind: "pass", fromActorId: "z_d", toActorId: "fagner", startFrac: 0.16, endFrac: 0.84, curveOffsetY: 2 },
        drawings: [
          { kind: "pass", from: [34, 44], to: [57, 60], curveOffsetY: 2, label: "Passe chega a Fagner" },
        ],
        zone: [50, 52, 15, 13, "LARGURA DE FAGNER"],
      },
      {
        move: { r_le: [65, 53], jadson: [69, 51] },
        ball: { kind: "carry", carrierId: "fagner" },
        drawings: [
          { kind: "pressure", from: [70, 50], to: [65, 53], label: "Marcador fecha passe interno" },
        ],
        zone: [61, 47, 13, 12, "PASSE EM JADSON FECHADO"],
      },
      {
        move: { elias: [62, 47], r_v: [64, 42], fagner: [59, 60] },
        ball: { kind: "pass", fromActorId: "fagner", toActorId: "elias", startFrac: 0.22, endFrac: 0.84, curveOffsetY: 0 },
        drawings: [
          { kind: "run", from: [54, 42], to: [62, 47], label: "Elias cria a 3ª opção" },
          { kind: "pass", from: [59, 60], to: [62, 47], label: "Triângulo montado" },
        ],
        zone: [55, 43, 18, 20, "TRIÂNGULO PRONTO"],
      },
    ],
  }),

  // #3 Flamengo 1982 — Criar o apoio no meio
  buildPlaybookScene({
    slug: "flamengo-1982",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · triangulação Andrade–Adílio–Zico liberando o lateral",
    contextSummary:
      "Andrade atrai o primeiro combate, Adílio baixa formando diagonal e Zico surge no lado oposto do volante para mudar a orientação e soltar Júnior.",
    homeColor: "#EF4444",
    actors: [
      { id: "andrade", side: "home", number: "5", label: "Andrade", pos: [38, 36] },
      { id: "adilio", side: "home", number: "8", label: "Adílio", pos: [52, 42] },
      { id: "zico", side: "home", number: "10", label: "Zico", pos: [60, 31] },
      { id: "junior", side: "home", number: "4", label: "Júnior", pos: [48, 12] },
      { id: "lito", side: "home", number: "11", label: "Lico", pos: [66, 22] },
      { id: "r_a", side: "away", number: "9", pos: [44, 37] },
      { id: "r_v", side: "away", number: "6", pos: [56, 36] },
      { id: "r_m", side: "away", number: "8", pos: [59, 25] },
      { id: "r_ld", side: "away", number: "2", pos: [66, 14] },
    ],
    steps: [
      {
        move: { andrade: [41, 36], r_a: [43, 36] },
        ball: { kind: "carry", carrierId: "andrade" },
        drawings: [
          { kind: "run", from: [38, 36], to: [41, 36], label: "Andrade atrai 1º rival" },
          { kind: "pressure", from: [44, 37], to: [43, 36] },
        ],
        zone: [36, 30, 13, 13, "ATRAÇÃO NA SAÍDA"],
      },
      {
        move: { adilio: [47, 43], r_v: [54, 40] },
        ball: { kind: "pass", fromActorId: "andrade", toActorId: "adilio", startFrac: 0.18, endFrac: 0.82, curveOffsetY: 1 },
        drawings: [
          { kind: "run", from: [52, 42], to: [47, 43], label: "Adílio forma diagonal" },
          { kind: "pass", from: [41, 36], to: [47, 43] },
        ],
        zone: [42, 36, 14, 14, "APOIO DIAGONAL"],
      },
      {
        move: { zico: [57, 25], r_m: [61, 23] },
        ball: { kind: "pass", fromActorId: "adilio", toActorId: "zico", startFrac: 0.2, endFrac: 0.84, curveOffsetY: -1 },
        drawings: [
          { kind: "run", from: [60, 31], to: [57, 25], label: "Zico no outro lado do volante" },
          { kind: "pass", from: [47, 43], to: [57, 25] },
        ],
        zone: [51, 20, 14, 14, "ZICO DE FRENTE"],
      },
      {
        move: { junior: [63, 10], r_ld: [68, 17], lito: [69, 25] },
        ball: { kind: "pass", fromActorId: "zico", toActorId: "junior", startFrac: 0.16, endFrac: 0.84, curveOffsetY: -2 },
        drawings: [
          { kind: "run", from: [48, 12], to: [63, 10], label: "Lateral liberado fora" },
          { kind: "pass", from: [57, 25], to: [63, 10], curveOffsetY: -2, label: "Muda a orientação" },
        ],
        zone: [55, 6, 16, 13, "LATERAL LIVRE NO CORREDOR"],
      },
    ],
  }),

  // #4 Cruzeiro 2003 — Dar tempo ao articulador
  buildPlaybookScene({
    slug: "cruzeiro-2003",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · deslocamento do losango para Alex receber de frente",
    contextSummary:
      "Maldonado e o interior abrem o setor, o lateral ocupa a linha externa, o atacante fixa o zagueiro e Alex troca de lado atrás do volante.",
    actors: [
      { id: "maldonado", side: "home", number: "5", label: "Maldonado", pos: [41, 35] },
      { id: "augusto", side: "home", number: "8", label: "A. Recife", pos: [52, 44] },
      { id: "maicon", side: "home", number: "2", label: "Maicon", pos: [46, 58] },
      { id: "alex", side: "home", number: "10", label: "Alex", pos: [61, 41] },
      { id: "aristizabal", side: "home", number: "9", label: "Aristizábal", pos: [76, 36] },
      { id: "r_v", side: "away", number: "6", pos: [57, 36] },
      { id: "r_m", side: "away", number: "8", pos: [58, 49] },
      { id: "r_le", side: "away", number: "3", pos: [66, 57] },
      { id: "r_z", side: "away", number: "4", pos: [80, 35] },
    ],
    steps: [
      {
        move: { augusto: [54, 52], r_m: [58, 52] },
        ball: { kind: "pass", fromActorId: "maldonado", toActorId: "augusto", startFrac: 0.18, endFrac: 0.82, curveOffsetY: 1 },
        drawings: [
          { kind: "run", from: [52, 44], to: [54, 52], label: "Interior desloca para fora" },
          { kind: "pass", from: [41, 35], to: [54, 52] },
        ],
        zone: [48, 46, 14, 14, "ABERTURA DO INTERIOR"],
      },
      {
        move: { maicon: [62, 60], r_le: [67, 58] },
        ball: { kind: "carry", carrierId: "augusto" },
        drawings: [
          { kind: "run", from: [46, 58], to: [62, 60], label: "Lateral ganha faixa externa" },
        ],
        zone: [55, 53, 15, 12, "LARGURA DO LATERAL"],
      },
      {
        move: { aristizabal: [79, 34], r_z: [81, 34] },
        ball: { kind: "carry", carrierId: "augusto" },
        drawings: [
          { kind: "run", from: [76, 36], to: [79, 34], label: "Atacante fixa o zagueiro" },
        ],
        zone: [74, 28, 13, 13, "ZAGUEIRO FIXADO"],
      },
      {
        move: { alex: [63, 27], r_v: [58, 39] },
        ball: { kind: "pass", fromActorId: "augusto", toActorId: "alex", startFrac: 0.18, endFrac: 0.86, curveOffsetY: -2 },
        drawings: [
          { kind: "run", from: [61, 41], to: [63, 27], label: "Alex troca de lado atrás do volante" },
          { kind: "pass", from: [54, 52], to: [63, 27], curveOffsetY: -2, label: "Recebe de frente" },
        ],
        zone: [57, 22, 14, 14, "TEMPO PARA O ARTICULADOR"],
      },
    ],
  }),

  // #5 Grêmio 2017 — Sair da pressão curta (CRITÉRIO DE REVISÃO!)
  buildPlaybookScene({
    slug: "gremio-2017",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · saída curta com apoio de Michel a Arthur",
    contextSummary:
      "Geromel atrai o atacante e aciona Arthur; Arthur protege de lado enquanto Michel sai da sombra para devolver o passe de frente à próxima linha.",
    homeColor: "#00D1FF",
    actors: [
      { id: "geromel", side: "home", number: "3", label: "Geromel", pos: [28, 42] },
      { id: "arthur", side: "home", number: "29", label: "Arthur", pos: [41, 41] },
      { id: "michel", side: "home", number: "5", label: "Michel", pos: [42, 28] },
      { id: "edilson", side: "home", number: "2", label: "Edílson", pos: [50, 60] },
      { id: "ramiro", side: "home", number: "17", label: "Ramiro", pos: [58, 49] },
      { id: "luan", side: "home", number: "7", label: "Luan", pos: [63, 35] },
      { id: "r_a", side: "away", number: "9", pos: [36, 41] },
      { id: "r_v1", side: "away", number: "6", pos: [49, 41] },
      { id: "r_v2", side: "away", number: "8", pos: [49, 29] },
      { id: "r_le", side: "away", number: "3", pos: [60, 58] },
    ],
    steps: [
      {
        durationMs: 2900,
        move: { geromel: [32, 43], r_a: [34, 42], arthur: [42, 42] },
        ball: { kind: "pass", fromActorId: "geromel", toActorId: "arthur", startFrac: 0.2, endFrac: 0.82, curveOffsetY: 1 },
        drawings: [
          { kind: "run", from: [28, 42], to: [32, 43], label: "Zagueiro atrai atacante" },
          { kind: "pass", from: [32, 43], to: [42, 42], label: "Passe para Arthur" },
        ],
        zone: [29, 36, 17, 14, "ATRAÇÃO NA SAÍDA"],
      },
      {
        durationMs: 3000,
        move: { arthur: [43, 44], r_v1: [47, 43], michel: [38, 30], r_v2: [48, 31] },
        ball: { kind: "carry", carrierId: "arthur" },
        drawings: [
          { kind: "run", from: [42, 28], to: [38, 30], label: "Michel sai da sombra" },
          { kind: "pressure", from: [49, 41], to: [47, 43], label: "Arthur protege de lado" },
        ],
        zone: [34, 25, 16, 23, "APOIO DE MICHEL"],
      },
      {
        durationMs: 3000,
        move: { michel: [41, 31], arthur: [49, 43], edilson: [56, 61] },
        ball: { kind: "pass", fromActorId: "arthur", toActorId: "michel", startFrac: 0.16, endFrac: 0.78, curveOffsetY: -1 },
        drawings: [
          { kind: "pass", from: [43, 44], to: [41, 31], label: "Apoio muda o ângulo" },
          { kind: "run", from: [43, 44], to: [49, 43], label: "Arthur gira após passar" },
        ],
        zone: [37, 26, 17, 22, "MUDANÇA DE ÂNGULO"],
      },
      {
        durationMs: 3100,
        move: { arthur: [52, 41], ramiro: [60, 47], luan: [65, 34], r_v1: [51, 46] },
        ball: { kind: "pass", fromActorId: "michel", toActorId: "arthur", startFrac: 0.16, endFrac: 0.84, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [41, 31], to: [52, 41], label: "Devolução de frente" },
          { kind: "run", from: [58, 49], to: [60, 47], label: "Ramiro aproxima para tabela" },
        ],
        zone: [47, 34, 18, 18, "ARTHUR DE FRENTE À PRÓXIMA LINHA"],
      },
    ],
  }),

  // #6 Palmeiras 1973 — Criar a pausa
  buildPlaybookScene({
    slug: "palmeiras-1973",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · aproximação de Dudu e saída de sombra de Ademir",
    contextSummary:
      "Com os pontas abrindo a defesa, o zagueiro avança, Dudu puxa o primeiro marcador e Ademir dá dois passos para receber com visão da última linha.",
    homeColor: "#10B981",
    actors: [
      { id: "lp", side: "home", number: "3", label: "L. Pereira", pos: [32, 36] },
      { id: "dudu", side: "home", number: "5", label: "Dudu", pos: [47, 45] },
      { id: "ademir", side: "home", number: "10", label: "Ademir", pos: [57, 32] },
      { id: "edu", side: "home", number: "7", label: "Edu", pos: [69, 59] },
      { id: "nei", side: "home", number: "11", label: "Nei", pos: [68, 9] },
      { id: "r_m1", side: "away", number: "8", pos: [53, 44] },
      { id: "r_v", side: "away", number: "6", pos: [56, 33] },
      { id: "r_le", side: "away", number: "3", pos: [73, 56] },
      { id: "r_ld", side: "away", number: "2", pos: [73, 12] },
    ],
    steps: [
      {
        move: { lp: [41, 36], edu: [72, 60], nei: [71, 8] },
        ball: { kind: "carry", carrierId: "lp" },
        drawings: [
          { kind: "run", from: [32, 36], to: [41, 36], label: "Zagueiro avança" },
          { kind: "run", from: [69, 59], to: [72, 60], label: "Pontas mantêm largura" },
        ],
        zone: [36, 30, 14, 14, "CONDUÇÃO DA ZAGA"],
      },
      {
        move: { dudu: [45, 47], r_m1: [49, 47] },
        ball: { kind: "carry", carrierId: "lp" },
        drawings: [
          { kind: "run", from: [47, 45], to: [45, 47], label: "Dudu puxa 1º meio-campista" },
          { kind: "pressure", from: [53, 44], to: [49, 47] },
        ],
        zone: [41, 41, 14, 13, "ATRAÇÃO POR DUDU"],
      },
      {
        move: { ademir: [56, 26], r_v: [56, 34] },
        ball: { kind: "carry", carrierId: "lp" },
        drawings: [
          { kind: "run", from: [57, 32], to: [56, 26], label: "Dois passos fora da sombra" },
        ],
        zone: [51, 21, 13, 13, "LINHA DE PASSE LIMPA"],
      },
      {
        move: { ademir: [59, 26], dudu: [51, 42] },
        ball: { kind: "pass", fromActorId: "lp", toActorId: "ademir", startFrac: 0.18, endFrac: 0.84, curveOffsetY: -1 },
        drawings: [
          { kind: "pass", from: [41, 36], to: [59, 26], label: "Ademir com tempo e espaço" },
        ],
        zone: [53, 20, 15, 14, "A PAUSA DO CAMISA 10"],
      },
    ],
  }),

  // #7 São Paulo 2007 — Dar altura ao ala
  buildPlaybookScene({
    slug: "sao-paulo-2007",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · saída em três liberando o ala esquerdo",
    contextSummary:
      "Miranda aciona o zagueiro esquerdo, o ala sobe atraindo o meia rival, o volante segura a diagonal atrás da bola e o corredor se abre.",
    homeColor: "#EF4444",
    actors: [
      { id: "gk", side: "home", number: "1", role: "gk", pos: [9, 34] },
      { id: "z_c", side: "home", number: "5", label: "Miranda", pos: [25, 34] },
      { id: "z_e", side: "home", number: "4", label: "Alex Silva", pos: [28, 19] },
      { id: "z_d", side: "home", number: "3", label: "A. Dias", pos: [28, 49] },
      { id: "ala_e", side: "home", number: "6", label: "J. César", pos: [41, 10] },
      { id: "vol", side: "home", number: "8", label: "Richarlyson", pos: [41, 30] },
      { id: "r_a", side: "away", number: "9", pos: [37, 25] },
      { id: "r_md", side: "away", number: "7", pos: [48, 12] },
      { id: "r_m", side: "away", number: "10", pos: [50, 29] },
    ],
    steps: [
      {
        move: { z_e: [30, 18], r_a: [36, 22] },
        ball: { kind: "pass", fromActorId: "z_c", toActorId: "z_e", startFrac: 0.16, endFrac: 0.8, curveOffsetY: -1 },
        drawings: [
          { kind: "pass", from: [25, 34], to: [30, 18], label: "Troca com zagueiro esquerdo" },
        ],
        zone: [23, 13, 14, 24, "SAÍDA PELA ESQUERDA"],
      },
      {
        move: { ala_e: [56, 9], r_md: [57, 12] },
        ball: { kind: "carry", carrierId: "z_e" },
        drawings: [
          { kind: "run", from: [41, 10], to: [56, 9], label: "Ala sobe e arrasta meia" },
          { kind: "pressure", from: [48, 12], to: [57, 12] },
        ],
        zone: [46, 5, 16, 11, "ALTURA DO ALA"],
      },
      {
        move: { vol: [37, 27], r_m: [48, 28] },
        ball: { kind: "carry", carrierId: "z_e" },
        drawings: [
          { kind: "run", from: [41, 30], to: [37, 27], label: "Volante protege a diagonal" },
        ],
        zone: [32, 22, 13, 13, "COBERTURA DO VOLANTE"],
      },
      {
        move: { z_e: [38, 17], r_a: [40, 20], ala_e: [62, 9] },
        ball: { kind: "pass", fromActorId: "z_e", toActorId: "ala_e", startFrac: 0.22, endFrac: 0.86, curveOffsetY: -2 },
        drawings: [
          { kind: "run", from: [30, 18], to: [38, 17], label: "Atrai pressão antes do passe" },
          { kind: "pass", from: [38, 17], to: [62, 9], curveOffsetY: -2, label: "Solta no corredor" },
        ],
        zone: [42, 6, 24, 15, "CORREDOR EXTERNO ATIVADO"],
      },
    ],
  }),

  // #8 Santos 2002 — Preparar o duelo
  buildPlaybookScene({
    slug: "santos-2002",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · roubada curta e espaço aberto para Robinho",
    contextSummary:
      "Renato fecha o centro, Elano encurta o portador, a interceptação sai em passe curto com Diego e Robinho se afasta para ter pista na arrancada.",
    homeColor: "#E2E8F0",
    actors: [
      { id: "renato", side: "home", number: "8", label: "Renato", pos: [41, 35] },
      { id: "elano", side: "home", number: "11", label: "Elano", pos: [48, 50] },
      { id: "diego", side: "home", number: "10", label: "Diego", pos: [54, 37] },
      { id: "robinho", side: "home", number: "7", label: "Robinho", pos: [60, 24] },
      { id: "r_port", side: "away", number: "3", pos: [51, 56] },
      { id: "r_v", side: "away", number: "5", pos: [49, 41] },
      { id: "r_m", side: "away", number: "8", pos: [56, 48] },
      { id: "r_z", side: "away", number: "4", pos: [69, 28] },
    ],
    steps: [
      {
        move: { renato: [45, 38], r_port: [50, 56] },
        ball: { kind: "carry", carrierId: "r_port" },
        drawings: [
          { kind: "pressure", from: [41, 35], to: [45, 38], label: "Volante fecha passe central" },
        ],
        zone: [41, 33, 13, 14, "CENTRO PROTEGIDO"],
      },
      {
        move: { elano: [50, 54], r_m: [55, 49] },
        ball: { kind: "carry", carrierId: "r_port" },
        drawings: [
          { kind: "pressure", from: [48, 50], to: [50, 54], label: "Meia encurta e tira devolução" },
        ],
        zone: [45, 47, 14, 14, "CERCO NO PORTADOR"],
      },
      {
        move: { elano: [51, 51], diego: [55, 40] },
        ball: { kind: "interception", fromActorId: "r_port", interceptorId: "elano", startFrac: 0.14, endFrac: 0.72, curveOffsetY: 0 },
        drawings: [
          { kind: "pass", from: [50, 56], to: [51, 51], label: "Interceptação limpa" },
          { kind: "run", from: [54, 37], to: [55, 40], label: "Apoio curto" },
        ],
        zone: [48, 38, 13, 18, "APOIO CURTO EM VEZ DE CHUTÃO"],
      },
      {
        move: { robinho: [68, 15], r_z: [72, 24] },
        ball: { kind: "pass", fromActorId: "elano", toActorId: "diego", startFrac: 0.16, endFrac: 0.82, curveOffsetY: -1 },
        drawings: [
          { kind: "pass", from: [51, 51], to: [55, 40], label: "Bola segura com Diego" },
          { kind: "run", from: [60, 24], to: [68, 15], label: "Robinho ganha pista p/ arrancar" },
        ],
        zone: [61, 10, 15, 16, "ESPAÇO PARA O DUELO"],
      },
    ],
  }),

  // #9 Palmeiras 2022 — Isolar o ponta
  buildPlaybookScene({
    slug: "palmeiras-2022",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · base de três e inversão para isolar Dudu",
    contextSummary:
      "O lateral oposto fecha por dentro, a linha de três circula até o rival estreitar, Veiga fixa a cobertura e Dudu recebe aberto no 1×1.",
    homeColor: "#10B981",
    actors: [
      { id: "piquerez", side: "home", number: "22", label: "Piquerez", pos: [35, 13] },
      { id: "murilo", side: "home", number: "26", label: "Murilo", pos: [31, 27] },
      { id: "gomez", side: "home", number: "15", label: "Gómez", pos: [32, 43] },
      { id: "danilo", side: "home", number: "28", label: "Danilo", pos: [45, 34] },
      { id: "veiga", side: "home", number: "23", label: "Veiga", pos: [60, 44] },
      { id: "dudu", side: "home", number: "7", label: "Dudu", pos: [67, 60] },
      { id: "r_a", side: "away", number: "9", pos: [41, 29] },
      { id: "r_v", side: "away", number: "6", pos: [59, 40] },
      { id: "r_le", side: "away", number: "3", pos: [70, 53] },
    ],
    steps: [
      {
        move: { piquerez: [42, 23], murilo: [33, 24] },
        ball: { kind: "carry", carrierId: "murilo" },
        drawings: [
          { kind: "run", from: [35, 13], to: [42, 23], label: "Lateral fecha por dentro" },
        ],
        zone: [34, 17, 15, 15, "APOIO INTERIOR"],
      },
      {
        move: { gomez: [36, 44], r_a: [40, 35], r_le: [69, 49] },
        ball: { kind: "pass", fromActorId: "murilo", toActorId: "gomez", startFrac: 0.16, endFrac: 0.82, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [33, 24], to: [36, 44], label: "Circulação na linha de três" },
        ],
        zone: [29, 22, 14, 27, "RIVAL ESTREITA O BLOCO"],
      },
      {
        move: { veiga: [63, 45], r_v: [62, 43] },
        ball: { kind: "carry", carrierId: "gomez" },
        drawings: [
          { kind: "run", from: [60, 44], to: [63, 45], label: "Meia fixa cobertura interna" },
        ],
        zone: [57, 38, 14, 13, "COBERTURA FIXADA"],
      },
      {
        move: { dudu: [71, 61], r_le: [72, 55] },
        ball: { kind: "pass", fromActorId: "gomez", toActorId: "dudu", startFrac: 0.16, endFrac: 0.86, curveOffsetY: 3 },
        drawings: [
          { kind: "pass", from: [36, 44], to: [71, 61], curveOffsetY: 3, label: "Passe aberto antes da dobra" },
        ],
        zone: [64, 53, 15, 12, "DUDU ISOLADO"],
      },
    ],
  }),

  // #10 Botafogo 2024 — Abrir a linha vertical
  buildPlaybookScene({
    slug: "botafogo-2024",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · proteção de Gregore e passe vertical em Savarino",
    contextSummary:
      "Gregore protege os zagueiros, Marlon Freitas escapa do primeiro combate, Savarino ocupa as costas do volante e o ponta mantém largura.",
    homeColor: "#E2E8F0",
    actors: [
      { id: "bastos", side: "home", number: "15", label: "Bastos", pos: [28, 34] },
      { id: "gregore", side: "home", number: "26", label: "Gregore", pos: [39, 36] },
      { id: "marlon", side: "home", number: "17", label: "M. Freitas", pos: [47, 25] },
      { id: "savarino", side: "home", number: "10", label: "Savarino", pos: [62, 32] },
      { id: "lh", side: "home", number: "7", label: "L. Henrique", pos: [67, 59] },
      { id: "r_a", side: "away", number: "9", pos: [42, 28] },
      { id: "r_v", side: "away", number: "6", pos: [57, 33] },
      { id: "r_le", side: "away", number: "3", pos: [70, 56] },
      { id: "r_z", side: "away", number: "4", pos: [77, 36] },
    ],
    steps: [
      {
        move: { gregore: [36, 36], bastos: [30, 34] },
        ball: { kind: "carry", carrierId: "bastos" },
        drawings: [
          { kind: "run", from: [39, 36], to: [36, 36], label: "Gregore protege o centro" },
        ],
        zone: [28, 29, 14, 14, "PROTEÇÃO CENTRAL"],
      },
      {
        move: { marlon: [46, 20], r_a: [44, 26] },
        ball: { kind: "pass", fromActorId: "bastos", toActorId: "marlon", startFrac: 0.18, endFrac: 0.82, curveOffsetY: -1 },
        drawings: [
          { kind: "run", from: [47, 25], to: [46, 20], label: "Sai do 1º combate" },
          { kind: "pass", from: [30, 34], to: [46, 20] },
        ],
        zone: [41, 15, 13, 13, "MARLON COM TEMPO"],
      },
      {
        move: { savarino: [64, 30], r_v: [57, 31] },
        ball: { kind: "pass", fromActorId: "marlon", toActorId: "savarino", startFrac: 0.18, endFrac: 0.84, curveOffsetY: 0 },
        drawings: [
          { kind: "run", from: [62, 32], to: [64, 30], label: "Atrás do volante rival" },
          { kind: "pass", from: [46, 20], to: [64, 30], label: "Linha vertical aberta" },
        ],
        zone: [58, 24, 14, 14, "ENTRELINHAS DE SAVARINO"],
      },
      {
        move: { lh: [73, 59], r_le: [73, 52], r_z: [75, 34] },
        ball: { kind: "carry", carrierId: "savarino" },
        drawings: [
          { kind: "run", from: [67, 59], to: [73, 59], label: "Extremo sustenta largura" },
        ],
        zone: [66, 52, 15, 13, "LARGURA ATÉ O DEFENSOR VIRAR"],
      },
    ],
  }),
];
