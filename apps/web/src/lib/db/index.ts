import { getServerEnv } from "../env";

export interface PersistenceAvailability {
  configured: boolean;
  provider: "neon-postgres" | "local-memory";
  reason: string;
}

/**
 * Verifica disponibilidade da persistência externa sem exigir DATABASE_URL em desenvolvimento local.
 */
export function getPersistenceAvailability(): PersistenceAvailability {
  const env = getServerEnv();
  if (env.DATABASE_URL.length > 0) {
    return {
      configured: true,
      provider: "neon-postgres",
      reason: "DATABASE_URL detectada para persistência PostgreSQL/Neon.",
    };
  }
  return {
    configured: false,
    provider: "local-memory",
    reason:
      "DATABASE_URL não configurada; aplicação opera normalmente em modo local sem serviços externos.",
  };
}

export * from "./schema";
