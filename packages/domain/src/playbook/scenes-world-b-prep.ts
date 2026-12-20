import type { PlaybookScene } from "@ginga/contracts";
import { buildPlaybookScene } from "./sceneBuilder";

/**
 * 10 cenas do Capítulo 1 (Preparação, passos 1–4) dos modelos mundiais 11–20 (2008–2026).
 */
export const WORLD_B_PREP_SCENES: PlaybookScene[] = [
  // 11. Barcelona de Guardiola — Preparar a superioridade (11×11 — CRITÉRIO DE REVISÃO!)
  buildPlaybookScene({
    slug: "barcelona-guardiola",
    isReducedClip: false,
    scopeNote: "Equipe completa (11×11) · construção até atrair o volante rival",
    contextSummary:
      "Busquets oferece saída entre os dois atacantes, Xavi baixa para puxar o volante, Villa estica o lateral na linha e Messi se posiciona atrás do volante.",
    homeColor: "#2F6BFF",
    awayColor: "#E2E8F0",
    actors: [
      { id: "b_gk", side: "home", number: "1", role: "gk", pos: [8, 34] },
      { id: "b_le", side: "home", number: "22", label: "Abidal", pos: [34, 12] },
      { id: "b_z1", side: "home", number: "5", label: "Puyol", pos: [29, 27] },
      { id: "b_z2", side: "home", number: "3", label: "Piqué", pos: [29, 42] },
      { id: "b_ld", side: "home", number: "2", label: "Alves", pos: [41, 58] },
      { id: "b_vol", side: "home", number: "16", label: "Busquets", pos: [43, 35] },
      { id: "b_ini", side: "home", number: "8", label: "Iniesta", pos: [57, 22] },
      { id: "b_xavi", side: "home", number: "6", label: "Xavi", pos: [57, 45] },
      { id: "b_pe", side: "home", number: "7", label: "Villa", pos: [70, 14] },
      { id: "b_messi", side: "home", number: "10", label: "Messi", pos: [77, 34] },
      { id: "b_pd", side: "home", number: "17", label: "Pedro", pos: [71, 56] },
      { id: "r_gk", side: "away", number: "1", role: "gk", pos: [98, 34] },
      { id: "r_ld", side: "away", number: "2", pos: [78, 16] },
      { id: "r_z1", side: "away", number: "4", pos: [81, 28] },
      { id: "r_z2", side: "away", number: "5", pos: [81, 41] },
      { id: "r_le", side: "away", number: "3", pos: [79, 55] },
      { id: "r_md", side: "away", number: "7", pos: [65, 16] },
      { id: "r_mc1", side: "away", number: "6", pos: [65, 29] },
      { id: "r_mc2", side: "away", number: "8", pos: [65, 42] },
      { id: "r_me", side: "away", number: "11", pos: [65, 55] },
      { id: "r_a1", side: "away", number: "9", pos: [44, 26] },
      { id: "r_a2", side: "away", number: "10", pos: [44, 43] },
    ],
    steps: [
      {
        durationMs: 2900,
        move: { b_vol: [41, 34], b_z2: [31, 41], r_a1: [42, 27], r_a2: [42, 42] },
        ball: { kind: "pass", fromActorId: "b_z2", toActorId: "b_vol", startFrac: 0.18, endFrac: 0.82, curveOffsetY: 0 },
        drawings: [
          { kind: "pass", from: [31, 41], to: [41, 34], label: "Saída entre os dois atacantes" },
        ],
        zone: [36, 26, 13, 18, "BUSQUETS NO INTERVALO"],
      },
      {
        durationMs: 3000,
        move: { b_xavi: [51, 46], r_mc2: [57, 45], b_vol: [44, 35] },
        ball: { kind: "pass", fromActorId: "b_vol", toActorId: "b_xavi", startFrac: 0.22, endFrac: 0.84, curveOffsetY: 1 },
        drawings: [
          { kind: "run", from: [57, 45], to: [51, 46], label: "Xavi baixa e puxa volante" },
          { kind: "pressure", from: [65, 42], to: [57, 45] },
          { kind: "pass", from: [44, 35], to: [51, 46] },
        ],
        zone: [47, 39, 15, 14, "ATRAÇÃO DO VOLANTE"],
      },
      {
        durationMs: 2900,
        move: { b_pe: [75, 7], r_ld: [79, 9], b_pd: [75, 60] },
        ball: { kind: "carry", carrierId: "b_xavi" },
        drawings: [
          { kind: "run", from: [70, 14], to: [75, 7], label: "Ponta abre até isolar lateral" },
          { kind: "pressure", from: [78, 16], to: [79, 9] },
        ],
        zone: [68, 4, 16, 11, "LATERAL PRESO NA LINHA"],
      },
      {
        durationMs: 3100,
        move: { b_messi: [72, 34], b_ini: [61, 22], r_mc1: [65, 28], b_xavi: [55, 45] },
        ball: { kind: "carry", carrierId: "b_xavi" },
        drawings: [
          { kind: "run", from: [77, 34], to: [72, 34], label: "Messi às costas do volante" },
        ],
        zone: [67, 27, 13, 15, "POSIÇÃO ANTES DO RECUO"],
      },
    ],
  }),

  // 12. Inter 2010 — Fechar a entrada da área
  buildPlaybookScene({
    slug: "inter-2010",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · proteção à área e escape de Sneijder",
    contextSummary:
      "Eto'o dobra a lateral para impedir o 2×1, o volante fecha o passe por dentro e Sneijder sai da sombra do marcador para o primeiro passe.",
    actors: [
      { id: "gk", side: "home", number: "12", role: "gk", pos: [8, 34] },
      { id: "zag", side: "home", number: "6", label: "Lúcio", pos: [19, 39] },
      { id: "lat", side: "home", number: "13", label: "Maicon", pos: [24, 53] },
      { id: "vol", side: "home", number: "19", label: "Cambiasso", pos: [28, 42] },
      { id: "ext", side: "home", number: "9", label: "Eto'o", pos: [35, 56] },
      { id: "sneijder", side: "home", number: "10", label: "Sneijder", pos: [44, 34] },
      { id: "r_ext", side: "away", number: "11", pos: [30, 56] },
      { id: "r_le", side: "away", number: "3", pos: [39, 61] },
      { id: "r_int", side: "away", number: "8", pos: [35, 44] },
      { id: "r_vol", side: "away", number: "6", pos: [47, 36] },
    ],
    steps: [
      {
        move: { r_ext: [28, 55], r_le: [34, 60] },
        ball: { kind: "carry", carrierId: "r_ext" },
        drawings: [
          { kind: "run", from: [30, 56], to: [28, 55], label: "Rival entre linha e área" },
        ],
        zone: [22, 49, 16, 15, "PRESSÃO NO CORREDOR"],
      },
      {
        move: { ext: [32, 60], lat: [25, 54] },
        ball: { kind: "carry", carrierId: "r_ext" },
        drawings: [
          { kind: "pressure", from: [35, 56], to: [32, 60], label: "Extremo acompanha lateral" },
        ],
        zone: [24, 52, 14, 13, "SEM 2 CONTRA 1"],
      },
      {
        move: { vol: [31, 45], zag: [18, 38], r_int: [34, 46] },
        ball: { kind: "carry", carrierId: "r_ext" },
        drawings: [
          { kind: "pressure", from: [28, 42], to: [31, 45], label: "Volante fecha passe interior" },
          { kind: "run", from: [19, 39], to: [18, 38], label: "Zagueiro protege área" },
        ],
        zone: [16, 35, 19, 15, "ENTRADA DA ÁREA FECHADA"],
      },
      {
        move: { sneijder: [46, 26], r_vol: [46, 37] },
        ball: { kind: "carry", carrierId: "r_ext" },
        drawings: [
          { kind: "run", from: [44, 34], to: [46, 26], label: "Sneijder sai da sombra" },
        ],
        zone: [40, 21, 14, 13, "OPÇÃO DE ESCAPE PRONTA"],
      },
    ],
  }),

  // 13. Espanha 2012 — Concentrar o rival
  buildPlaybookScene({
    slug: "espanha-2012",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · posse interior que fecha o lateral rival",
    contextSummary:
      "Busquets e Xabi Alonso atraem a primeira pressão, Iniesta e Fàbregas concentram o centro e o lateral rival estreita deixando o corredor esquerdo aberto.",
    actors: [
      { id: "busq", side: "home", number: "16", label: "Busquets", pos: [38, 38] },
      { id: "alonso", side: "home", number: "14", label: "X. Alonso", pos: [41, 25] },
      { id: "xavi", side: "home", number: "8", label: "Xavi", pos: [54, 35] },
      { id: "iniesta", side: "home", number: "6", label: "Iniesta", pos: [61, 19] },
      { id: "fabregas", side: "home", number: "10", label: "Fàbregas", pos: [70, 33] },
      { id: "alba", side: "home", number: "18", label: "J. Alba", pos: [42, 10] },
      { id: "r_a", side: "away", number: "9", pos: [44, 33] },
      { id: "r_md", side: "away", number: "7", pos: [60, 15] },
      { id: "r_mc", side: "away", number: "6", pos: [61, 31] },
      { id: "r_ld", side: "away", number: "2", pos: [75, 14] },
    ],
    steps: [
      {
        move: { alonso: [43, 25], busq: [40, 38], r_a: [44, 29] },
        ball: { kind: "pass", fromActorId: "busq", toActorId: "alonso", startFrac: 0.18, endFrac: 0.8, curveOffsetY: -1 },
        drawings: [
          { kind: "pass", from: [40, 38], to: [43, 25], label: "Circulação diante da pressão" },
        ],
        zone: [35, 20, 14, 23, "BASE EM CIRCULAÇÃO"],
      },
      {
        move: { iniesta: [60, 24], r_md: [63, 23] },
        ball: { kind: "carry", carrierId: "alonso" },
        drawings: [
          { kind: "run", from: [61, 19], to: [60, 24], label: "Iniesta atrai meia direito" },
          { kind: "pressure", from: [60, 15], to: [63, 23] },
        ],
        zone: [55, 18, 14, 14, "MEIA DIREITO ATRAÍDO"],
      },
      {
        move: { fabregas: [66, 33], r_mc: [64, 32] },
        ball: { kind: "pass", fromActorId: "alonso", toActorId: "xavi", startFrac: 0.2, endFrac: 0.82, curveOffsetY: 1 },
        drawings: [
          { kind: "run", from: [70, 33], to: [66, 33], label: "Fàbregas baixa entre linhas" },
          { kind: "pass", from: [43, 25], to: [54, 35] },
        ],
        zone: [59, 27, 14, 13, "ACÚMULO POR DENTRO"],
      },
      {
        move: { xavi: [58, 33], r_ld: [74, 22], alba: [51, 9] },
        ball: { kind: "carry", carrierId: "xavi" },
        drawings: [
          { kind: "pressure", from: [75, 14], to: [74, 22], label: "Lateral fecha o centro" },
          { kind: "run", from: [42, 10], to: [51, 9], label: "Alba vê o corredor abrir" },
        ],
        zone: [64, 6, 18, 14, "CORREDOR ESQUERDO ABERTO"],
      },
    ],
  }),

  // 14. Bayern 2013 — Retirar o organizador do jogo
  buildPlaybookScene({
    slug: "bayern-2013",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · bloqueio ao armador rival e recuperação alta",
    contextSummary:
      "O atacante direciona a saída para o defensor externo, Müller bloqueia a linha do armador, Robben salta no lateral e o volante corta a devolução.",
    actors: [
      { id: "mandzu", side: "home", number: "9", label: "Mandžukić", pos: [70, 33] },
      { id: "meia", side: "home", number: "25", label: "Müller", pos: [64, 34] },
      { id: "robben", side: "home", number: "10", label: "Robben", pos: [65, 53] },
      { id: "v1", side: "home", number: "8", label: "J. Martínez", pos: [54, 44] },
      { id: "ribery", side: "home", number: "7", label: "Ribéry", pos: [62, 15] },
      { id: "r_z", side: "away", number: "4", pos: [82, 38] },
      { id: "r_arm", side: "away", number: "21", pos: [70, 35] },
      { id: "r_le", side: "away", number: "3", pos: [74, 58] },
      { id: "r_m", side: "away", number: "8", pos: [62, 50] },
    ],
    steps: [
      {
        move: { mandzu: [77, 36], r_z: [81, 43] },
        ball: { kind: "carry", carrierId: "r_z" },
        drawings: [
          { kind: "pressure", from: [70, 33], to: [77, 36], label: "Força passe ao externo" },
        ],
        zone: [73, 33, 14, 16, "ORIENTAÇÃO DA SAÍDA"],
      },
      {
        move: { meia: [71, 38], r_arm: [70, 34] },
        ball: { kind: "carry", carrierId: "r_z" },
        drawings: [
          { kind: "pressure", from: [64, 34], to: [71, 38], label: "Tapa linha do armador" },
        ],
        zone: [66, 30, 13, 13, "ARMADOR ANULADO"],
      },
      {
        move: { robben: [72, 56], v1: [61, 49], r_le: [74, 58] },
        ball: { kind: "pass", fromActorId: "r_z", toActorId: "r_le", startFrac: 0.16, endFrac: 0.76, curveOffsetY: 2 },
        drawings: [
          { kind: "pass", from: [81, 43], to: [74, 58] },
          { kind: "pressure", from: [65, 53], to: [72, 56], label: "Ponta salta no lateral" },
          { kind: "pressure", from: [54, 44], to: [61, 49], label: "Volante fecha devolução" },
        ],
        zone: [60, 46, 17, 16, "PRESSÃO NO LATERAL"],
      },
      {
        move: { v1: [64, 52], ribery: [71, 13], robben: [75, 55] },
        ball: { kind: "interception", fromActorId: "r_le", interceptorId: "v1", startFrac: 0.15, endFrac: 0.8, curveOffsetY: -1 },
        drawings: [
          { kind: "pass", from: [74, 58], to: [64, 52], label: "Recuperação limpa" },
          { kind: "run", from: [62, 15], to: [71, 13], label: "Opções abertas dos dois lados" },
        ],
        zone: [59, 44, 16, 16, "BOLA RECUPERADA DE FRENTE"],
      },
    ],
  }),

  // 15. Atlético 2014 — Controlar o centro (11×11)
  buildPlaybookScene({
    slug: "atletico-2014",
    isReducedClip: false,
    scopeNote: "Equipe completa (11×11) · fechamento do funil central",
    contextSummary:
      "Diego Costa e Villa fecham o volante rival, Koke e Arda estreitam os corredores interiores e obrigam o zagueiro a soltar a bola na lateral.",
    homeColor: "#EF4444",
    awayColor: "#E2E8F0",
    actors: [
      { id: "a_gk", side: "home", number: "13", role: "gk", pos: [11, 34] },
      { id: "a_le", side: "home", number: "3", label: "Filipe", pos: [30, 15] },
      { id: "a_z1", side: "home", number: "2", label: "Godín", pos: [29, 28] },
      { id: "a_z2", side: "home", number: "23", label: "Miranda", pos: [29, 40] },
      { id: "a_ld", side: "home", number: "20", label: "Juanfran", pos: [30, 53] },
      { id: "a_me", side: "home", number: "6", label: "Koke", pos: [44, 19] },
      { id: "a_v1", side: "home", number: "14", label: "Gabi", pos: [43, 30] },
      { id: "a_v2", side: "home", number: "5", label: "Tiago", pos: [43, 39] },
      { id: "a_md", side: "home", number: "10", label: "Arda", pos: [44, 49] },
      { id: "a_at1", side: "home", number: "19", label: "D. Costa", pos: [57, 29] },
      { id: "a_at2", side: "home", number: "9", label: "Villa", pos: [57, 39] },
      { id: "r_gk", side: "away", number: "1", role: "gk", pos: [97, 34] },
      { id: "r_z1", side: "away", number: "4", pos: [74, 26] },
      { id: "r_z2", side: "away", number: "5", pos: [74, 42] },
      { id: "r_ld", side: "away", number: "2", pos: [63, 10] },
      { id: "r_le", side: "away", number: "3", pos: [63, 58] },
      { id: "r_v1", side: "away", number: "6", pos: [61, 34] },
      { id: "r_v2", side: "away", number: "8", pos: [51, 24] },
      { id: "r_10", side: "away", number: "10", pos: [51, 44] },
      { id: "r_pe", side: "away", number: "11", pos: [39, 11] },
      { id: "r_pd", side: "away", number: "7", pos: [39, 57] },
      { id: "r_9", side: "away", number: "9", pos: [34, 34] },
    ],
    steps: [
      {
        move: { a_at1: [64, 30], a_at2: [64, 38], r_z1: [72, 25] },
        ball: { kind: "carry", carrierId: "r_z1" },
        drawings: [
          { kind: "pressure", from: [57, 29], to: [64, 30], label: "Dupla bloqueia o volante" },
          { kind: "pressure", from: [57, 39], to: [64, 38] },
        ],
        zone: [58, 25, 12, 18, "VOLANTE RIVAL TAPADO"],
      },
      {
        move: { a_me: [46, 23], a_md: [46, 44], a_v1: [45, 31], a_v2: [45, 38] },
        ball: { kind: "carry", carrierId: "r_z1" },
        drawings: [
          { kind: "run", from: [44, 19], to: [46, 23], label: "Externos estreitam o funil" },
          { kind: "run", from: [44, 49], to: [46, 44] },
        ],
        zone: [41, 20, 12, 28, "INTERIORES SEM PASSE"],
      },
      {
        move: { a_le: [34, 13], r_pe: [38, 12] },
        ball: { kind: "carry", carrierId: "r_z1" },
        drawings: [
          { kind: "pressure", from: [30, 15], to: [34, 13], label: "Lateral controla o ponta" },
        ],
        zone: [29, 8, 13, 12, "CONTATO COM O PONTA"],
      },
      {
        move: { r_ld: [60, 10], a_me: [51, 17], a_at1: [66, 25] },
        ball: { kind: "pass", fromActorId: "r_z1", toActorId: "r_ld", startFrac: 0.18, endFrac: 0.84, curveOffsetY: -2 },
        drawings: [
          { kind: "pass", from: [72, 25], to: [60, 10], curveOffsetY: -2, label: "Passe induzido para fora" },
          { kind: "pressure", from: [46, 23], to: [51, 17], label: "Meia prepara o salto" },
        ],
        zone: [54, 6, 16, 16, "ARMADILHA LATERAL PRONTA"],
      },
    ],
  }),

  // 16. Liverpool de Klopp — Preparar a pressão com a bola
  buildPlaybookScene({
    slug: "liverpool-klopp",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · organização do cerco ainda com a posse",
    contextSummary:
      "Com o lateral aberto, Firmino, o interior e Fabinho formam uma estrutura de proteção próxima à bola antes mesmo de ocorrer a perda.",
    homeColor: "#EF4444",
    actors: [
      { id: "taa", side: "home", number: "66", label: "Alexander-Arnold", pos: [57, 58] },
      { id: "salah", side: "home", number: "11", label: "Salah", pos: [74, 48] },
      { id: "firmino", side: "home", number: "9", label: "Firmino", pos: [74, 35] },
      { id: "hendo", side: "home", number: "14", label: "Henderson", pos: [60, 44] },
      { id: "fabinho", side: "home", number: "3", label: "Fabinho", pos: [51, 38] },
      { id: "r_le", side: "away", number: "3", pos: [74, 58] },
      { id: "r_z", side: "away", number: "4", pos: [81, 44] },
      { id: "r_v", side: "away", number: "6", pos: [69, 43] },
      { id: "r_m", side: "away", number: "8", pos: [65, 54] },
    ],
    steps: [
      {
        move: { taa: [66, 59], r_le: [73, 58] },
        ball: { kind: "pass", fromActorId: "hendo", toActorId: "taa", startFrac: 0.18, endFrac: 0.82, curveOffsetY: 2 },
        drawings: [
          { kind: "run", from: [57, 58], to: [66, 59], label: "Lateral sobe aberto" },
          { kind: "pass", from: [60, 44], to: [66, 59] },
        ],
        zone: [60, 52, 16, 13, "LATERAL EM ALTURA"],
      },
      {
        move: { firmino: [72, 43], salah: [75, 49] },
        ball: { kind: "carry", carrierId: "taa" },
        drawings: [
          { kind: "run", from: [74, 35], to: [72, 43], label: "Firmino apoia o ponta" },
        ],
        zone: [68, 39, 13, 15, "APOIO POR DENTRO"],
      },
      {
        move: { hendo: [65, 49], r_m: [68, 53] },
        ball: { kind: "pass", fromActorId: "taa", toActorId: "salah", startFrac: 0.18, endFrac: 0.82, curveOffsetY: 0 },
        drawings: [
          { kind: "run", from: [60, 44], to: [65, 49], label: "Interior perto da 2ª bola" },
          { kind: "pass", from: [66, 59], to: [75, 49] },
        ],
        zone: [61, 44, 15, 16, "DISTÂNCIAS CURTAS"],
      },
      {
        move: { fabinho: [57, 45], r_v: [67, 45] },
        ball: { kind: "carry", carrierId: "salah" },
        drawings: [
          { kind: "run", from: [51, 38], to: [57, 45], label: "Volante fecha 1º passe de saída" },
        ],
        zone: [53, 39, 17, 16, "BASE DO GEGENPRESSING"],
      },
    ],
  }),

  // 17. Manchester City 2023 — Fazer o rival escolher (11×11)
  buildPlaybookScene({
    slug: "city-2023",
    isReducedClip: false,
    scopeNote: "Equipe completa (11×11) · saída 3+1 até a subida de Stones",
    contextSummary:
      "Ederson e Rúben Dias atraem o atacante, Rodri abre do lado oposto, o lateral distante fecha na linha de três e Stones sobe para virar volante.",
    homeColor: "#00D1FF",
    awayColor: "#E2E8F0",
    actors: [
      { id: "c_gk", side: "home", number: "31", role: "gk", pos: [10, 34] },
      { id: "c_le", side: "home", number: "6", label: "Aké", pos: [26, 13] },
      { id: "c_z1", side: "home", number: "3", label: "R. Dias", pos: [25, 31] },
      { id: "c_stones", side: "home", number: "5", label: "Stones", pos: [26, 46] },
      { id: "c_ld", side: "home", number: "25", label: "Akanji", pos: [29, 57] },
      { id: "c_rodri", side: "home", number: "16", label: "Rodri", pos: [41, 34] },
      { id: "c_gundo", side: "home", number: "8", label: "Gündogan", pos: [57, 23] },
      { id: "c_kdb", side: "home", number: "17", label: "De Bruyne", pos: [58, 44] },
      { id: "c_pe", side: "home", number: "10", label: "Grealish", pos: [70, 9] },
      { id: "c_pd", side: "home", number: "20", label: "B. Silva", pos: [70, 59] },
      { id: "c_9", side: "home", number: "9", label: "Haaland", pos: [77, 34] },
      { id: "r_gk", side: "away", number: "1", role: "gk", pos: [98, 34] },
      { id: "r_ld", side: "away", number: "2", pos: [79, 13] },
      { id: "r_z1", side: "away", number: "4", pos: [81, 28] },
      { id: "r_z2", side: "away", number: "5", pos: [81, 41] },
      { id: "r_le", side: "away", number: "3", pos: [79, 55] },
      { id: "r_md", side: "away", number: "7", pos: [63, 15] },
      { id: "r_mc1", side: "away", number: "6", pos: [61, 29] },
      { id: "r_mc2", side: "away", number: "8", pos: [61, 42] },
      { id: "r_me", side: "away", number: "11", pos: [63, 54] },
      { id: "r_a1", side: "away", number: "9", pos: [37, 28] },
      { id: "r_a2", side: "away", number: "10", pos: [38, 42] },
    ],
    steps: [
      {
        move: { c_z1: [24, 31], r_a1: [30, 30] },
        ball: { kind: "pass", fromActorId: "c_gk", toActorId: "c_z1", startFrac: 0.16, endFrac: 0.8, curveOffsetY: 0 },
        drawings: [
          { kind: "pass", from: [10, 34], to: [24, 31], label: "Atrai o 1º atacante" },
          { kind: "pressure", from: [37, 28], to: [30, 30] },
        ],
        zone: [14, 24, 18, 16, "ATRAÇÃO DA 1ª PRESSÃO"],
      },
      {
        move: { c_rodri: [41, 25], r_a2: [36, 40] },
        ball: { kind: "carry", carrierId: "c_z1" },
        drawings: [
          { kind: "run", from: [41, 34], to: [41, 25], label: "Rodri no lado oposto" },
        ],
        zone: [35, 19, 14, 14, "RODRI FORA DA SOMBRA"],
      },
      {
        move: { c_le: [26, 20], c_ld: [27, 50] },
        ball: { kind: "carry", carrierId: "c_z1" },
        drawings: [
          { kind: "run", from: [26, 13], to: [26, 20], label: "Lateral fecha linha de três" },
          { kind: "run", from: [29, 57], to: [27, 50] },
        ],
        zone: [21, 16, 11, 38, "LINHA DE TRÊS FORMADA"],
      },
      {
        move: { c_stones: [43, 43], r_a2: [38, 41] },
        ball: { kind: "pass", fromActorId: "c_z1", toActorId: "c_stones", startFrac: 0.22, endFrac: 0.86, curveOffsetY: 2 },
        drawings: [
          { kind: "run", from: [26, 46], to: [43, 43], label: "Stones supera 1º atacante" },
          { kind: "pass", from: [24, 31], to: [43, 43], curveOffsetY: 2, label: "Pivô duplo ativado" },
        ],
        zone: [36, 35, 15, 15, "ZAGUEIRO VIRA VOLANTE"],
      },
    ],
  }),

  // 18. Real Madrid de Ancelotti — Abrir a última linha
  buildPlaybookScene({
    slug: "real-ancelotti",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · losango 2023/24 preparando o corredor central",
    contextSummary:
      "Tchouaméni aciona Kroos fora da pressão, Vinícius baixa para arrastar o lateral, Rodrygo fixa no lado oposto e Bellingham espreita atrás do volante.",
    actors: [
      { id: "vol", side: "home", number: "18", label: "Tchouaméni", pos: [41, 35] },
      { id: "kroos", side: "home", number: "8", label: "Kroos", pos: [50, 23] },
      { id: "vini", side: "home", number: "7", label: "Vinícius", pos: [69, 13] },
      { id: "rodrygo", side: "home", number: "11", label: "Rodrygo", pos: [70, 56] },
      { id: "bellingham", side: "home", number: "5", label: "Bellingham", pos: [62, 34] },
      { id: "r_a", side: "away", number: "9", pos: [46, 32] },
      { id: "r_ld", side: "away", number: "2", pos: [73, 14] },
      { id: "r_le", side: "away", number: "3", pos: [74, 54] },
      { id: "r_v", side: "away", number: "6", pos: [60, 31] },
      { id: "r_z1", side: "away", number: "4", pos: [81, 32] },
    ],
    steps: [
      {
        move: { kroos: [48, 19], r_a: [45, 29] },
        ball: { kind: "pass", fromActorId: "vol", toActorId: "kroos", startFrac: 0.18, endFrac: 0.82, curveOffsetY: -1 },
        drawings: [
          { kind: "pass", from: [41, 35], to: [48, 19], label: "Interior fora da pressão" },
        ],
        zone: [42, 14, 14, 14, "KROOS SEM PRESSÃO"],
      },
      {
        move: { vini: [60, 11], r_ld: [66, 13] },
        ball: { kind: "carry", carrierId: "kroos" },
        drawings: [
          { kind: "run", from: [69, 13], to: [60, 11], label: "Vinícius baixa e atrai lateral" },
          { kind: "pressure", from: [73, 14], to: [66, 13] },
        ],
        zone: [56, 7, 16, 12, "LATERAL ARRASTADO"],
      },
      {
        move: { rodrygo: [74, 59], r_le: [76, 56] },
        ball: { kind: "carry", carrierId: "kroos" },
        drawings: [
          { kind: "run", from: [70, 56], to: [74, 59], label: "Rodrygo fixa cobertura" },
        ],
        zone: [68, 51, 15, 13, "COBERTURA PRESA FORA"],
      },
      {
        move: { bellingham: [68, 34], r_v: [61, 28], r_z1: [81, 33] },
        ball: { kind: "pass", fromActorId: "kroos", toActorId: "vini", startFrac: 0.2, endFrac: 0.82, curveOffsetY: -1 },
        drawings: [
          { kind: "run", from: [62, 34], to: [68, 34], label: "Bellingham atrás do volante" },
          { kind: "pass", from: [48, 19], to: [60, 11] },
        ],
        zone: [63, 27, 15, 15, "ESPAÇO PARA A ARRANCADA"],
      },
    ],
  }),

  // 19. Bayer Leverkusen 2024 — Escapar da primeira pressão
  buildPlaybookScene({
    slug: "leverkusen-2024",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · saída de três e tabela até Wirtz",
    contextSummary:
      "Os três zagueiros separam a pressão, os dois volantes oferecem apoio diagonal e Wirtz recua nas costas do meia para receber de frente.",
    actors: [
      { id: "z_e", side: "home", number: "3", label: "Hincapié", pos: [26, 20] },
      { id: "z_c", side: "home", number: "4", label: "Tah", pos: [23, 34] },
      { id: "z_d", side: "home", number: "12", label: "Tapsoba", pos: [26, 48] },
      { id: "xhaka", side: "home", number: "34", label: "Xhaka", pos: [41, 27] },
      { id: "palacios", side: "home", number: "25", label: "Palacios", pos: [43, 42] },
      { id: "wirtz", side: "home", number: "10", label: "Wirtz", pos: [60, 22] },
      { id: "r_a1", side: "away", number: "9", pos: [35, 28] },
      { id: "r_a2", side: "away", number: "10", pos: [35, 40] },
      { id: "r_m1", side: "away", number: "6", pos: [49, 24] },
      { id: "r_m2", side: "away", number: "8", pos: [52, 40] },
    ],
    steps: [
      {
        move: { z_e: [29, 14], z_d: [29, 54], r_a1: [34, 24], r_a2: [34, 44] },
        ball: { kind: "pass", fromActorId: "z_c", toActorId: "z_e", startFrac: 0.16, endFrac: 0.8, curveOffsetY: -1 },
        drawings: [
          { kind: "run", from: [26, 20], to: [29, 14], label: "Três zagueiros abrem" },
          { kind: "pass", from: [23, 34], to: [29, 14] },
        ],
        zone: [22, 10, 14, 48, "SEPARAÇÃO DOS ATACANTES"],
      },
      {
        move: { xhaka: [39, 23], palacios: [44, 38], r_m1: [45, 24] },
        ball: { kind: "pass", fromActorId: "z_e", toActorId: "xhaka", startFrac: 0.18, endFrac: 0.82, curveOffsetY: 0 },
        drawings: [
          { kind: "run", from: [41, 27], to: [39, 23], label: "Apoio e diagonal" },
          { kind: "pass", from: [29, 14], to: [39, 23] },
        ],
        zone: [34, 18, 16, 24, "DUPLA DE VOLANTES"],
      },
      {
        move: { wirtz: [54, 23], r_m1: [44, 23], xhaka: [41, 24] },
        ball: { kind: "pass", fromActorId: "xhaka", toActorId: "wirtz", startFrac: 0.2, endFrac: 0.84, curveOffsetY: -1 },
        drawings: [
          { kind: "run", from: [60, 22], to: [54, 23], label: "Wirtz atrás do meia rival" },
          { kind: "pass", from: [41, 24], to: [54, 23] },
        ],
        zone: [48, 17, 15, 13, "COSTAS DO MEIA QUE SALTOU"],
      },
      {
        move: { palacios: [50, 34], wirtz: [59, 27], r_m2: [55, 38] },
        ball: { kind: "pass", fromActorId: "wirtz", toActorId: "palacios", startFrac: 0.16, endFrac: 0.82, curveOffsetY: 1 },
        drawings: [
          { kind: "pass", from: [54, 23], to: [50, 34], label: "Tabela libera corredor interior" },
          { kind: "run", from: [54, 23], to: [59, 27], label: "Recebe de frente" },
        ],
        zone: [47, 22, 18, 17, "SAÍDA LIMPA NO CORREDOR"],
      },
    ],
  }),

  // 20. PSG de Luis Enrique — Trocar para desorganizar
  buildPlaybookScene({
    slug: "psg-enrique",
    isReducedClip: true,
    scopeNote: "Recorte da jogada · permuta da frente antes do reinício rival",
    contextSummary:
      "Dembélé recua à frente do volante, o ponta invade o centro e o lateral ocupa a largura até a disputa provocar o recuo rival ao goleiro.",
    actors: [
      { id: "lat", side: "home", number: "25", label: "N. Mendes", pos: [52, 11] },
      { id: "m1", side: "home", number: "17", label: "Vitinha", pos: [55, 34] },
      { id: "pe", side: "home", number: "29", label: "Barcola", pos: [70, 11] },
      { id: "dembele", side: "home", number: "10", label: "Dembélé", pos: [77, 34] },
      { id: "pd", side: "home", number: "14", label: "Doué", pos: [71, 56] },
      { id: "r_vol", side: "away", number: "6", pos: [69, 34] },
      { id: "r_ld", side: "away", number: "2", pos: [75, 14] },
      { id: "r_z1", side: "away", number: "4", pos: [83, 29] },
      { id: "r_gk", side: "away", number: "1", role: "gk", pos: [97, 34] },
    ],
    steps: [
      {
        move: { dembele: [66, 35], r_vol: [70, 35] },
        ball: { kind: "pass", fromActorId: "m1", toActorId: "dembele", startFrac: 0.18, endFrac: 0.82, curveOffsetY: 0 },
        drawings: [
          { kind: "run", from: [77, 34], to: [66, 35], label: "Centroavante recua" },
          { kind: "pass", from: [55, 34], to: [66, 35] },
        ],
        zone: [61, 29, 14, 13, "APOIO À FRENTE DO VOLANTE"],
      },
      {
        move: { pe: [78, 28], r_z1: [82, 28] },
        ball: { kind: "carry", carrierId: "dembele" },
        drawings: [
          { kind: "run", from: [70, 11], to: [78, 28], curveOffsetY: 2, label: "Ponta invade o meio" },
        ],
        zone: [71, 21, 14, 15, "PERMUTA PELO CENTRO"],
      },
      {
        move: { lat: [69, 9], r_ld: [74, 11] },
        ball: { kind: "carry", carrierId: "dembele" },
        drawings: [
          { kind: "run", from: [52, 11], to: [69, 9], label: "Lateral assume largura" },
          { kind: "pressure", from: [75, 14], to: [74, 11] },
        ],
        zone: [64, 5, 15, 11, "LARGURA PRESERVADA"],
      },
      {
        move: { r_z1: [83, 30], dembele: [74, 34], r_gk: [96, 34] },
        ball: { kind: "interception", fromActorId: "dembele", interceptorId: "r_gk", startFrac: 0.14, endFrac: 0.86, curveOffsetY: 0 },
        drawings: [
          { kind: "pass", from: [66, 35], to: [96, 34], label: "Disputa força reinício no goleiro" },
          { kind: "pressure", from: [66, 35], to: [74, 34], label: "Prepara pressão dirigida" },
        ],
        zone: [82, 25, 18, 18, "REINÍCIO SOB PRESSÃO"],
      },
    ],
  }),
];
