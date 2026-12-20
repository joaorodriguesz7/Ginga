import { pgTable, text, timestamp, uuid, jsonb } from "drizzle-orm/pg-core";

/**
 * Esquema inicial mínimo e desacoplado de persistência PostgreSQL/Neon (Drizzle ORM).
 * Na Fase 1, nenhuma conexão ativa ou credencial externa é obrigatória para executar a aplicação.
 * Vídeos do usuário nunca são armazenados neste banco — apenas metadados e contratos leves.
 */
export const tacticalMomentsTable = pgTable("tactical_moments", {
  id: uuid("id").defaultRandom().primaryKey(),
  clipId: text("clip_id").notNull(),
  cameraShotId: text("camera_shot_id").notNull(),
  contractVersion: text("contract_version").notNull(),
  payload: jsonb("payload").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const simulationScenariosTable = pgTable("simulation_scenarios", {
  id: uuid("id").defaultRandom().primaryKey(),
  baseMomentId: text("base_moment_id").notNull(),
  title: text("title").notNull(),
  contractVersion: text("contract_version").notNull(),
  payload: jsonb("payload").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
