import { z } from "zod";

export const COMPETICOES_CONTRACT_VERSION = "1.0.0" as const;

export const PeladaFormatSchema = z.enum(["5+1", "6+1"]);
export type PeladaFormat = z.infer<typeof PeladaFormatSchema>;

export const ContinuityModeSchema = z.enum([
  "winner_stays",
  "balanced_rotation",
]);
export type ContinuityMode = z.infer<typeof ContinuityModeSchema>;

export const PlayerStatsSchema = z.object({
  matchesPlayed: z.number().int().min(0).default(0),
  playTimeMs: z.number().min(0).default(0),
  waitTimeMs: z.number().min(0).default(0),
  consecutiveMatches: z.number().int().min(0).default(0),
  loansCount: z.number().int().min(0).default(0),
  goalkeeperTimeMs: z.number().min(0).default(0),
  lastPlayedMatchIndex: z.number().int().nullable().default(null),
});
export type PlayerStats = z.infer<typeof PlayerStatsSchema>;

export const PeladaPlayerSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(60),
  isFixedGoalkeeper: z.boolean().default(false),
  canPlayGoalkeeper: z.boolean().default(false),
  available: z.boolean().default(true),
  joinedAtMs: z.number().min(0),
  leftAtMs: z.number().min(0).nullable().default(null),
  stats: PlayerStatsSchema.default({
    matchesPlayed: 0,
    playTimeMs: 0,
    waitTimeMs: 0,
    consecutiveMatches: 0,
    loansCount: 0,
    goalkeeperTimeMs: 0,
    lastPlayedMatchIndex: null,
  }),
});
export type PeladaPlayer = z.infer<typeof PeladaPlayerSchema>;

export const PeladaTeamSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(40),
  shortCode: z.string().trim().min(1).max(6),
  colorHex: z.string().min(4).max(16),
  playerIds: z.array(z.string().min(1)),
  goalkeeperId: z.string().min(1).nullable().default(null),
  wins: z.number().int().min(0).default(0),
  draws: z.number().int().min(0).default(0),
  losses: z.number().int().min(0).default(0),
  goalsFor: z.number().int().min(0).default(0),
  goalsAgainst: z.number().int().min(0).default(0),
});
export type PeladaTeam = z.infer<typeof PeladaTeamSchema>;

export const TemporaryLoanSchema = z.object({
  id: z.string().min(1),
  playerId: z.string().min(1),
  fromTeamId: z.string().min(1).nullable(),
  toTeamId: z.string().min(1),
  role: z.enum(["outfield", "goalkeeper"]),
  matchId: z.string().min(1),
  startedAtMs: z.number().min(0),
  endedAtMs: z.number().min(0).nullable().default(null),
});
export type TemporaryLoan = z.infer<typeof TemporaryLoanSchema>;

export const GoalkeeperAssignmentSchema = z.object({
  teamId: z.string().min(1),
  playerId: z.string().min(1).nullable(),
  source: z.enum(["fixed", "volunteer", "loan", "rotation", "manual", "unassigned"]),
  confirmedByOrganizer: z.boolean().default(false),
});
export type GoalkeeperAssignment = z.infer<typeof GoalkeeperAssignmentSchema>;

export const MatchEventSchema = z.object({
  id: z.string().min(1),
  type: z.enum([
    "start",
    "goal",
    "undo_goal",
    "score_correction",
    "pause",
    "resume",
    "end",
  ]),
  teamId: z.string().min(1).nullable().default(null),
  delta: z.number().int().default(0),
  timestampMs: z.number().min(0),
});
export type MatchEvent = z.infer<typeof MatchEventSchema>;

export const MatchTimerStateSchema = z.object({
  status: z.enum(["idle", "running", "paused", "ended"]),
  startedAtMs: z.number().min(0).nullable().default(null),
  lastResumedAtMs: z.number().min(0).nullable().default(null),
  accumulatedMs: z.number().min(0).default(0),
  endedAtMs: z.number().min(0).nullable().default(null),
});
export type MatchTimerState = z.infer<typeof MatchTimerStateSchema>;

export const PeladaMatchSchema = z.object({
  id: z.string().min(1),
  index: z.number().int().min(1),
  status: z.enum(["pending", "live", "finished"]),
  homeTeamId: z.string().min(1),
  awayTeamId: z.string().min(1),
  homeLineupIds: z.array(z.string().min(1)),
  awayLineupIds: z.array(z.string().min(1)),
  homeGoalkeeper: GoalkeeperAssignmentSchema,
  awayGoalkeeper: GoalkeeperAssignmentSchema,
  homeScore: z.number().int().min(0).default(0),
  awayScore: z.number().int().min(0).default(0),
  loans: z.array(TemporaryLoanSchema).default([]),
  timer: MatchTimerStateSchema,
  events: z.array(MatchEventSchema).default([]),
  winnerTeamId: z.string().min(1).nullable().default(null),
  isDraw: z.boolean().default(false),
  stayingTeamId: z.string().min(1).nullable().default(null),
  durationMs: z.number().min(0).default(0),
  finishedAtMs: z.number().min(0).nullable().default(null),
});
export type PeladaMatch = z.infer<typeof PeladaMatchSchema>;

export const RotationSubstitutionSchema = z.object({
  inPlayerId: z.string().min(1),
  outPlayerId: z.string().min(1),
  teamId: z.string().min(1),
  isGoalkeeper: z.boolean().default(false),
});
export type RotationSubstitution = z.infer<typeof RotationSubstitutionSchema>;

export const PlannedLoanSchema = z.object({
  playerId: z.string().min(1),
  fromTeamId: z.string().min(1).nullable(),
  toTeamId: z.string().min(1),
  role: z.enum(["outfield", "goalkeeper"]),
});
export type PlannedLoan = z.infer<typeof PlannedLoanSchema>;

export const RotationPlanSchema = z.object({
  homeTeamId: z.string().min(1),
  awayTeamId: z.string().min(1),
  stayingTeamId: z.string().min(1).nullable(),
  homeLineupIds: z.array(z.string().min(1)),
  awayLineupIds: z.array(z.string().min(1)),
  homeGoalkeeper: GoalkeeperAssignmentSchema,
  awayGoalkeeper: GoalkeeperAssignmentSchema,
  substitutions: z.array(RotationSubstitutionSchema).default([]),
  plannedLoans: z.array(PlannedLoanSchema).default([]),
  waitingQueueIds: z.array(z.string().min(1)).default([]),
  summaryLines: z.array(z.string()).default([]),
  requiresTieBreak: z.boolean().default(false),
  tieBreakCandidateTeamIds: z.array(z.string().min(1)).default([]),
});
export type RotationPlan = z.infer<typeof RotationPlanSchema>;

export const PeladaSessionStatusSchema = z.enum([
  "setup",
  "ready",
  "live",
  "between_matches",
  "finished",
]);
export type PeladaSessionStatus = z.infer<typeof PeladaSessionStatusSchema>;

export const PeladaSessionSchema = z.object({
  schemaVersion: z.literal(COMPETICOES_CONTRACT_VERSION),
  id: z.string().min(1),
  name: z.string().trim().min(1).max(80),
  createdAtIso: z.string().datetime(),
  updatedAtIso: z.string().datetime(),
  finishedAtIso: z.string().datetime().nullable().default(null),
  format: PeladaFormatSchema,
  continuityMode: ContinuityModeSchema.default("winner_stays"),
  durationLimitMin: z.number().int().min(1).max(90).nullable().default(10),
  goalLimit: z.number().int().min(1).max(30).nullable().default(null),
  status: PeladaSessionStatusSchema.default("setup"),
  players: z.array(PeladaPlayerSchema).default([]),
  teams: z.array(PeladaTeamSchema).default([]),
  /** Ordem dos times/equipes na rotação (índices 0 e 1 jogam; índice 2+ aguardam) */
  teamQueueIds: z.array(z.string().min(1)).default([]),
  /** Jogadores fora de qualquer time fixo aguardando substituição ou formação */
  waitingQueueIds: z.array(z.string().min(1)).default([]),
  activeMatch: PeladaMatchSchema.nullable().default(null),
  nextRotation: RotationPlanSchema.nullable().default(null),
  completedMatches: z.array(PeladaMatchSchema).default([]),
  loanHistory: z.array(TemporaryLoanSchema).default([]),
  revision: z.number().int().min(0).default(0),
});
export type PeladaSession = z.infer<typeof PeladaSessionSchema>;
