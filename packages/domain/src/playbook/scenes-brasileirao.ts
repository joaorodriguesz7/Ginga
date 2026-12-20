import type { PlaybookScene } from "@ginga/contracts";
import { buildPlaybookScene } from "./sceneBuilder";

/**
 * 10 cenas do Campeonato Brasileiro (ranking editorial 1..10),
 * incluindo o modelo de referência Corinthians de Tite (2015) — triângulos móveis pela direita.
 */
export const BRASILEIRAO_SCENES: PlaybookScene[] = [
  // #1 Flamengo 2019 — Jorge Jesus (11×11 COMPLETO!)
  buildPlaybookScene({
    slug: "flamengo-2019",
    isReducedClip: false,
    scopeNote: "Equipe completa (11×11) · pressão alta e bloco avançado",
    contextSummary:
      "Com dois atacantes fechando zagueiro e volante e a defesa avançando junto aos volantes, o Flamengo sufocava a saída rival e atacava em direções opostas logo após o desarme.",
    homeColor: "#EF4444",
    awayColor: "#E2E8F0",
    actors: [
      { id: "f_gk", side: "home", number: "1", role: "gk", pos: [20, 34] },
      { id: "f_le", side: "home", number: "16", label: "F. Luís", pos: [47, 13] },
      { id: "f_z1", side: "home", number: "3", label: "R. Caio", pos: [45, 28] },
      { id: "f_z2", side: "home", number: "24", label: "P. Marí", pos: [45, 41] },
      { id: "f_ld", side: "home", number: "13", label: "Rafinha", pos: [47, 55] },
      { id: "f_v1", side: "home", number: "5", label: "Arão", pos: [59, 39] },
      { id: "f_v2", side: "home", number: "8", label: "Gerson", pos: [60, 26] },
      { id: "f_me", side: "home", number: "14", label: "Arrascaeta", pos: [70, 16] },
      { id: "f_md", side: "home", number: "7", label: "É. Ribeiro", pos: [70, 52] },
      { id: "f_gabi", side: "home", number: "9", label: "Gabigol", pos: [79, 40] },
      { id: "f_bh", side: "home", number: "27", label: "B. Henrique", pos: [79, 25] },
      // Adversário (11)
      { id: "r_gk", side: "away", number: "1", role: "gk", pos: [98, 34] },
      { id: "r_z1", side: "away", number: "4", pos: [88, 25] },
      { id: "r_z2", side: "away", number: "5", pos: [88, 43] },
      { id: "r_ld", side: "away", number: "2", pos: [77, 10] },
      { id: "r_le", side: "away", number: "3", pos: [77, 58] },
      { id: "r_v", side: "away", number: "6", pos: [78, 35] },
      { id: "r_m1", side: "away", number: "8", pos: [65, 24] },
      { id: "r_m2", side: "away", number: "10", pos: [65, 44] },
      { id: "r_pe", side: "away", number: "11", pos: [52, 14] },
      { id: "r_pd", side: "away", number: "7", pos: [52, 54] },
      { id: "r_9", side: "away", number: "9", pos: [49, 34] },
    ],
    steps: [
      {
        move: { f_bh: [85, 26], f_gabi: [79, 36] },
        ball: { kind: "carry", carrierId: "r_z1" },
        drawings: [
          { kind: "pressure", from: [79, 25], to: [85, 26], label: "Atacante pressiona zagueiro" },
          { kind: "pressure", from: [79, 40], to: [79, 36], label: "Outro fecha volante" },
        ],
        zone: [76, 20, 15, 20, "DUPLA BLOQUEIA SAÍDA CENTRAL"],
      },
      {
        move: { f_me: [76, 12], r_ld: [78, 9] },
        ball: { kind: "pass", fromActorId: "r_z1", toActorId: "r_ld", startFrac: 0.16, endFrac: 0.8, curveOffsetY: -2 },
        drawings: [
          { kind: "pass", from: [88, 25], to: [78, 9], label: "Passe lateral induzido" },
          { kind: "pressure", from: [70, 16], to: [76, 12], label: "Meia externo salta" },
        ],
        zone: [71, 5, 14, 15, "GATILHO NO PASSE LATERAL"],
      },
      {
        move: {
          f_gk: [31, 34],
          f_le: [58, 12],
          f_z1: [56, 27],
          f_z2: [56, 40],
          f_ld: [57, 52],
          f_v2: [68, 23],
          f_v1: [67, 36],
        },
        ball: { kind: "carry", carrierId: "r_ld" },
        drawings: [
          { kind: "run", from: [45, 28], to: [56, 27], label: "Defesa sobe e encurta" },
          { kind: "run", from: [60, 26], to: [68, 23], label: "Volantes colam no ataque" },
        ],
        zone: [54, 10, 20, 44, "SEM BURACO ATRÁS DO ATAQUE"],
      },
      {
        move: { f_v2: [75, 19], f_bh: [91, 20], f_gabi: [91, 41], r_gk: [96, 32] },
        ball: { kind: "interception", fromActorId: "r_ld", interceptorId: "f_v2", startFrac: 0.16, endFrac: 0.78, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [78, 9], to: [75, 19], label: "Recuperação alta" },
          { kind: "run", from: [85, 26], to: [91, 20], label: "Dupla ataca lados opostos" },
          { kind: "run", from: [79, 36], to: [91, 41] },
        ],
        zone: [74, 14, 21, 30, "ROUBADA PERTO DA ÁREA"],
      },
    ],
  }),

  // #2 REFERÊNCIA CONTRASTANTE — Corinthians 2015 — Tite (Triângulos móveis pela direita!)
  buildPlaybookScene({
    slug: "corinthians-2015",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · triângulo móvel no corredor direito",
    contextSummary:
      "Fagner, Elias e Jadson trocavam de altura e largura mantendo sempre três ângulos diagonais abertos na direita até liberar a infiltração do volante-meia.",
    glossaryTip: {
      term: "Triangulação móvel",
      explanation:
        "Três jogadores em alturas e linhas distintas que permutam posições preservando duas opções de passe simultâneas.",
    },
    homeColor: "#2F6BFF",
    awayColor: "#E2E8F0",
    actors: [
      { id: "ralf", side: "home", number: "5", label: "Ralf", pos: [46, 41] },
      { id: "fagner", side: "home", number: "23", label: "Fagner", pos: [56, 59] },
      { id: "elias", side: "home", number: "7", label: "Elias", pos: [59, 42] },
      { id: "jadson", side: "home", number: "10", label: "Jadson", pos: [74, 52] },
      { id: "renato", side: "home", number: "8", label: "R. Augusto", pos: [62, 26] },
      { id: "love", side: "home", number: "99", label: "V. Love", pos: [78, 30] },
      { id: "r_me", side: "away", number: "11", pos: [64, 63] },
      { id: "r_le", side: "away", number: "3", pos: [80, 56] },
      { id: "r_v", side: "away", number: "6", pos: [68, 39] },
      { id: "r_z", side: "away", number: "4", pos: [84, 37] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [99, 34] },
    ],
    steps: [
      {
        durationMs: 2800,
        move: { fagner: [58, 59], elias: [61, 43], jadson: [74, 52] },
        ball: { kind: "pass", fromActorId: "ralf", toActorId: "fagner", startFrac: 0.16, endFrac: 0.82, curveOffsetY: 2 },
        drawings: [
          { kind: "pass", from: [46, 41], to: [58, 59], label: "Triângulo na direita" },
          { kind: "run", from: [58, 59], to: [74, 52], label: "Ângulos abertos" },
        ],
        zone: [54, 40, 24, 22, "TRIÂNGULO NA DIREITA"],
      },
      {
        durationMs: 3000,
        move: { jadson: [66, 51], r_le: [73, 53], r_me: [64, 63] },
        ball: { kind: "pass", fromActorId: "fagner", toActorId: "jadson", startFrac: 0.22, endFrac: 0.84, curveOffsetY: 0 },
        drawings: [
          { kind: "run", from: [74, 52], to: [66, 51], label: "Jadson recua e traz lateral" },
          { kind: "pressure", from: [80, 56], to: [73, 53], label: "Marcador acompanha" },
          { kind: "pass", from: [58, 59], to: [66, 51], label: "Linha de passe" },
        ],
        zone: [62, 46, 15, 13, "ATRAÇÃO DO LATERAL RIVAL"],
      },
      {
        durationMs: 3100,
        move: { elias: [77, 48], fagner: [69, 59], r_v: [70, 40], r_z: [86, 39] },
        ball: { kind: "pass", fromActorId: "jadson", toActorId: "fagner", startFrac: 0.16, endFrac: 0.78, curveOffsetY: 1 },
        drawings: [
          { kind: "run", from: [61, 43], to: [77, 48], curveOffsetY: -2, label: "Elias ataca o espaço aberto" },
          { kind: "run", from: [58, 59], to: [69, 59], label: "Fagner sustenta largura" },
          { kind: "pass", from: [66, 51], to: [69, 59], label: "Apoio externo" },
        ],
        zone: [72, 44, 16, 14, "ESPAÇO PARA ELIAS"],
      },
      {
        durationMs: 3100,
        move: { elias: [87, 45], fagner: [73, 59], r_le: [80, 55], gk: [96, 37] },
        ball: { kind: "pass", fromActorId: "fagner", toActorId: "elias", startFrac: 0.16, endFrac: 0.84, curveOffsetY: 2 },
        drawings: [
          { kind: "pass", from: [73, 59], to: [87, 45], curveOffsetY: 2, label: "Tabela libera infiltração" },
          { kind: "run", from: [77, 48], to: [87, 45], label: "Chegada além da linha" },
        ],
        zone: [79, 39, 15, 15, "INFILTRAÇÃO ALÉM DA 1ª LINHA"],
      },
    ],
  }),

  // #3 Flamengo 1982 — Paulo César Carpegiani
  buildPlaybookScene({
    slug: "flamengo-1982",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · trocas ponta-lateral-meia",
    contextSummary:
      "Com pontas fechando por dentro e laterais ocupando toda a faixa, Zico chegava de frente no espaço aberto pelo deslocamento do centroavante.",
    homeColor: "#EF4444",
    awayColor: "#E2E8F0",
    actors: [
      { id: "andrade", side: "home", number: "5", label: "Andrade", pos: [50, 34] },
      { id: "junior", side: "home", number: "4", label: "Júnior", pos: [56, 11] },
      { id: "lito", side: "home", number: "11", label: "Lico", pos: [69, 13] },
      { id: "zico", side: "home", number: "10", label: "Zico", pos: [66, 37] },
      { id: "nunes", side: "home", number: "9", label: "Nunes", pos: [79, 33] },
      { id: "r_ld", side: "away", number: "2", pos: [73, 15] },
      { id: "r_z1", side: "away", number: "4", pos: [82, 28] },
      { id: "r_z2", side: "away", number: "5", pos: [82, 41] },
      { id: "r_v", side: "away", number: "6", pos: [67, 29] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [99, 34] },
    ],
    steps: [
      {
        move: { lito: [71, 24], r_ld: [74, 22], andrade: [55, 31] },
        ball: { kind: "carry", carrierId: "andrade" },
        drawings: [
          { kind: "run", from: [69, 13], to: [71, 24], label: "Ponta fecha por dentro" },
          { kind: "pressure", from: [73, 15], to: [74, 22], label: "Lateral acompanha" },
        ],
        zone: [64, 6, 20, 14, "FAIXA LATERAL LIBERADA"],
      },
      {
        move: { junior: [78, 9], lito: [73, 27] },
        ball: { kind: "pass", fromActorId: "andrade", toActorId: "junior", startFrac: 0.16, endFrac: 0.84, curveOffsetY: -3 },
        drawings: [
          { kind: "run", from: [56, 11], to: [78, 9], label: "Lateral avança livre" },
          { kind: "pass", from: [55, 31], to: [78, 9], curveOffsetY: -3, label: "Passe no corredor" },
        ],
        zone: [71, 5, 16, 12, "LATERAL SEM MARCADOR DIRETO"],
      },
      {
        move: { nunes: [88, 22], r_z1: [87, 24], junior: [89, 10] },
        ball: { kind: "carry", carrierId: "junior" },
        drawings: [
          { kind: "run", from: [79, 33], to: [88, 22], label: "Centroavante arrasta zagueiro" },
        ],
        zone: [80, 28, 13, 14, "CENTRO DA ÁREA ABERTO"],
      },
      {
        move: { zico: [87, 34], gk: [96, 31] },
        ball: { kind: "pass", fromActorId: "junior", toActorId: "zico", startFrac: 0.16, endFrac: 0.85, curveOffsetY: 2 },
        drawings: [
          { kind: "run", from: [66, 37], to: [87, 34], label: "Zico chega ao vazio" },
          { kind: "pass", from: [89, 10], to: [87, 34], label: "Passe rasteiro" },
        ],
        zone: [81, 27, 13, 15, "CHEGADA DE ZICO NA ÁREA"],
      },
    ],
  }),

  // #4 Cruzeiro 2003 — Vanderlei Luxemburgo
  buildPlaybookScene({
    slug: "cruzeiro-2003",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · articulador entre dois atacantes",
    contextSummary:
      "Com volantes dando sustentação e dois atacantes dividindo os zagueiros, Alex escapava da marcação central para tabelar e finalizar de frente.",
    homeColor: "#2F6BFF",
    awayColor: "#E2E8F0",
    actors: [
      { id: "maldonado", side: "home", number: "5", label: "Maldonado", pos: [45, 35] },
      { id: "augusto", side: "home", number: "8", label: "A. Recife", pos: [56, 22] },
      { id: "wendel", side: "home", number: "7", label: "Wendel", pos: [56, 48] },
      { id: "alex", side: "home", number: "10", label: "Alex", pos: [66, 34] },
      { id: "aristizabal", side: "home", number: "9", label: "Aristizábal", pos: [78, 43] },
      { id: "deivid", side: "home", number: "11", label: "Deivid", pos: [81, 26] },
      { id: "r_v", side: "away", number: "6", pos: [69, 34] },
      { id: "r_z1", side: "away", number: "4", pos: [83, 27] },
      { id: "r_z2", side: "away", number: "5", pos: [83, 42] },
      { id: "r_le", side: "away", number: "3", pos: [77, 54] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [99, 34] },
    ],
    steps: [
      {
        move: { augusto: [60, 21], wendel: [61, 49], maldonado: [50, 35] },
        ball: { kind: "pass", fromActorId: "maldonado", toActorId: "wendel", startFrac: 0.16, endFrac: 0.8, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [50, 35], to: [61, 49], label: "Apoio dos interiores" },
        ],
        zone: [48, 19, 18, 34, "BASE COM DOIS INTERIORES"],
      },
      {
        move: { alex: [69, 48], r_v: [69, 41] },
        ball: { kind: "pass", fromActorId: "wendel", toActorId: "alex", startFrac: 0.2, endFrac: 0.82, curveOffsetY: 0 },
        drawings: [
          { kind: "run", from: [66, 34], to: [69, 48], label: "Alex deriva para escapar" },
          { kind: "pass", from: [61, 49], to: [69, 48], label: "Passe limpo no 10" },
        ],
        zone: [64, 42, 13, 14, "LIBERDADE FORA DO CENTRO"],
      },
      {
        move: { aristizabal: [75, 45], deivid: [86, 25], r_z1: [87, 26], r_z2: [80, 44] },
        ball: { kind: "pass", fromActorId: "alex", toActorId: "aristizabal", startFrac: 0.18, endFrac: 0.82, curveOffsetY: 0 },
        drawings: [
          { kind: "run", from: [78, 43], to: [75, 45], label: "Um atacante vem à tabela" },
          { kind: "run", from: [81, 26], to: [86, 25], label: "Outro prende zagueiro" },
        ],
        zone: [72, 22, 18, 28, "DOIS ATACANTES DIVIDEM ZAGA"],
      },
      {
        move: { alex: [79, 36], r_v: [73, 41], gk: [96, 35] },
        ball: { kind: "pass", fromActorId: "aristizabal", toActorId: "alex", startFrac: 0.16, endFrac: 0.82, curveOffsetY: -1 },
        drawings: [
          { kind: "run", from: [69, 48], to: [79, 36], label: "Alex entra de frente" },
          { kind: "pass", from: [75, 45], to: [79, 36], label: "Toque de retorno" },
        ],
        zone: [74, 29, 13, 15, "ARTICULADOR DE FRENTE"],
      },
    ],
  }),

  // #5 Grêmio 2017 — Renato Gaúcho
  buildPlaybookScene({
    slug: "gremio-2017",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · aproximação e entrelinhas",
    contextSummary:
      "Arthur e Michel atraíam o volante adversário com passes curtos, Ramiro fechava por dentro liberando o corredor para Edílson, e Luan recebia nas costas da marcação.",
    homeColor: "#00D1FF",
    awayColor: "#E2E8F0",
    actors: [
      { id: "arthur", side: "home", number: "29", label: "Arthur", pos: [47, 42] },
      { id: "michel", side: "home", number: "5", label: "Michel", pos: [45, 29] },
      { id: "ramiro", side: "home", number: "17", label: "Ramiro", pos: [64, 58] },
      { id: "edilson", side: "home", number: "2", label: "Edílson", pos: [49, 61] },
      { id: "luan", side: "home", number: "7", label: "Luan", pos: [69, 35] },
      { id: "r_v1", side: "away", number: "6", pos: [59, 40] },
      { id: "r_v2", side: "away", number: "8", pos: [59, 27] },
      { id: "r_le", side: "away", number: "3", pos: [73, 56] },
      { id: "r_z1", side: "away", number: "4", pos: [79, 38] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [99, 34] },
    ],
    steps: [
      {
        move: { arthur: [52, 41], michel: [48, 30], r_v1: [54, 41] },
        ball: { kind: "pass", fromActorId: "michel", toActorId: "arthur", startFrac: 0.16, endFrac: 0.8, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [48, 30], to: [52, 41], label: "Passes curtos atraem volante" },
          { kind: "pressure", from: [59, 40], to: [54, 41], label: "Volante salta" },
        ],
        zone: [44, 27, 16, 18, "ATRAÇÃO DO VOLANTE RIVAL"],
      },
      {
        move: { ramiro: [65, 46], edilson: [73, 61], r_le: [71, 51] },
        ball: { kind: "carry", carrierId: "arthur" },
        drawings: [
          { kind: "run", from: [64, 58], to: [65, 46], label: "Ramiro entra por dentro" },
          { kind: "run", from: [49, 61], to: [73, 61], label: "Edílson avança no corredor" },
        ],
        zone: [58, 52, 22, 13, "CORREDOR LIVRE PARA EDÍLSON"],
      },
      {
        move: { luan: [68, 40], arthur: [55, 40] },
        ball: { kind: "pass", fromActorId: "arthur", toActorId: "luan", startFrac: 0.18, endFrac: 0.85, curveOffsetY: 0 },
        drawings: [
          { kind: "run", from: [69, 35], to: [68, 40], label: "Luan nas costas do volante" },
          { kind: "pass", from: [55, 40], to: [68, 40], label: "Passe de Arthur entre linhas" },
        ],
        zone: [61, 33, 14, 14, "LUAN ENTRE AS LINHAS"],
      },
      {
        move: { r_z1: [73, 40], edilson: [86, 58], luan: [80, 44], gk: [96, 37] },
        ball: { kind: "pass", fromActorId: "luan", toActorId: "edilson", startFrac: 0.16, endFrac: 0.84, curveOffsetY: 2 },
        drawings: [
          { kind: "pressure", from: [79, 38], to: [73, 40], label: "Zagueiro sai para cercar" },
          { kind: "pass", from: [68, 40], to: [86, 58], label: "Aciona Edílson na direita" },
          { kind: "run", from: [68, 40], to: [80, 44], label: "Luan ataca a devolução" },
        ],
        zone: [75, 40, 17, 22, "COMBINAÇÃO LUAN–EDÍLSON"],
      },
    ],
  }),

  // #6 Palmeiras 1973 — Oswaldo Brandão
  buildPlaybookScene({
    slug: "palmeiras-1973",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · cadência e mudança de ritmo",
    contextSummary:
      "Com Dudu protegendo por trás, Ademir da Guia usava condução pausada para desmontar o posicionamento adversário e mudar o ritmo com um passe diagonal.",
    homeColor: "#10B981",
    awayColor: "#E2E8F0",
    actors: [
      { id: "dudu", side: "home", number: "5", label: "Dudu", pos: [41, 37] },
      { id: "ademir", side: "home", number: "10", label: "Ademir", pos: [52, 33] },
      { id: "edu", side: "home", number: "7", label: "Edu", pos: [68, 54] },
      { id: "leivinha", side: "home", number: "8", label: "Leivinha", pos: [69, 25] },
      { id: "cesar", side: "home", number: "9", label: "César", pos: [77, 36] },
      { id: "r_v1", side: "away", number: "6", pos: [61, 33] },
      { id: "r_v2", side: "away", number: "8", pos: [64, 44] },
      { id: "r_le", side: "away", number: "3", pos: [76, 50] },
      { id: "r_z1", side: "away", number: "4", pos: [81, 34] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [99, 34] },
    ],
    steps: [
      {
        move: { dudu: [45, 36], ademir: [54, 34] },
        ball: { kind: "pass", fromActorId: "dudu", toActorId: "ademir", startFrac: 0.16, endFrac: 0.8, curveOffsetY: 0 },
        drawings: [
          { kind: "pass", from: [45, 36], to: [54, 34], label: "Dudu aciona Ademir de lado" },
        ],
        zone: [42, 27, 18, 16, "APOIO E RECEPÇÃO ORIENTADA"],
      },
      {
        move: { ademir: [61, 36], r_v1: [63, 35], r_v2: [65, 40] },
        ball: { kind: "carry", carrierId: "ademir" },
        drawings: [
          { kind: "run", from: [54, 34], to: [61, 36], label: "Condução curta e cadenciada" },
          { kind: "pressure", from: [64, 44], to: [65, 40], label: "Rival abandona posição" },
        ],
        zone: [56, 29, 14, 16, "PAUSA INDUZ O MARCADOR"],
      },
      {
        move: { edu: [82, 54], leivinha: [79, 22], r_le: [81, 47] },
        ball: { kind: "carry", carrierId: "ademir" },
        drawings: [
          { kind: "run", from: [68, 54], to: [82, 54], label: "Aceleração sincronizada" },
        ],
        zone: [72, 46, 18, 16, "RUPTURA NO TEMPO DA PAUSA"],
      },
      {
        move: { edu: [90, 50], gk: [96, 37] },
        ball: { kind: "pass", fromActorId: "ademir", toActorId: "edu", startFrac: 0.14, endFrac: 0.84, curveOffsetY: 3 },
        drawings: [
          { kind: "pass", from: [61, 36], to: [90, 50], curveOffsetY: 3, label: "Passe diagonal muda o ritmo" },
        ],
        zone: [80, 43, 17, 16, "CORREDOR LIVRE NA VELOCIDADE"],
      },
    ],
  }),

  // #7 São Paulo 2007 — Muricy Ramalho
  buildPlaybookScene({
    slug: "sao-paulo-2007",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · linha de três e cobertura dos alas",
    contextSummary:
      "A base com três zagueiros permitia que o defensor do setor saísse para o duelo lateral enquanto o volante recuava para recompor o centro até o retorno do ala.",
    homeColor: "#EF4444",
    awayColor: "#E2E8F0",
    actors: [
      { id: "gk", side: "home", number: "1", role: "gk", pos: [8, 34] },
      { id: "z_e", side: "home", number: "4", label: "Alex Silva", pos: [33, 20] },
      { id: "z_c", side: "home", number: "5", label: "Miranda", pos: [31, 34] },
      { id: "z_d", side: "home", number: "3", label: "A. Dias", pos: [33, 49] },
      { id: "vol", side: "home", number: "8", label: "Richarlyson", pos: [47, 42] },
      { id: "ala", side: "home", number: "2", label: "Ilsinho", pos: [65, 59] },
      { id: "r_ext", side: "away", number: "11", pos: [57, 57] },
      { id: "r_9", side: "away", number: "9", pos: [42, 37] },
      { id: "r_m", side: "away", number: "10", pos: [54, 42] },
    ],
    steps: [
      {
        move: { ala: [70, 60], z_d: [36, 49], z_c: [33, 34] },
        ball: { kind: "carry", carrierId: "ala" },
        drawings: [
          { kind: "run", from: [65, 59], to: [70, 60], label: "Ala sobe sustentado por 3" },
        ],
        zone: [27, 16, 14, 38, "LINHA DE TRÊS NA SUSTENTAÇÃO"],
      },
      {
        move: { r_ext: [54, 58], r_9: [39, 39] },
        ball: { kind: "interception", fromActorId: "ala", interceptorId: "r_ext", startFrac: 0.16, endFrac: 0.78, curveOffsetY: 0 },
        drawings: [
          { kind: "pass", from: [70, 60], to: [54, 58], label: "Perda abre corredor" },
        ],
        zone: [44, 51, 20, 14, "CORREDOR ABERTO NA TRANSIÇÃO"],
      },
      {
        move: { z_d: [44, 57], vol: [34, 46], r_ext: [47, 57], r_9: [35, 39] },
        ball: { kind: "carry", carrierId: "r_ext" },
        drawings: [
          { kind: "pressure", from: [36, 49], to: [44, 57], label: "Zagueiro sai ao duelo" },
          { kind: "run", from: [47, 42], to: [34, 46], label: "Volante recua e cobre" },
        ],
        zone: [30, 42, 20, 21, "ROTAÇÃO DEFENSIVA EM CADEIA"],
      },
      {
        move: { ala: [50, 56], z_d: [42, 54], vol: [36, 45] },
        ball: { kind: "interception", fromActorId: "r_ext", interceptorId: "z_d", startFrac: 0.2, endFrac: 0.82, curveOffsetY: 0 },
        drawings: [
          { kind: "run", from: [70, 60], to: [50, 56], label: "Ala recompõe setor" },
        ],
        zone: [36, 44, 20, 19, "SUPERIORIDADE RECONSTRUÍDA"],
      },
    ],
  }),

  // #8 Santos 2002 — Emerson Leão
  buildPlaybookScene({
    slug: "santos-2002",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · tabela curta para o 1×1",
    contextSummary:
      "A tabela em velocidade entre Diego e Robinho eliminava o segundo marcador e criava vantagem imediata para o drible no mano a mano.",
    homeColor: "#E2E8F0",
    awayColor: "#2F6BFF",
    actors: [
      { id: "renato", side: "home", number: "8", label: "Renato", pos: [41, 37] },
      { id: "diego", side: "home", number: "10", label: "Diego", pos: [59, 34] },
      { id: "robinho", side: "home", number: "7", label: "Robinho", pos: [71, 21] },
      { id: "elano", side: "home", number: "11", label: "Elano", pos: [67, 51] },
      { id: "r_m", side: "away", number: "8", pos: [46, 39] },
      { id: "r_v1", side: "away", number: "5", pos: [62, 38] },
      { id: "r_v2", side: "away", number: "6", pos: [67, 29] },
      { id: "r_z", side: "away", number: "4", pos: [83, 25] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [99, 34] },
    ],
    steps: [
      {
        move: { renato: [45, 36], diego: [61, 33] },
        ball: { kind: "pass", fromActorId: "renato", toActorId: "diego", startFrac: 0.16, endFrac: 0.84, curveOffsetY: 0 },
        drawings: [
          { kind: "pass", from: [45, 36], to: [61, 33], label: "Encontra Diego entre linhas" },
        ],
        zone: [55, 27, 13, 14, "DIEGO ENTRE DUAS LINHAS"],
      },
      {
        move: { robinho: [68, 25], r_v2: [69, 28] },
        ball: { kind: "pass", fromActorId: "diego", toActorId: "robinho", startFrac: 0.2, endFrac: 0.82, curveOffsetY: -1 },
        drawings: [
          { kind: "run", from: [71, 21], to: [68, 25], label: "Robinho aproxima" },
          { kind: "pass", from: [61, 33], to: [68, 25], label: "Passe curto" },
        ],
        zone: [62, 20, 14, 15, "TABELA DE PRIMEIRA"],
      },
      {
        move: { diego: [68, 35], r_v1: [67, 37], r_v2: [70, 33], robinho: [75, 19] },
        ball: { kind: "pass", fromActorId: "robinho", toActorId: "diego", startFrac: 0.14, endFrac: 0.65, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [68, 25], to: [68, 35], label: "Devolução atrai 2º marcador" },
          { kind: "run", from: [68, 25], to: [75, 19], label: "Disparo no espaço" },
        ],
        zone: [63, 29, 13, 13, "DOIS MARCADORES EM DIEGO"],
      },
      {
        move: { robinho: [82, 19], r_z: [86, 23], gk: [96, 30] },
        ball: { kind: "pass", fromActorId: "diego", toActorId: "robinho", startFrac: 0.15, endFrac: 0.82, curveOffsetY: -2 },
        drawings: [
          { kind: "pass", from: [68, 35], to: [82, 19], curveOffsetY: -2, label: "No caminho em velocidade" },
        ],
        zone: [76, 13, 15, 16, "DUELO 1×1 FAVORÁVEL"],
      },
    ],
  }),

  // #9 Palmeiras 2022 — Abel Ferreira
  buildPlaybookScene({
    slug: "palmeiras-2022",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · amplitude máxima e atração no ponta",
    contextSummary:
      "A saída com três encontrava Dudu bem aberto na linha lateral, atraindo lateral e zagueiro para abrir o intervalo interior ao meia.",
    homeColor: "#10B981",
    awayColor: "#E2E8F0",
    actors: [
      { id: "gomez", side: "home", number: "15", label: "Gómez", pos: [41, 48] },
      { id: "dudu", side: "home", number: "7", label: "Dudu", pos: [70, 62] },
      { id: "veiga", side: "home", number: "23", label: "Veiga", pos: [65, 43] },
      { id: "scarpa", side: "home", number: "14", label: "Scarpa", pos: [74, 15] },
      { id: "rony", side: "home", number: "10", label: "Rony", pos: [81, 33] },
      { id: "r_le", side: "away", number: "3", pos: [76, 58] },
      { id: "r_z1", side: "away", number: "4", pos: [81, 44] },
      { id: "r_z2", side: "away", number: "5", pos: [82, 30] },
      { id: "r_v", side: "away", number: "6", pos: [71, 39] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [99, 34] },
    ],
    steps: [
      {
        move: { gomez: [48, 49], dudu: [73, 63] },
        ball: { kind: "pass", fromActorId: "gomez", toActorId: "dudu", startFrac: 0.16, endFrac: 0.84, curveOffsetY: 3 },
        drawings: [
          { kind: "pass", from: [48, 49], to: [73, 63], curveOffsetY: 3, label: "Saída encontra ponta aberto" },
        ],
        zone: [65, 55, 16, 11, "AMPLITUDE MÁXIMA NA LATERAL"],
      },
      {
        move: { dudu: [76, 61], r_le: [78, 60], r_z1: [80, 52] },
        ball: { kind: "carry", carrierId: "dudu" },
        drawings: [
          { kind: "pressure", from: [81, 44], to: [80, 52], label: "Zagueiro dobra cobertura" },
        ],
        zone: [72, 49, 14, 16, "DOIS DEFENSORES ATRAÍDOS"],
      },
      {
        move: { veiga: [84, 44], scarpa: [87, 25], rony: [88, 33] },
        ball: { kind: "carry", carrierId: "dudu" },
        drawings: [
          { kind: "run", from: [65, 43], to: [84, 44], label: "Meia ataca o intervalo" },
          { kind: "run", from: [74, 15], to: [87, 25], label: "Ponta oposto fecha área" },
        ],
        zone: [77, 36, 15, 14, "INTERVALO INTERIOR ABERTO"],
      },
      {
        move: { veiga: [90, 44], scarpa: [91, 27], gk: [96, 36] },
        ball: { kind: "pass", fromActorId: "dudu", toActorId: "veiga", startFrac: 0.14, endFrac: 0.82, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [76, 61], to: [90, 44], label: "Passe interior para cruzamento" },
          { kind: "run", from: [90, 44], to: [91, 27], label: "Linha de cruzamento rasteiro" },
        ],
        zone: [84, 24, 13, 24, "CRUZAMENTO RASTEIRO LIVRE"],
      },
    ],
  }),

  // #10 Botafogo 2024 — Artur Jorge
  buildPlaybookScene({
    slug: "botafogo-2024",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · recuperação e progressão vertical em bloco",
    contextSummary:
      "Com um volante protegendo o eixo e o outro verticalizando para o atacante entre linhas, extremo e meia acompanhavam juntos a devolução curta em velocidade.",
    homeColor: "#E2E8F0",
    awayColor: "#2F6BFF",
    actors: [
      { id: "gregore", side: "home", number: "26", label: "Gregore", pos: [39, 38] },
      { id: "marlon", side: "home", number: "17", label: "M. Freitas", pos: [44, 31] },
      { id: "almada", side: "home", number: "18", label: "Almada", pos: [57, 36] },
      { id: "igor", side: "home", number: "99", label: "I. Jesus", pos: [65, 32] },
      { id: "lh", side: "home", number: "7", label: "L. Henrique", pos: [58, 56] },
      { id: "r_port", side: "away", number: "8", pos: [43, 35] },
      { id: "r_z1", side: "away", number: "4", pos: [74, 29] },
      { id: "r_z2", side: "away", number: "5", pos: [74, 42] },
      { id: "r_le", side: "away", number: "3", pos: [70, 54] },
      { id: "gk", side: "away", number: "1", role: "gk", pos: [99, 34] },
    ],
    steps: [
      {
        move: { gregore: [41, 37], marlon: [46, 30] },
        ball: { kind: "interception", fromActorId: "r_port", interceptorId: "marlon", startFrac: 0.16, endFrac: 0.76, curveOffsetY: 0 },
        drawings: [
          { kind: "pressure", from: [44, 31], to: [46, 30], label: "Dupla recupera com proteção" },
        ],
        zone: [36, 26, 15, 17, "EIXO PROTEGIDO NA RECUPERAÇÃO"],
      },
      {
        move: { igor: [68, 33], r_z1: [73, 31] },
        ball: { kind: "pass", fromActorId: "marlon", toActorId: "igor", startFrac: 0.16, endFrac: 0.84, curveOffsetY: 0 },
        drawings: [
          { kind: "pass", from: [46, 30], to: [68, 33], label: "Verticaliza entre linhas" },
        ],
        zone: [61, 26, 14, 14, "ATACANTE ENTRE AS LINHAS"],
      },
      {
        move: { lh: [81, 56], almada: [71, 41], r_le: [77, 52], r_z2: [78, 41] },
        ball: { kind: "pass", fromActorId: "igor", toActorId: "almada", startFrac: 0.2, endFrac: 0.8, curveOffsetY: 1 },
        drawings: [
          { kind: "run", from: [58, 56], to: [81, 56], label: "Extremo dispara pelo lado" },
          { kind: "run", from: [57, 36], to: [71, 41], label: "Meia acompanha por dentro" },
          { kind: "pass", from: [68, 33], to: [71, 41], label: "Devolução curta" },
        ],
        zone: [67, 35, 18, 25, "PROGRESSÃO EM BLOCO"],
      },
      {
        move: { lh: [90, 49], almada: [76, 40], gk: [96, 37] },
        ball: { kind: "pass", fromActorId: "almada", toActorId: "lh", startFrac: 0.15, endFrac: 0.85, curveOffsetY: 3 },
        drawings: [
          { kind: "pass", from: [71, 41], to: [90, 49], curveOffsetY: 3, label: "Passe na corrida do extremo" },
        ],
        zone: [81, 42, 16, 17, "ATAQUE VERTICAL CONCLUÍDO"],
      },
    ],
  }),
];
