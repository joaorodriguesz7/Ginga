import type { PlaybookScene } from "@ginga/contracts";
import { buildPlaybookScene } from "./sceneBuilder";

/**
 * 10 cenas do Capítulo 3 (Resposta, passos 9–12) dos primeiros 10 modelos mundiais (1970–2004).
 */
export const WORLD_A_RESP_SCENES: PlaybookScene[] = [
  // 1. Brasil 1970 — Se a defesa proteger a direita
  buildPlaybookScene({
    slug: "brasil-1970",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · resposta por dentro quando a direita é fechada",
    contextSummary:
      "Quando o ponta rival acompanha Carlos Alberto, Jairzinho fixa o zagueiro por dentro e Pelé devolve de primeira para a infiltração de Tostão.",
    actors: [
      { id: "clodoaldo", side: "home", number: "5", label: "Clodoaldo", pos: [54, 38] },
      { id: "pele", side: "home", number: "10", label: "Pelé", pos: [70, 36] },
      { id: "tostao", side: "home", number: "9", label: "Tostão", pos: [65, 29] },
      { id: "jairzinho", side: "home", number: "7", label: "Jairzinho", pos: [77, 45] },
      { id: "carlos", side: "home", number: "4", label: "C. Alberto", pos: [69, 59] },
      { id: "r_pe", side: "away", number: "11", pos: [67, 57] },
      { id: "r_z2", side: "away", number: "6", pos: [81, 44] },
      { id: "r_z1", side: "away", number: "5", pos: [81, 30] },
      { id: "r_dm", side: "away", number: "4", pos: [72, 27] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [98, 34] },
    ],
    steps: [
      {
        move: { carlos: [78, 60], r_pe: [79, 58] },
        ball: { kind: "carry", carrierId: "tostao" },
        drawings: [
          { kind: "run", from: [69, 59], to: [78, 60], label: "Carlos Alberto sobe" },
          { kind: "pressure", from: [67, 57], to: [79, 58], label: "Ponta rival acompanha" },
        ],
        zone: [70, 52, 16, 13, "FAIXA DIREITA PROTEGIDA"],
      },
      {
        move: { jairzinho: [79, 44], r_z2: [81, 43], r_z1: [82, 28] },
        ball: { kind: "carry", carrierId: "tostao" },
        drawings: [
          { kind: "run", from: [77, 45], to: [79, 44], label: "Jairzinho segura zagueiro" },
        ],
        zone: [75, 38, 13, 13, "ZAGUEIRO FIXADO POR DENTRO"],
      },
      {
        move: { pele: [74, 36], tostao: [71, 31], r_dm: [74, 29] },
        ball: { kind: "pass", fromActorId: "tostao", toActorId: "pele", startFrac: 0.18, endFrac: 0.82, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [65, 29], to: [74, 36], label: "Tostão aciona Pelé" },
          { kind: "run", from: [65, 29], to: [71, 31], label: "Passa e dispara" },
        ],
        zone: [68, 29, 14, 14, "TABELA FRONTAL"],
      },
      {
        move: { tostao: [87, 34], r_z1: [85, 31], gk: [96, 34] },
        ball: { kind: "pass", fromActorId: "pele", toActorId: "tostao", startFrac: 0.14, endFrac: 0.84, curveOffsetY: -1 },
        drawings: [
          { kind: "pass", from: [74, 36], to: [87, 34], label: "Devolução de primeira" },
          { kind: "run", from: [71, 31], to: [87, 34], label: "Ataca o intervalo aberto" },
        ],
        zone: [79, 28, 15, 14, "INTERVALO CENTRAL ATACADO"],
      },
    ],
  }),

  // 2. Holanda 1974 — A pressão depois da perda (CRITÉRIO DE REVISÃO: subir vs recuar!)
  buildPlaybookScene({
    slug: "holanda-1974",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · pressão pós-perda e leitura de subir ou recuar",
    contextSummary:
      "Após a perda no meio, ponta e meia cercam o portador enquanto a zaga sobe; se o rival levanta a cabeça, a linha recua unida para proteger as costas.",
    actors: [
      { id: "z_h1", side: "home", number: "17", label: "Rijsbergen", pos: [38, 27] },
      { id: "z_h2", side: "home", number: "20", label: "Haan", pos: [38, 43] },
      { id: "vol", side: "home", number: "6", label: "Jansen", pos: [51, 36] },
      { id: "meia", side: "home", number: "13", label: "Neeskens", pos: [62, 41] },
      { id: "pd", side: "home", number: "16", label: "Rep", pos: [67, 57] },
      { id: "c9", side: "home", number: "14", label: "Cruyff", pos: [69, 32] },
      { id: "r_v", side: "away", number: "6", pos: [64, 46] },
      { id: "r_le", side: "away", number: "3", pos: [68, 60] },
      { id: "r_m", side: "away", number: "8", pos: [57, 47] },
      { id: "r_a", side: "away", number: "9", pos: [44, 24] },
    ],
    steps: [
      {
        durationMs: 2900,
        move: { r_v: [64, 52], c9: [67, 36] },
        ball: { kind: "interception", fromActorId: "c9", interceptorId: "r_v", startFrac: 0.14, endFrac: 0.72, curveOffsetY: 2 },
        drawings: [
          { kind: "pass", from: [69, 32], to: [64, 52], label: "Rival corta e gira fora" },
        ],
        zone: [59, 45, 14, 15, "PERDA NO MEIO"],
      },
      {
        durationMs: 3000,
        move: { pd: [67, 56], meia: [60, 48], r_v: [64, 53], r_le: [67, 61] },
        ball: { kind: "carry", carrierId: "r_v" },
        drawings: [
          { kind: "pressure", from: [67, 57], to: [66, 56], label: "Ponta fecha saída por fora" },
          { kind: "pressure", from: [62, 41], to: [60, 48], label: "Meia fecha passe curto" },
        ],
        zone: [58, 45, 16, 18, "CERCO NA LATERAL"],
      },
      {
        durationMs: 3100,
        // Zagueiros SOBEM enquanto o rival está de costas!
        move: { z_h1: [50, 27], z_h2: [50, 43], vol: [55, 37], r_a: [49, 25] },
        ball: { kind: "carry", carrierId: "r_v" },
        drawings: [
          { kind: "run", from: [38, 27], to: [50, 27], label: "Linha sobe com rival de costas" },
          { kind: "run", from: [38, 43], to: [50, 43] },
        ],
        zone: [45, 22, 14, 26, "LINHA SOBE (RIVAL DE COSTAS)"],
      },
      {
        durationMs: 3200,
        // Rival gira e levanta a cabeça: linha RECUA para proteger a bola longa!
        move: { r_v: [61, 51], z_h1: [33, 25], z_h2: [35, 41], vol: [46, 36], r_a: [38, 22] },
        ball: { kind: "carry", carrierId: "r_v" },
        drawings: [
          { kind: "run", from: [50, 27], to: [33, 25], label: "Rival ergue cabeça: linha recua" },
          { kind: "run", from: [50, 43], to: [35, 41], label: "Protege bola longa" },
        ],
        zone: [28, 19, 18, 28, "RECUA PARA PROTEGER COSTAS"],
      },
    ],
  }),

  // 3. Brasil 1982 — Proteger a perda
  buildPlaybookScene({
    slug: "brasil-1982",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · proteção à transição após perda na tabela",
    contextSummary:
      "Quando a tabela é cortada, o lateral fecha o retorno e os volantes dividem funções: um atrasa a condução enquanto o outro protege o centro.",
    actors: [
      { id: "junior", side: "home", number: "6", label: "Júnior", pos: [58, 15] },
      { id: "cerezo", side: "home", number: "8", label: "Cerezo", pos: [52, 30] },
      { id: "falcao", side: "home", number: "5", label: "Falcão", pos: [49, 43] },
      { id: "socrates", side: "home", number: "18", label: "Sócrates", pos: [70, 29] },
      { id: "z_b1", side: "home", number: "3", label: "Oscar", pos: [32, 34] },
      { id: "r_z1", side: "away", number: "2", pos: [74, 26] },
      { id: "r_ext", side: "away", number: "11", pos: [60, 12] },
      { id: "r_m", side: "away", number: "8", pos: [66, 22] },
      { id: "r_9", side: "away", number: "9", pos: [44, 34] },
    ],
    steps: [
      {
        move: { r_ext: [56, 13], r_z1: [72, 24] },
        ball: { kind: "pass", fromActorId: "r_z1", toActorId: "r_ext", startFrac: 0.16, endFrac: 0.82, curveOffsetY: -2 },
        drawings: [
          { kind: "pass", from: [74, 26], to: [56, 13], curveOffsetY: -2, label: "Contra-ataque no corredor" },
        ],
        zone: [52, 8, 16, 13, "PERDA E ESCAPE LATERAL"],
      },
      {
        move: { junior: [61, 18], r_m: [63, 22], r_ext: [51, 14] },
        ball: { kind: "carry", carrierId: "r_ext" },
        drawings: [
          { kind: "pressure", from: [58, 15], to: [61, 18], label: "Lateral fecha retorno" },
        ],
        zone: [55, 13, 14, 14, "RETORNO CORTADO"],
      },
      {
        move: { cerezo: [48, 20], falcao: [41, 35], r_ext: [45, 16] },
        ball: { kind: "carry", carrierId: "r_ext" },
        drawings: [
          { kind: "pressure", from: [52, 30], to: [48, 20], label: "Um volante atrasa condução" },
          { kind: "run", from: [49, 43], to: [41, 35], label: "Outro recupera o centro" },
        ],
        zone: [37, 26, 15, 18, "EQUILÍBRIO DOS VOLANTES"],
      },
      {
        move: { r_9: [39, 36], falcao: [37, 35], cerezo: [44, 18], r_ext: [42, 16] },
        ball: { kind: "carry", carrierId: "r_ext" },
        drawings: [
          { kind: "pressure", from: [41, 35], to: [37, 35], label: "Proteção impede passe diagonal" },
        ],
        zone: [33, 28, 15, 16, "DIAGONAL PROTEGIDA"],
      },
    ],
  }),

  // 4. Argentina 1986 — Sair após a recuperação
  buildPlaybookScene({
    slug: "argentina-1986",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · primeira saída de Brown até Maradona",
    contextSummary:
      "Após cortar o lançamento, Brown aciona o volante em diagonal enquanto o ala distante ganha campo e Maradona surge nas costas do primeiro volante rival.",
    actors: [
      { id: "brown", side: "home", number: "5", label: "Brown", pos: [23, 33] },
      { id: "vol", side: "home", number: "2", label: "Batista", pos: [37, 27] },
      { id: "ala", side: "home", number: "16", label: "Olarticoechea", pos: [41, 56] },
      { id: "meia", side: "home", number: "10", label: "Maradona", pos: [54, 41] },
      { id: "rug", side: "home", number: "19", label: "Ruggeri", pos: [28, 45] },
      { id: "r_a", side: "away", number: "9", pos: [34, 34] },
      { id: "r_v", side: "away", number: "6", pos: [49, 33] },
      { id: "r_ld", side: "away", number: "2", pos: [60, 54] },
      { id: "r_z", side: "away", number: "4", pos: [70, 38] },
    ],
    steps: [
      {
        move: { brown: [26, 32], vol: [38, 25], r_a: [33, 31] },
        ball: { kind: "pass", fromActorId: "brown", toActorId: "vol", startFrac: 0.2, endFrac: 0.84, curveOffsetY: -1 },
        drawings: [
          { kind: "pass", from: [26, 32], to: [38, 25], label: "Brown busca volante em diagonal" },
        ],
        zone: [24, 21, 18, 15, "SAÍDA DO LÍBERO"],
      },
      {
        move: { ala: [54, 58], r_ld: [61, 56] },
        ball: { kind: "carry", carrierId: "vol" },
        drawings: [
          { kind: "run", from: [41, 56], to: [54, 58], label: "Ala distante adianta" },
        ],
        zone: [46, 51, 16, 12, "CORREDOR ABERTO"],
      },
      {
        move: { meia: [57, 36], r_v: [48, 30] },
        ball: { kind: "carry", carrierId: "vol" },
        drawings: [
          { kind: "run", from: [54, 41], to: [57, 36], label: "Maradona atrás do volante" },
        ],
        zone: [51, 30, 14, 14, "COSTAS DO 1º VOLANTE"],
      },
      {
        move: { ala: [60, 56], meia: [62, 44], r_ld: [64, 55] },
        ball: { kind: "pass", fromActorId: "vol", toActorId: "ala", startFrac: 0.16, endFrac: 0.84, curveOffsetY: 3 },
        drawings: [
          { kind: "pass", from: [38, 25], to: [60, 56], curveOffsetY: 3, label: "Saída pelo ala quando centro fecha" },
          { kind: "run", from: [57, 36], to: [62, 44], label: "Maradona oferece retorno" },
        ],
        zone: [54, 41, 16, 20, "APOIO POR DENTRO"],
      },
    ],
  }),

  // 5. Dynamo Kyiv 1986 — Quando a transição trava
  buildPlaybookScene({
    slug: "dynamo-1986",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · apoio frontal e inversão ao lado oposto",
    contextSummary:
      "Se o rival acompanha a primeira corrida externa, o portador usa o apoio frontal e o terceiro corredor muda de direção para abrir o lado oposto.",
    actors: [
      { id: "vol", side: "home", number: "8", label: "Yaremchuk", pos: [52, 46] },
      { id: "apoio", side: "home", number: "9", label: "Zavarov", pos: [60, 38] },
      { id: "ext_d", side: "home", number: "7", label: "Yakovenko", pos: [66, 56] },
      { id: "cen", side: "home", number: "19", label: "Belanov", pos: [68, 32] },
      { id: "ext_e", side: "home", number: "11", label: "Blokhin", pos: [59, 17] },
      { id: "r_le", side: "away", number: "3", pos: [69, 55] },
      { id: "r_v", side: "away", number: "6", pos: [63, 44] },
      { id: "r_z1", side: "away", number: "4", pos: [76, 36] },
      { id: "r_ld", side: "away", number: "2", pos: [73, 24] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [98, 34] },
    ],
    steps: [
      {
        move: { ext_d: [74, 57], r_le: [76, 56], vol: [56, 46] },
        ball: { kind: "carry", carrierId: "vol" },
        drawings: [
          { kind: "run", from: [66, 56], to: [74, 57], label: "1ª corrida acompanhada" },
          { kind: "pressure", from: [69, 55], to: [76, 56] },
        ],
        zone: [67, 49, 15, 14, "PRIMEIRA CORRIDA TRAVADA"],
      },
      {
        move: { apoio: [63, 39], r_v: [64, 46] },
        ball: { kind: "pass", fromActorId: "vol", toActorId: "apoio", startFrac: 0.18, endFrac: 0.82, curveOffsetY: 0 },
        drawings: [
          { kind: "pass", from: [56, 46], to: [63, 39], label: "Usa o apoio de frente" },
        ],
        zone: [56, 34, 14, 15, "APOIO FRONTAL"],
      },
      {
        move: { ext_e: [74, 11], cen: [76, 30], r_ld: [75, 25] },
        ball: { kind: "carry", carrierId: "apoio" },
        drawings: [
          { kind: "run", from: [59, 17], to: [74, 11], curveOffsetY: -3, label: "3º corredor abre lado oposto" },
        ],
        zone: [66, 7, 16, 14, "MUDANÇA DE SENTIDO"],
      },
      {
        move: { ext_e: [84, 13], r_ld: [80, 21], gk: [96, 31] },
        ball: { kind: "pass", fromActorId: "apoio", toActorId: "ext_e", startFrac: 0.16, endFrac: 0.86, curveOffsetY: -4 },
        drawings: [
          { kind: "pass", from: [63, 39], to: [84, 13], curveOffsetY: -4, label: "Inversão antes do giro rival" },
        ],
        zone: [74, 8, 17, 16, "LADO OPOSTO LIVRE"],
      },
    ],
  }),

  // 6. Milan de Sacchi — Quando deixar de subir (11×11)
  buildPlaybookScene({
    slug: "milan-sacchi",
    isReducedClip: false,
    scopeNote: "Equipe completa (11×11) · recuo coordenado diante da bola descoberta",
    contextSummary:
      "Se o portador rival escapa para a frente com visão da profundidade, a linha de Sacchi recua em bloco e o volante protege a segunda bola até retomar o controle.",
    homeColor: "#EF4444",
    awayColor: "#E2E8F0",
    actors: [
      { id: "m_gk", side: "home", number: "1", role: "gk", pos: [28, 34] },
      { id: "m_le", side: "home", number: "3", label: "Maldini", pos: [52, 16] },
      { id: "m_z2", side: "home", number: "5", label: "Costacurta", pos: [52, 28] },
      { id: "m_z1", side: "home", number: "6", label: "Baresi", pos: [52, 40] },
      { id: "m_ld", side: "home", number: "2", label: "Tassotti", pos: [52, 52] },
      { id: "m_me", side: "home", number: "11", label: "Colombo", pos: [64, 16] },
      { id: "m_mc2", side: "home", number: "8", label: "Rijkaard", pos: [63, 28] },
      { id: "m_mc1", side: "home", number: "4", label: "Ancelotti", pos: [63, 40] },
      { id: "m_md", side: "home", number: "7", label: "Donadoni", pos: [64, 52] },
      { id: "m_a2", side: "home", number: "10", label: "Gullit", pos: [77, 27] },
      { id: "m_a1", side: "home", number: "9", label: "Van Basten", pos: [76, 40] },
      { id: "r_gk", side: "away", number: "1", role: "gk", pos: [97, 34] },
      { id: "r_z1", side: "away", number: "4", pos: [83, 27] },
      { id: "r_z2", side: "away", number: "5", pos: [83, 42] },
      { id: "r_ld", side: "away", number: "2", pos: [75, 11] },
      { id: "r_le", side: "away", number: "3", pos: [75, 57] },
      { id: "r_v1", side: "away", number: "6", pos: [71, 31] },
      { id: "r_v2", side: "away", number: "8", pos: [71, 44] },
      { id: "r_me", side: "away", number: "11", pos: [58, 12] },
      { id: "r_md", side: "away", number: "7", pos: [58, 56] },
      { id: "r_a1", side: "away", number: "9", pos: [55, 25] },
      { id: "r_a2", side: "away", number: "10", pos: [56, 43] },
    ],
    steps: [
      {
        move: { r_z1: [76, 26], m_a2: [79, 30] },
        ball: { kind: "carry", carrierId: "r_z1" },
        drawings: [
          { kind: "run", from: [83, 27], to: [76, 26], label: "Domínio para a frente" },
        ],
        zone: [71, 20, 15, 14, "BOLA DESCOBERTA"],
      },
      {
        move: { r_a1: [47, 23], m_z2: [49, 27], r_z1: [73, 26] },
        ball: { kind: "carry", carrierId: "r_z1" },
        drawings: [
          { kind: "run", from: [55, 25], to: [47, 23], label: "Corrida de ruptura rival" },
          { kind: "pressure", from: [52, 28], to: [49, 27], label: "Zagueiro identifica o risco" },
        ],
        zone: [42, 18, 16, 15, "AMEAÇA NAS COSTAS"],
      },
      {
        move: {
          m_gk: [18, 34],
          m_le: [37, 15],
          m_z2: [37, 26],
          m_z1: [37, 39],
          m_ld: [37, 51],
          m_mc2: [52, 29],
          m_mc1: [53, 40],
          r_a1: [41, 22],
        },
        ball: { kind: "carry", carrierId: "r_z1" },
        drawings: [
          { kind: "run", from: [52, 28], to: [37, 26], label: "Linha recua junta" },
          { kind: "run", from: [63, 28], to: [52, 29], label: "Volante protege 2ª bola" },
        ],
        zone: [33, 14, 16, 40, "RECUO COORDENADO"],
      },
      {
        move: {
          r_z1: [77, 28],
          m_a2: [73, 28],
          m_le: [46, 16],
          m_z2: [46, 28],
          m_z1: [46, 40],
          m_ld: [46, 51],
        },
        ball: { kind: "pass", fromActorId: "r_z1", toActorId: "r_z2", startFrac: 0.18, endFrac: 0.82, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [73, 26], to: [83, 42], label: "Rival perde visão longa" },
          { kind: "run", from: [37, 28], to: [46, 28], label: "Bloco volta a subir" },
        ],
        zone: [42, 15, 16, 38, "RETOMADA DO AVANÇO"],
      },
    ],
  }),

  // 7. Barcelona de Cruyff — Se o rival fechar o pivô
  buildPlaybookScene({
    slug: "barcelona-cruyff",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · terceiro homem quando o pivô é bloqueado",
    contextSummary:
      "Com Guardiola na sombra do atacante, o zagueiro externo conduz até atrair o meia rival e usa o ponta para encontrar o interior de frente.",
    actors: [
      { id: "z_e", side: "home", number: "3", label: "Nadal", pos: [28, 16] },
      { id: "z_c", side: "home", number: "4", label: "Koeman", pos: [24, 34] },
      { id: "piv", side: "home", number: "10", label: "Guardiola", pos: [38, 33] },
      { id: "pe", side: "home", number: "8", label: "Stoichkov", pos: [56, 9] },
      { id: "int_e", side: "home", number: "6", label: "Amor", pos: [50, 24] },
      { id: "int_d", side: "home", number: "9", label: "Laudrup", pos: [60, 44] },
      { id: "r_a1", side: "away", number: "9", pos: [33, 27] },
      { id: "r_m1", side: "away", number: "6", pos: [45, 17] },
      { id: "r_ld", side: "away", number: "2", pos: [61, 13] },
      { id: "r_m2", side: "away", number: "8", pos: [53, 34] },
    ],
    steps: [
      {
        move: { r_a1: [33, 30], z_e: [31, 15] },
        ball: { kind: "carry", carrierId: "z_e" },
        drawings: [
          { kind: "pressure", from: [33, 27], to: [33, 30], label: "Atacante bloqueia o pivô" },
        ],
        zone: [29, 24, 14, 14, "PIVÔ NA SOMBRA"],
      },
      {
        move: { z_e: [41, 14], r_m1: [44, 15] },
        ball: { kind: "carry", carrierId: "z_e" },
        drawings: [
          { kind: "run", from: [31, 15], to: [41, 14], label: "Externo conduz e atrai meia" },
          { kind: "pressure", from: [45, 17], to: [44, 15] },
        ],
        zone: [36, 9, 14, 13, "ATRAÇÃO DO MEIA RIVAL"],
      },
      {
        move: { pe: [55, 10], int_e: [51, 21], r_ld: [58, 12] },
        ball: { kind: "pass", fromActorId: "z_e", toActorId: "pe", startFrac: 0.14, endFrac: 0.78, curveOffsetY: -1 },
        drawings: [
          { kind: "pass", from: [41, 14], to: [55, 10], label: "Passe no ponta" },
          { kind: "run", from: [50, 24], to: [51, 21], label: "Interior chega de frente" },
        ],
        zone: [48, 8, 15, 18, "TERCEIRO HOMEM PREPARADO"],
      },
      {
        move: { int_e: [55, 22], int_d: [65, 43], r_m2: [57, 31] },
        ball: { kind: "pass", fromActorId: "pe", toActorId: "int_e", startFrac: 0.14, endFrac: 0.82, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [55, 10], to: [55, 22], label: "Devolução de primeira" },
          { kind: "run", from: [60, 44], to: [65, 43], label: "Vértice oposto livre" },
        ],
        zone: [52, 20, 18, 28, "ACESSO AO VÉRTICE OPOSTO"],
      },
    ],
  }),

  // 8. Ajax 1995 — Se o zagueiro não acompanhar
  buildPlaybookScene({
    slug: "ajax-1995",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · giro livre do nove e sobra para Litmanen",
    contextSummary:
      "Quando a zaga protege a área e não persegue Kluivert, Litmanen oferece apoio, o nove aciona o ponta e o camisa 10 ataca a entrada da área.",
    actors: [
      { id: "vol", side: "home", number: "4", label: "Rijkaard", pos: [56, 35] },
      { id: "c9", side: "home", number: "9", label: "Kluivert", pos: [74, 34] },
      { id: "meia", side: "home", number: "10", label: "Litmanen", pos: [65, 27] },
      { id: "pe", side: "home", number: "11", label: "Overmars", pos: [75, 11] },
      { id: "pd", side: "home", number: "7", label: "Finidi", pos: [76, 58] },
      { id: "z1", side: "away", number: "4", pos: [84, 29] },
      { id: "z2", side: "away", number: "5", pos: [84, 41] },
      { id: "ld", side: "away", number: "2", pos: [82, 13] },
      { id: "av", side: "away", number: "6", pos: [71, 41] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [98, 34] },
    ],
    steps: [
      {
        move: { c9: [68, 34], z1: [85, 29], z2: [85, 40] },
        ball: { kind: "pass", fromActorId: "vol", toActorId: "c9", startFrac: 0.2, endFrac: 0.82, curveOffsetY: 0 },
        drawings: [
          { kind: "run", from: [74, 34], to: [68, 34], label: "Nove recua sem perseguidor" },
          { kind: "pass", from: [56, 35], to: [68, 34] },
        ],
        zone: [64, 28, 14, 14, "ZAGA PROTEGE A ÁREA"],
      },
      {
        move: { meia: [64, 26], c9: [70, 33] },
        ball: { kind: "carry", carrierId: "c9" },
        drawings: [
          { kind: "run", from: [65, 27], to: [64, 26], label: "Litmanen segura e apoia" },
        ],
        zone: [60, 22, 14, 15, "APOIO SEM PRECIPITAR"],
      },
      {
        move: { pe: [80, 12], ld: [83, 13], c9: [72, 33] },
        ball: { kind: "pass", fromActorId: "c9", toActorId: "pe", startFrac: 0.16, endFrac: 0.84, curveOffsetY: -3 },
        drawings: [
          { kind: "pass", from: [70, 33], to: [80, 12], curveOffsetY: -3, label: "Nove gira e aciona ponta" },
        ],
        zone: [74, 8, 15, 13, "PONTA NO DUELO"],
      },
      {
        move: { pe: [89, 15], meia: [80, 28], c9: [86, 37], ld: [88, 17], gk: [96, 31] },
        ball: { kind: "pass", fromActorId: "pe", toActorId: "meia", startFrac: 0.22, endFrac: 0.86, curveOffsetY: 1 },
        drawings: [
          { kind: "run", from: [80, 12], to: [89, 15], label: "Extremo vence duelo" },
          { kind: "run", from: [64, 26], to: [80, 28], label: "Litmanen ataca a sobra" },
          { kind: "pass", from: [89, 15], to: [80, 28], label: "Bola na entrada da área" },
        ],
        zone: [75, 22, 14, 15, "ENTRADA DA ÁREA"],
      },
    ],
  }),

  // 9. Manchester United 1999 — Atacar a segunda bola
  buildPlaybookScene({
    slug: "united-1999",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · recuperação da sobra e reataque imediato",
    contextSummary:
      "Quando o cruzamento é rebatido, Keane ou Scholes domina a segunda bola, sustenta a largura oposta e relança a corrida entre os zagueiros.",
    actors: [
      { id: "beckham", side: "home", number: "7", label: "Beckham", pos: [81, 56] },
      { id: "mc2", side: "home", number: "18", label: "Scholes", pos: [69, 36] },
      { id: "giggs", side: "home", number: "11", label: "Giggs", pos: [74, 11] },
      { id: "a1", side: "home", number: "19", label: "Yorke", pos: [89, 29] },
      { id: "a2", side: "home", number: "9", label: "Cole", pos: [88, 41] },
      { id: "z1", side: "away", number: "4", pos: [89, 36] },
      { id: "z2", side: "away", number: "5", pos: [89, 25] },
      { id: "r_a", side: "away", number: "8", pos: [75, 42] },
      { id: "ld", side: "away", number: "2", pos: [83, 14] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [98, 34] },
    ],
    steps: [
      {
        move: { z1: [87, 36], mc2: [73, 37] },
        ball: { kind: "interception", fromActorId: "beckham", interceptorId: "z1", startFrac: 0.12, endFrac: 0.72, curveOffsetY: -2 },
        drawings: [
          { kind: "pass", from: [81, 56], to: [87, 36], label: "Zagueiro corta cruzamento" },
        ],
        zone: [82, 29, 12, 16, "CORTE PARA A ENTRADA"],
      },
      {
        move: { mc2: [75, 35], r_a: [76, 41] },
        ball: { kind: "interception", fromActorId: "z1", interceptorId: "mc2", startFrac: 0.14, endFrac: 0.78, curveOffsetY: 0 },
        drawings: [
          { kind: "pass", from: [87, 36], to: [75, 35], label: "Rebote na meia-lua" },
          { kind: "pressure", from: [73, 37], to: [75, 35], label: "Meia recolhe a sobra" },
        ],
        zone: [70, 29, 13, 14, "DOMÍNIO DA 2ª BOLA"],
      },
      {
        move: { giggs: [79, 9], ld: [83, 12], a1: [85, 29] },
        ball: { kind: "pass", fromActorId: "mc2", toActorId: "giggs", startFrac: 0.18, endFrac: 0.84, curveOffsetY: -2 },
        drawings: [
          { kind: "pass", from: [75, 35], to: [79, 9], curveOffsetY: -2, label: "Inversão ao ponta oposto" },
          { kind: "run", from: [89, 29], to: [85, 29], label: "Sai do impedimento" },
        ],
        zone: [73, 6, 14, 13, "LARGURA OPOSTA ATIVA"],
      },
      {
        move: { a1: [92, 31], z2: [90, 26], z1: [91, 36], gk: [97, 32] },
        ball: { kind: "pass", fromActorId: "giggs", toActorId: "a1", startFrac: 0.16, endFrac: 0.84, curveOffsetY: 2 },
        drawings: [
          { kind: "run", from: [85, 29], to: [92, 31], label: "Reinicia corrida entre zagueiros" },
          { kind: "pass", from: [79, 9], to: [92, 31], curveOffsetY: 2, label: "Segundo ataque na área" },
        ],
        zone: [84, 24, 14, 15, "REATAQUE ENTRE ZAGUEIROS"],
      },
    ],
  }),

  // 10. Arsenal 2004 — Se o lateral ficar aberto
  buildPlaybookScene({
    slug: "arsenal-2004",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · corte interior de Henry com Cole mantendo largura",
    contextSummary:
      "Quando o lateral protege o avanço externo de Ashley Cole, Henry combina com Pirès e Bergkamp para atacar a diagonal interna.",
    actors: [
      { id: "cole", side: "home", number: "3", label: "A. Cole", pos: [65, 9] },
      { id: "henry", side: "home", number: "14", label: "Henry", pos: [69, 17] },
      { id: "pires", side: "home", number: "7", label: "Pirès", pos: [64, 27] },
      { id: "bergkamp", side: "home", number: "10", label: "Bergkamp", pos: [75, 36] },
      { id: "vieira", side: "home", number: "4", label: "Vieira", pos: [54, 34] },
      { id: "ld", side: "away", number: "2", pos: [74, 10] },
      { id: "z1", side: "away", number: "4", pos: [83, 27] },
      { id: "z2", side: "away", number: "5", pos: [84, 40] },
      { id: "vm", side: "away", number: "6", pos: [72, 29] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [99, 34] },
    ],
    steps: [
      {
        move: { cole: [74, 8], ld: [78, 9] },
        ball: { kind: "carry", carrierId: "henry" },
        drawings: [
          { kind: "run", from: [65, 9], to: [74, 8], label: "Cole segura a largura" },
          { kind: "pressure", from: [74, 10], to: [78, 9], label: "Lateral protege a linha" },
        ],
        zone: [68, 5, 16, 10, "LATERAL PRESO FORA"],
      },
      {
        move: { henry: [77, 23], pires: [67, 26], vm: [72, 27] },
        ball: { kind: "pass", fromActorId: "henry", toActorId: "pires", startFrac: 0.16, endFrac: 0.78, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [69, 17], to: [67, 26], label: "Toca em Pirès" },
          { kind: "run", from: [69, 17], to: [77, 23], label: "Henry corta em diagonal" },
        ],
        zone: [65, 16, 16, 14, "DIAGONAL POR DENTRO"],
      },
      {
        move: { bergkamp: [77, 34], z2: [83, 37] },
        ball: { kind: "pass", fromActorId: "pires", toActorId: "bergkamp", startFrac: 0.18, endFrac: 0.82, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [67, 26], to: [77, 34], label: "Devolução por dentro" },
        ],
        zone: [72, 28, 13, 13, "CONEXÃO À FRENTE DA ZAGA"],
      },
      {
        move: { henry: [89, 25], z1: [86, 29], cole: [80, 9], gk: [96, 31] },
        ball: { kind: "pass", fromActorId: "bergkamp", toActorId: "henry", startFrac: 0.14, endFrac: 0.84, curveOffsetY: -2 },
        drawings: [
          { kind: "pass", from: [77, 34], to: [89, 25], curveOffsetY: -2, label: "Passe no caminho de Henry" },
          { kind: "run", from: [77, 23], to: [89, 25] },
        ],
        zone: [81, 19, 15, 15, "ENTRADA LIMPA NA ÁREA"],
      },
    ],
  }),
];
