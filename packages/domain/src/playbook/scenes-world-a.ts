import type { PlaybookScene } from "@ginga/contracts";
import { buildPlaybookScene } from "./sceneBuilder";

/**
 * 10 primeiras cenas mundiais (1970–2004), incluindo o modelo de referência
 * Milan de Sacchi (11×11 completo — pressão zonal em bloco curto).
 */
export const WORLD_SCENES_A: PlaybookScene[] = [
  // 1. Brasil 1970 — Mário Zagallo
  buildPlaybookScene({
    slug: "brasil-1970",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · lado esquerdo ao corredor direito",
    contextSummary:
      "A seleção brasileira sobrecarregava o lado esquerdo para atrair a defesa rival e esvaziar a faixa direita, onde o lateral chegava embalado de surpresa.",
    glossaryTip: {
      term: "Lado fraco (corredor oposto)",
      explanation:
        "Faixa do campo distante da bola, onde há menos defensores e mais tempo para receber livre.",
    },
    actors: [
      { id: "clodoaldo", side: "home", number: "5", label: "Clodoaldo", pos: [44, 18] },
      { id: "rivelino", side: "home", number: "11", label: "Rivellino", pos: [57, 11] },
      { id: "tostao", side: "home", number: "9", label: "Tostão", pos: [64, 21] },
      { id: "jairzinho", side: "home", number: "7", label: "Jairzinho", pos: [70, 52] },
      { id: "pele", side: "home", number: "10", label: "Pelé", pos: [66, 33] },
      { id: "carlos", side: "home", number: "4", label: "C. Alberto", pos: [47, 58] },
      { id: "d1", side: "away", number: "2", pos: [64, 13] },
      { id: "d2", side: "away", number: "5", pos: [72, 23] },
      { id: "d3", side: "away", number: "6", pos: [76, 35] },
      { id: "d4", side: "away", number: "3", pos: [76, 51] },
      { id: "dm", side: "away", number: "4", pos: [59, 25] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [99, 34] },
    ],
    steps: [
      {
        move: {
          clodoaldo: [51, 16],
          rivelino: [62, 12],
          tostao: [66, 19],
          d1: [65, 14],
          dm: [60, 20],
          d2: [73, 21],
          d3: [77, 29],
        },
        ball: { kind: "pass", fromActorId: "clodoaldo", toActorId: "rivelino", startFrac: 0.18, endFrac: 0.82, curveOffsetY: -2 },
        drawings: [
          { kind: "pass", from: [44, 18], to: [62, 12], label: "Sobrecarga à esquerda" },
          { kind: "pressure", from: [76, 35], to: [77, 29], label: "Defesa bascula" },
        ],
        zone: [46, 6, 32, 22, "ATRAÇÃO À ESQUERDA"],
      },
      {
        move: {
          jairzinho: [75, 36],
          d4: [79, 38],
          pele: [70, 32],
          carlos: [59, 58],
        },
        ball: { kind: "pass", fromActorId: "rivelino", toActorId: "jairzinho", startFrac: 0.2, endFrac: 0.85, curveOffsetY: 3 },
        drawings: [
          { kind: "run", from: [70, 52], to: [75, 36], label: "Jairzinho entra" },
          { kind: "pressure", from: [76, 51], to: [79, 38], label: "Lateral acompanha" },
        ],
        zone: [64, 30, 20, 16, "LATERAL PRESO POR DENTRO"],
      },
      {
        move: {
          pele: [77, 36],
          d3: [81, 35],
          carlos: [74, 57],
          jairzinho: [81, 29],
        },
        ball: { kind: "pass", fromActorId: "jairzinho", toActorId: "pele", startFrac: 0.15, endFrac: 0.65, curveOffsetY: 0 },
        drawings: [
          { kind: "pass", from: [75, 36], to: [77, 36], label: "Apoio em Pelé" },
          { kind: "run", from: [59, 58], to: [74, 57], label: "Carlos Alberto acelera" },
        ],
        zone: [70, 29, 14, 14, "PAUSA DE PELÉ"],
      },
      {
        move: {
          carlos: [89, 52],
          d4: [84, 45],
          gk: [97, 39],
        },
        ball: { kind: "pass", fromActorId: "pele", toActorId: "carlos", startFrac: 0.18, endFrac: 0.86, curveOffsetY: 3 },
        drawings: [
          { kind: "pass", from: [77, 36], to: [89, 52], curveOffsetY: 3, label: "Passe no corredor livre" },
          { kind: "run", from: [74, 57], to: [89, 52], label: "Chegada para finalizar" },
        ],
        zone: [78, 44, 21, 18, "CORREDOR DIREITO LIVRE"],
      },
    ],
  }),

  // 2. Holanda 1974 — Rinus Michels
  buildPlaybookScene({
    slug: "holanda-1974",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · rotação ofensiva",
    contextSummary:
      "No Futebol Total, as posições não pertenciam a um único jogador: quando o atacante abandonava a referência central, outro companheiro ocupava o vazio imediatamente.",
    glossaryTip: {
      term: "Troca de funções",
      explanation:
        "Permuta sincronizada em que dois ou mais jogadores invertem zonas sem deixar setores vazios.",
    },
    actors: [
      { id: "vol", side: "home", number: "6", label: "Jansen", pos: [48, 36] },
      { id: "meia", side: "home", number: "13", label: "Neeskens", pos: [59, 44] },
      { id: "c9", side: "home", number: "14", label: "Cruyff", pos: [74, 33] },
      { id: "pe", side: "home", number: "15", label: "Rensenbrink", pos: [72, 11] },
      { id: "pd", side: "home", number: "16", label: "Rep", pos: [73, 56] },
      { id: "lat", side: "home", number: "12", label: "Krol", pos: [50, 15] },
      { id: "z1", side: "away", number: "4", pos: [79, 29] },
      { id: "z2", side: "away", number: "5", pos: [79, 42] },
      { id: "ld", side: "away", number: "2", pos: [76, 14] },
      { id: "le", side: "away", number: "3", pos: [76, 54] },
      { id: "av", side: "away", number: "6", pos: [63, 35] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [99, 34] },
    ],
    steps: [
      {
        move: { c9: [61, 31], vol: [52, 34], pe: [74, 10] },
        ball: { kind: "carry", carrierId: "vol" },
        drawings: [
          { kind: "run", from: [74, 33], to: [61, 31], label: "Atacante recua à bola" },
        ],
        zone: [55, 25, 16, 14, "RECUO DO ATACANTE"],
      },
      {
        move: { z1: [67, 30], c9: [59, 31], av: [63, 38] },
        ball: { kind: "pass", fromActorId: "vol", toActorId: "c9", startFrac: 0.2, endFrac: 0.8, curveOffsetY: -1 },
        drawings: [
          { kind: "pass", from: [52, 34], to: [59, 31], label: "Passe no apoio" },
          { kind: "pressure", from: [79, 29], to: [67, 30], label: "Zagueiro sai da linha" },
        ],
        zone: [65, 23, 18, 15, "ESPAÇO NAS COSTAS"],
      },
      {
        move: { meia: [80, 30], pd: [78, 57], z2: [82, 41], lat: [58, 28] },
        ball: { kind: "carry", carrierId: "c9" },
        drawings: [
          { kind: "run", from: [59, 44], to: [80, 30], curveOffsetY: -4, label: "Meia ataca o vazio" },
          { kind: "run", from: [50, 15], to: [58, 28], label: "Recompõe o meio" },
        ],
        zone: [72, 22, 18, 16, "RUPTURA DO MEIA"],
      },
      {
        move: { meia: [88, 29], lat: [62, 36], z1: [76, 31], gk: [96, 32] },
        ball: { kind: "pass", fromActorId: "c9", toActorId: "meia", startFrac: 0.16, endFrac: 0.85, curveOffsetY: -3 },
        drawings: [
          { kind: "pass", from: [59, 31], to: [88, 29], curveOffsetY: -3, label: "Passe na profundidade" },
          { kind: "run", from: [58, 28], to: [62, 36], label: "Equilíbrio no meio" },
        ],
        zone: [80, 21, 16, 18, "PROFUNDIDADE PREENCHIDA"],
      },
    ],
  }),

  // 3. Brasil 1982 — Telê Santana
  buildPlaybookScene({
    slug: "brasil-1982",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · zona central dos meias",
    contextSummary:
      "Com vários meias criativos aproximando-se da bola, o Brasil de 1982 abria corredores interiores por meio de tabelas curtas e entradas vindas de trás.",
    actors: [
      { id: "cerezo", side: "home", number: "8", label: "Cerezo", pos: [50, 38] },
      { id: "falcao", side: "home", number: "5", label: "Falcão", pos: [56, 46] },
      { id: "socrates", side: "home", number: "18", label: "Sócrates", pos: [64, 24] },
      { id: "zico", side: "home", number: "10", label: "Zico", pos: [70, 34] },
      { id: "eder", side: "home", number: "11", label: "Éder", pos: [73, 12] },
      { id: "m1", side: "away", number: "4", pos: [68, 27] },
      { id: "m2", side: "away", number: "6", pos: [74, 34] },
      { id: "m3", side: "away", number: "5", pos: [67, 45] },
      { id: "z1", side: "away", number: "2", pos: [84, 26] },
      { id: "z2", side: "away", number: "3", pos: [84, 41] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [99, 34] },
    ],
    steps: [
      {
        move: { socrates: [67, 30], cerezo: [55, 36], m1: [70, 29] },
        ball: { kind: "pass", fromActorId: "cerezo", toActorId: "socrates", startFrac: 0.18, endFrac: 0.8, curveOffsetY: -2 },
        drawings: [
          { kind: "run", from: [64, 24], to: [67, 30], label: "Sócrates aproxima" },
          { kind: "pass", from: [55, 36], to: [67, 30], label: "Início da tabela" },
        ],
        zone: [62, 24, 15, 16, "APROXIMAÇÃO PARA TABELA"],
      },
      {
        move: { zico: [75, 21], m2: [77, 23], socrates: [71, 31] },
        ball: { kind: "pass", fromActorId: "socrates", toActorId: "zico", startFrac: 0.22, endFrac: 0.85, curveOffsetY: -2 },
        drawings: [
          { kind: "run", from: [70, 34], to: [75, 21], label: "Zico arrasta marcador" },
          { kind: "pressure", from: [74, 34], to: [77, 23], label: "Marcação acompanha" },
        ],
        zone: [69, 29, 16, 14, "CENTRO LIBERADO"],
      },
      {
        move: { falcao: [74, 36], m3: [73, 44], socrates: [73, 27] },
        ball: { kind: "carry", carrierId: "zico" },
        drawings: [
          { kind: "run", from: [56, 46], to: [74, 36], curveOffsetY: 3, label: "Falcão ataca o vazio" },
        ],
        zone: [68, 30, 18, 14, "INFILTRAÇÃO DE TRÁS"],
      },
      {
        move: { falcao: [83, 35], z1: [85, 28], z2: [86, 39], gk: [96, 34] },
        ball: { kind: "pass", fromActorId: "zico", toActorId: "falcao", startFrac: 0.16, endFrac: 0.84, curveOffsetY: 2 },
        drawings: [
          { kind: "pass", from: [75, 21], to: [83, 35], curveOffsetY: 2, label: "Devolução de frente" },
          { kind: "run", from: [74, 36], to: [83, 35], label: "Chegada à entrada da área" },
        ],
        zone: [78, 28, 14, 15, "FINALIZAÇÃO DE FRENTE"],
      },
    ],
  }),

  // 4. Argentina 1986 — Carlos Bilardo
  buildPlaybookScene({
    slug: "argentina-1986",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · linha de três com líbero",
    contextSummary:
      "Com dois zagueiros encarregados dos duelos diretos, o líbero mantinha profundidade constante para cortar lançamentos e iniciar a saída limpa.",
    glossaryTip: {
      term: "Líbero",
      explanation:
        "Defensor posicionado atrás dos zagueiros de marcação, sem adversário fixo, focado em cobertura e leitura do passe longo.",
    },
    actors: [
      { id: "gk", side: "home", number: "18", role: "gk", pos: [7, 34] },
      { id: "brown", side: "home", number: "5", label: "Brown", pos: [21, 34] },
      { id: "cuci", side: "home", number: "9", label: "Cuciuffo", pos: [31, 22] },
      { id: "rug", side: "home", number: "19", label: "Ruggeri", pos: [31, 46] },
      { id: "ala", side: "home", number: "16", label: "Olarticoechea", pos: [46, 12] },
      { id: "meia", side: "home", number: "10", label: "Maradona", pos: [50, 36] },
      { id: "riv_port", side: "away", number: "7", pos: [56, 13] },
      { id: "riv_a1", side: "away", number: "11", pos: [36, 23] },
      { id: "riv_a2", side: "away", number: "9", pos: [36, 45] },
      { id: "riv_m", side: "away", number: "8", pos: [55, 34] },
    ],
    steps: [
      {
        move: { cuci: [35, 23], rug: [35, 45], riv_a1: [37, 23], riv_a2: [37, 45] },
        ball: { kind: "carry", carrierId: "riv_port" },
        drawings: [
          { kind: "pressure", from: [31, 22], to: [35, 23], label: "Marcação individual" },
          { kind: "pressure", from: [31, 46], to: [35, 45] },
        ],
        zone: [29, 18, 12, 32, "DUPLAS EM MARCAÇÃO"],
      },
      {
        move: { brown: [20, 31], riv_port: [52, 13] },
        ball: { kind: "carry", carrierId: "riv_port" },
        drawings: [
          { kind: "run", from: [21, 34], to: [20, 31], label: "Brown ajusta cobertura" },
        ],
        zone: [14, 21, 14, 24, "COBERTURA DO LÍBERO"],
      },
      {
        move: { ala: [50, 12], riv_port: [51, 18], riv_a1: [27, 26] },
        ball: { kind: "carry", carrierId: "riv_port" },
        drawings: [
          { kind: "pressure", from: [46, 12], to: [50, 12], label: "Ala força para dentro" },
          { kind: "run", from: [37, 23], to: [27, 26], label: "Ruptura rival" },
        ],
        zone: [44, 8, 14, 16, "INDUÇÃO PARA DENTRO"],
      },
      {
        move: { brown: [24, 26], meia: [48, 37] },
        ball: { kind: "interception", fromActorId: "riv_port", interceptorId: "brown", startFrac: 0.18, endFrac: 0.78, curveOffsetY: 2 },
        drawings: [
          { kind: "pass", from: [51, 18], to: [24, 26], label: "Líbero intercepta" },
          { kind: "run", from: [24, 26], to: [48, 37], label: "Saída para o meia livre" },
        ],
        zone: [18, 20, 15, 16, "INTERCEPTAÇÃO E SAÍDA"],
      },
    ],
  }),

  // 5. Dynamo Kyiv 1986 — Valeriy Lobanovskyi
  buildPlaybookScene({
    slug: "dynamo-1986",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · recuperação e contragolpe",
    contextSummary:
      "A pressão coletiva num setor servia de trampolim para ataques simultâneos por três corredores em alta velocidade.",
    actors: [
      { id: "vol", side: "home", number: "8", label: "Yaremchuk", pos: [36, 46] },
      { id: "apoio", side: "home", number: "9", label: "Zavarov", pos: [47, 36] },
      { id: "ext_e", side: "home", number: "11", label: "Blokhin", pos: [46, 16] },
      { id: "cen", side: "home", number: "19", label: "Belanov", pos: [52, 34] },
      { id: "ext_d", side: "home", number: "7", label: "Yakovenko", pos: [44, 56] },
      { id: "r1", side: "away", number: "6", pos: [41, 50] },
      { id: "r2", side: "away", number: "8", pos: [44, 38] },
      { id: "rz1", side: "away", number: "4", pos: [68, 26] },
      { id: "rz2", side: "away", number: "5", pos: [68, 43] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [99, 34] },
    ],
    steps: [
      {
        move: { vol: [39, 46], apoio: [45, 40], ext_d: [42, 54], r1: [42, 48] },
        ball: { kind: "carry", carrierId: "r1" },
        drawings: [
          { kind: "pressure", from: [36, 46], to: [39, 46], label: "Bloco encurta setor" },
          { kind: "pressure", from: [44, 56], to: [42, 54] },
        ],
        zone: [34, 36, 16, 22, "COMPACTAÇÃO NO SETOR"],
      },
      {
        move: { vol: [42, 44], apoio: [51, 36] },
        ball: { kind: "interception", fromActorId: "r1", interceptorId: "vol", startFrac: 0.15, endFrac: 0.72, curveOffsetY: -1 },
        drawings: [
          { kind: "pass", from: [42, 44], to: [51, 36], label: "Intercepta e aciona apoio" },
        ],
        zone: [39, 33, 18, 16, "RECUPERAÇÃO LIMPA"],
      },
      {
        move: { ext_e: [74, 13], cen: [77, 33], ext_d: [75, 55], apoio: [64, 34], rz1: [76, 28], rz2: [78, 41] },
        ball: { kind: "pass", fromActorId: "vol", toActorId: "apoio", startFrac: 0.12, endFrac: 0.55, curveOffsetY: 0 },
        drawings: [
          { kind: "run", from: [46, 16], to: [74, 13], label: "3 corredores simultâneos" },
          { kind: "run", from: [52, 34], to: [77, 33] },
          { kind: "run", from: [42, 54], to: [75, 55] },
        ],
        zone: [64, 10, 20, 48, "DISPARO EM 3 CORREDORES"],
      },
      {
        move: { apoio: [73, 35], rz1: [78, 31], ext_e: [88, 16], cen: [87, 36], gk: [96, 30] },
        ball: { kind: "pass", fromActorId: "apoio", toActorId: "ext_e", startFrac: 0.2, endFrac: 0.86, curveOffsetY: -3 },
        drawings: [
          { kind: "pass", from: [73, 35], to: [88, 16], curveOffsetY: -3, label: "Libera o externo" },
        ],
        zone: [78, 10, 18, 18, "EXTERNO EM VELOCIDADE"],
      },
    ],
  }),

  // 6. REFERÊNCIA CONTRASTANTE — Milan de Arrigo Sacchi (11×11 COMPLETO!)
  buildPlaybookScene({
    slug: "milan-sacchi",
    isReducedClip: false,
    scopeNote: "Equipe completa (11×11) · compactação vertical do bloco",
    contextSummary:
      "Sacchi fazia as três linhas do Milan avançarem em sincronia a cada passe rival para trás, reduzindo o campo útil a cerca de 25 metros entre zaga e ataque.",
    glossaryTip: {
      term: "Bloco curto (pressão zonal)",
      explanation:
        "Organização em que ataque, meio e defesa se movem juntos conforme a bola, mantendo distância mínima entre linhas.",
    },
    homeColor: "#EF4444",
    awayColor: "#E2E8F0",
    actors: [
      // Milan (11) — defendendo da esquerda para a direita em 4-4-2 compacto
      { id: "m_gk", side: "home", number: "1", role: "gk", pos: [14, 34] },
      { id: "m_ld", side: "home", number: "2", label: "Tassotti", pos: [32, 54] },
      { id: "m_z1", side: "home", number: "6", label: "Baresi", pos: [31, 40] },
      { id: "m_z2", side: "home", number: "5", label: "Costacurta", pos: [31, 28] },
      { id: "m_le", side: "home", number: "3", label: "Maldini", pos: [32, 14] },
      { id: "m_md", side: "home", number: "7", label: "Donadoni", pos: [47, 52] },
      { id: "m_mc1", side: "home", number: "4", label: "Ancelotti", pos: [46, 39] },
      { id: "m_mc2", side: "home", number: "8", label: "Rijkaard", pos: [46, 27] },
      { id: "m_me", side: "home", number: "11", label: "Colombo", pos: [47, 15] },
      { id: "m_a1", side: "home", number: "9", label: "Van Basten", pos: [61, 39] },
      { id: "m_a2", side: "home", number: "10", label: "Gullit", pos: [61, 26] },
      // Adversário (11) — atacando da direita para a esquerda
      { id: "r_gk", side: "away", number: "1", role: "gk", pos: [97, 34] },
      { id: "r_z1", side: "away", number: "4", pos: [82, 26] },
      { id: "r_z2", side: "away", number: "5", pos: [82, 42] },
      { id: "r_ld", side: "away", number: "2", pos: [74, 10] },
      { id: "r_le", side: "away", number: "3", pos: [74, 57] },
      { id: "r_v1", side: "away", number: "6", pos: [68, 29] },
      { id: "r_v2", side: "away", number: "8", pos: [68, 45] },
      { id: "r_me", side: "away", number: "11", pos: [55, 9] },
      { id: "r_md", side: "away", number: "7", pos: [54, 57] },
      { id: "r_a1", side: "away", number: "9", pos: [39, 30] },
      { id: "r_a2", side: "away", number: "10", pos: [39, 46] },
    ],
    steps: [
      {
        durationMs: 3000,
        move: { r_v1: [70, 29], r_z1: [84, 25], m_a1: [64, 39], m_a2: [65, 26] },
        ball: { kind: "pass", fromActorId: "r_v1", toActorId: "r_z1", startFrac: 0.18, endFrac: 0.82, curveOffsetY: 0 },
        drawings: [
          { kind: "pass", from: [68, 29], to: [84, 25], label: "Passe para trás (gatilho)" },
        ],
        zone: [77, 18, 13, 15, "RECEPTOR DE COSTAS"],
      },
      {
        durationMs: 3000,
        move: { m_a2: [79, 25], m_a1: [73, 39], r_z1: [86, 25], r_v1: [71, 30] },
        ball: { kind: "carry", carrierId: "r_z1" },
        drawings: [
          { kind: "pressure", from: [65, 26], to: [79, 25], label: "Atacantes fecham o centro" },
          { kind: "pressure", from: [64, 39], to: [73, 39] },
        ],
        zone: [68, 20, 16, 22, "PRESSÃO E CORTE CENTRAL"],
      },
      {
        durationMs: 3200,
        // Avanço coordenado de defesa (+23m) e meio (+20m), encurtando o bloco de Sacchi para ~25 m!
        move: {
          m_gk: [31, 34],
          m_le: [54, 15],
          m_z2: [54, 28],
          m_z1: [54, 39],
          m_ld: [54, 51],
          m_me: [66, 15],
          m_mc2: [66, 26],
          m_mc1: [66, 37],
          m_md: [65, 49],
          r_a1: [59, 32],
          r_a2: [59, 45],
        },
        ball: { kind: "carry", carrierId: "r_z1" },
        drawings: [
          { kind: "run", from: [31, 28], to: [54, 28], label: "Defesa sobe junta" },
          { kind: "run", from: [46, 27], to: [66, 26], label: "Bloco curto (~25 m)" },
        ],
        zone: [52, 16, 27, 38, "BLOCO CURTO (~25 M)"],
      },
      {
        durationMs: 3000,
        move: { m_mc2: [70, 24], m_me: [70, 14], r_me: [67, 15] },
        ball: { kind: "interception", fromActorId: "r_z1", interceptorId: "m_mc2", startFrac: 0.16, endFrac: 0.84, curveOffsetY: -2 },
        drawings: [
          { kind: "pass", from: [85, 25], to: [70, 24], label: "Passe forçado interceptado" },
          { kind: "pressure", from: [66, 26], to: [70, 24], label: "Meio ocupa a zona" },
        ],
        zone: [62, 13, 16, 20, "RECUPERAÇÃO NA ZONA DO MEIO"],
      },
    ],
  }),

  // 7. Barcelona 1988–1996 — Johan Cruyff
  buildPlaybookScene({
    slug: "barcelona-cruyff",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · saída em 3+losango",
    contextSummary:
      "A saída com três defensores abertos contra dois atacantes criava automaticamente um defensor livre e ângulos diagonais com o losango central.",
    glossaryTip: {
      term: "Saída 3+1",
      explanation:
        "Superioridade numérica na primeira linha (três defensores contra dois atacantes) para conduzir com tempo.",
    },
    actors: [
      { id: "gk", side: "home", number: "1", role: "gk", pos: [8, 34] },
      { id: "z_e", side: "home", number: "3", label: "Nadal", pos: [23, 18] },
      { id: "z_c", side: "home", number: "4", label: "Koeman", pos: [21, 34] },
      { id: "z_d", side: "home", number: "2", label: "Ferrer", pos: [23, 50] },
      { id: "piv", side: "home", number: "10", label: "Guardiola", pos: [36, 34] },
      { id: "int_d", side: "home", number: "8", label: "Bakero", pos: [49, 48] },
      { id: "int_e", side: "home", number: "6", label: "Amor", pos: [49, 20] },
      { id: "r_a1", side: "away", number: "9", pos: [33, 27] },
      { id: "r_a2", side: "away", number: "10", pos: [33, 42] },
      { id: "r_m1", side: "away", number: "6", pos: [45, 34] },
      { id: "r_m2", side: "away", number: "8", pos: [52, 46] },
    ],
    steps: [
      {
        move: { z_e: [24, 13], z_d: [24, 55], z_c: [20, 34] },
        ball: { kind: "carry", carrierId: "z_c" },
        drawings: [
          { kind: "run", from: [23, 18], to: [24, 13], label: "Três defensores abrem" },
          { kind: "run", from: [23, 50], to: [24, 55] },
        ],
        zone: [16, 10, 14, 48, "PRIMEIRA LINHA AMPLA"],
      },
      {
        move: { piv: [33, 34], r_a1: [33, 31], r_m1: [40, 34] },
        ball: { kind: "pass", fromActorId: "z_c", toActorId: "z_d", startFrac: 0.2, endFrac: 0.84, curveOffsetY: 3 },
        drawings: [
          { kind: "run", from: [36, 34], to: [33, 34], label: "Base atrai rival" },
          { kind: "pass", from: [20, 34], to: [24, 55], curveOffsetY: 3, label: "Defensor livre" },
        ],
        zone: [29, 27, 15, 14, "BASE DO LOSANGO ATRAI"],
      },
      {
        move: { int_d: [57, 52], r_a2: [36, 48], r_m2: [52, 43] },
        ball: { kind: "carry", carrierId: "z_d" },
        drawings: [
          { kind: "run", from: [49, 48], to: [57, 52], label: "Interior abre diagonal" },
        ],
        zone: [48, 43, 16, 15, "ÂNGULO DE PASSE PRESERVADO"],
      },
      {
        move: { z_d: [39, 53], int_d: [62, 50], r_a2: [41, 47] },
        ball: { kind: "pass", fromActorId: "z_d", toActorId: "int_d", startFrac: 0.35, endFrac: 0.9, curveOffsetY: 0 },
        drawings: [
          { kind: "run", from: [24, 55], to: [39, 53], label: "Condução livre" },
          { kind: "pass", from: [39, 53], to: [62, 50], label: "Passe além da pressão" },
        ],
        zone: [36, 44, 30, 14, "QUEBRA DA PRIMEIRA PRESSÃO"],
      },
    ],
  }),

  // 8. Ajax 1994–1995 — Louis van Gaal
  buildPlaybookScene({
    slug: "ajax-1995",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · pivô e meia de segunda linha",
    contextSummary:
      "Os pontas abertos esticavam os laterais adversários, criando corredor central para a parede do centroavante com o meia ofensivo.",
    actors: [
      { id: "vol", side: "home", number: "4", label: "Rijkaard", pos: [47, 35] },
      { id: "meia", side: "home", number: "10", label: "Litmanen", pos: [60, 40] },
      { id: "c9", side: "home", number: "9", label: "Kluivert", pos: [74, 33] },
      { id: "pe", side: "home", number: "11", label: "Overmars", pos: [72, 8] },
      { id: "pd", side: "home", number: "7", label: "Finidi", pos: [72, 60] },
      { id: "le", side: "away", number: "3", pos: [75, 11] },
      { id: "ld", side: "away", number: "2", pos: [75, 57] },
      { id: "z1", side: "away", number: "4", pos: [80, 29] },
      { id: "z2", side: "away", number: "5", pos: [80, 41] },
      { id: "av", side: "away", number: "6", pos: [64, 35] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [99, 34] },
    ],
    steps: [
      {
        move: { pe: [75, 7], pd: [75, 61], le: [76, 10], ld: [76, 58] },
        ball: { kind: "carry", carrierId: "vol" },
        drawings: [
          { kind: "run", from: [72, 8], to: [75, 7], label: "Pontas prendem laterais" },
          { kind: "run", from: [72, 60], to: [75, 61] },
        ],
        zone: [68, 4, 16, 60, "LATERAIS AFASTADOS"],
      },
      {
        move: { c9: [66, 33], z1: [73, 30], vol: [52, 35] },
        ball: { kind: "pass", fromActorId: "vol", toActorId: "c9", startFrac: 0.2, endFrac: 0.84, curveOffsetY: 0 },
        drawings: [
          { kind: "run", from: [74, 33], to: [66, 33], label: "Pivô recua" },
          { kind: "pass", from: [52, 35], to: [66, 33], label: "Passe vertical" },
        ],
        zone: [61, 26, 14, 14, "APOIO DO CENTROAVANTE"],
      },
      {
        move: { meia: [79, 35], av: [68, 38], z2: [82, 40] },
        ball: { kind: "pass", fromActorId: "c9", toActorId: "vol", startFrac: 0.15, endFrac: 0.78, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [66, 33], to: [52, 35], label: "Devolução curta" },
          { kind: "run", from: [60, 40], to: [79, 35], label: "Meia ultrapassa o 9" },
        ],
        zone: [70, 27, 16, 15, "CORRIDA ALÉM DO PIVÔ"],
      },
      {
        move: { meia: [89, 32], z1: [81, 31], gk: [96, 33] },
        ball: { kind: "pass", fromActorId: "vol", toActorId: "meia", startFrac: 0.15, endFrac: 0.88, curveOffsetY: -2 },
        drawings: [
          { kind: "pass", from: [52, 35], to: [89, 32], curveOffsetY: -2, label: "Passe na corrida do meia" },
        ],
        zone: [81, 24, 14, 18, "INFILTRAÇÃO CENTRAL"],
      },
    ],
  }),

  // 9. Manchester United 1998–1999 — Alex Ferguson
  buildPlaybookScene({
    slug: "united-1999",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · cruzamento antecipado à área",
    contextSummary:
      "Cruzar cedo da meia-direita pegava a defesa correndo de frente para o próprio gol, enquanto a dupla de ataque atacava postes opostos.",
    actors: [
      { id: "mc1", side: "home", number: "16", label: "Keane", pos: [52, 20] },
      { id: "mc2", side: "home", number: "18", label: "Scholes", pos: [58, 30] },
      { id: "beckham", side: "home", number: "7", label: "Beckham", pos: [65, 57] },
      { id: "a1", side: "home", number: "19", label: "Yorke", pos: [78, 30] },
      { id: "a2", side: "home", number: "9", label: "Cole", pos: [79, 41] },
      { id: "le", side: "away", number: "3", pos: [74, 49] },
      { id: "z1", side: "away", number: "4", pos: [82, 26] },
      { id: "z2", side: "away", number: "5", pos: [82, 37] },
      { id: "ld", side: "away", number: "2", pos: [76, 15] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [99, 34] },
    ],
    steps: [
      {
        move: { mc1: [56, 19], mc2: [61, 26], z1: [81, 22], z2: [81, 33], le: [74, 44] },
        ball: { kind: "pass", fromActorId: "mc1", toActorId: "mc2", startFrac: 0.18, endFrac: 0.8, curveOffsetY: 0 },
        drawings: [
          { kind: "pass", from: [52, 20], to: [61, 26], label: "Circulação desloca defesa" },
        ],
        zone: [50, 14, 24, 20, "DEFESA ATRAÍDA À ESQUERDA"],
      },
      {
        move: { beckham: [71, 58], le: [76, 51] },
        ball: { kind: "pass", fromActorId: "mc2", toActorId: "beckham", startFrac: 0.16, endFrac: 0.82, curveOffsetY: 4 },
        drawings: [
          { kind: "pass", from: [61, 26], to: [71, 58], curveOffsetY: 4, label: "Abertura antes do encaixe" },
        ],
        zone: [65, 50, 15, 14, "ESPAÇO PARA CRUZAMENTO CEDO"],
      },
      {
        move: { a1: [91, 26], a2: [91, 41], z1: [89, 28], z2: [90, 38], mc2: [76, 34] },
        ball: { kind: "carry", carrierId: "beckham" },
        drawings: [
          { kind: "run", from: [78, 30], to: [91, 26], label: "Segundo poste" },
          { kind: "run", from: [79, 41], to: [91, 41], label: "Primeiro poste" },
        ],
        zone: [86, 22, 11, 24, "DUPLA SEPARA OS POSTES"],
      },
      {
        move: { a1: [94, 27], gk: [96, 33] },
        ball: { kind: "pass", fromActorId: "beckham", toActorId: "a1", startFrac: 0.16, endFrac: 0.86, curveOffsetY: -6 },
        drawings: [
          { kind: "pass", from: [71, 58], to: [94, 27], curveOffsetY: -6, label: "Curva entre zaga e goleiro" },
        ],
        zone: [90, 22, 8, 22, "CORREDOR DA INCERTEZA"],
      },
    ],
  }),

  // 10. Arsenal 2003–2004 — Arsène Wenger
  buildPlaybookScene({
    slug: "arsenal-2004",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · triângulo esquerdo",
    contextSummary:
      "A deriva de Thierry Henry para a ponta esquerda abria o corredor interior para Pirès e criava a ultrapassagem de Ashley Cole por fora.",
    actors: [
      { id: "vieira", side: "home", number: "4", label: "Vieira", pos: [52, 26] },
      { id: "cole", side: "home", number: "3", label: "A. Cole", pos: [55, 10] },
      { id: "pires", side: "home", number: "7", label: "Pirès", pos: [66, 13] },
      { id: "henry", side: "home", number: "14", label: "Henry", pos: [76, 28] },
      { id: "bergkamp", side: "home", number: "10", label: "Bergkamp", pos: [78, 39] },
      { id: "ld", side: "away", number: "2", pos: [76, 14] },
      { id: "z1", side: "away", number: "4", pos: [82, 26] },
      { id: "z2", side: "away", number: "5", pos: [84, 39] },
      { id: "vm", side: "away", number: "6", pos: [69, 24] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [99, 34] },
    ],
    steps: [
      {
        move: { henry: [75, 14], z1: [80, 19], vieira: [57, 23] },
        ball: { kind: "carry", carrierId: "vieira" },
        drawings: [
          { kind: "run", from: [76, 28], to: [75, 14], label: "Henry deriva à esquerda" },
        ],
        zone: [68, 8, 16, 18, "DERIVA DO CENTROAVANTE"],
      },
      {
        move: { pires: [73, 24], vm: [71, 27], ld: [78, 15] },
        ball: { kind: "pass", fromActorId: "vieira", toActorId: "pires", startFrac: 0.2, endFrac: 0.82, curveOffsetY: 0 },
        drawings: [
          { kind: "run", from: [66, 13], to: [73, 24], label: "Pirès entra por dentro" },
          { kind: "pass", from: [57, 23], to: [73, 24], label: "Recebe de frente" },
        ],
        zone: [67, 18, 14, 13, "RECEÇÃO DE FRENTE"],
      },
      {
        move: { cole: [86, 8], ld: [82, 13], henry: [84, 21], bergkamp: [88, 35] },
        ball: { kind: "carry", carrierId: "pires" },
        drawings: [
          { kind: "run", from: [55, 10], to: [86, 8], curveOffsetY: -3, label: "Cole ultrapassa por fora" },
          { kind: "pressure", from: [78, 15], to: [82, 13], label: "Dilema do lateral" },
        ],
        zone: [74, 4, 20, 14, "ULTRAPASSAGEM POR FORA"],
      },
      {
        move: { cole: [94, 11], bergkamp: [91, 33], henry: [90, 25] },
        ball: { kind: "pass", fromActorId: "pires", toActorId: "cole", startFrac: 0.16, endFrac: 0.84, curveOffsetY: -2 },
        drawings: [
          { kind: "pass", from: [73, 24], to: [94, 11], label: "Passe na linha de fundo" },
          { kind: "run", from: [94, 11], to: [91, 33], label: "Cruzamento rasteiro" },
        ],
        zone: [86, 6, 14, 28, "FUNDO LIBERADO PARA A ÁREA"],
      },
    ],
  }),
];
