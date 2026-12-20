import { z } from "zod";

const ALLOWED_LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);

const ServerEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().trim().optional().default(""),
  GINGA_VISION_ENGINE_URL: z
    .string()
    .url()
    .refine(
      (raw) => {
        try {
          const parsed = new URL(raw);
          return (
            parsed.protocol === "http:" &&
            ALLOWED_LOOPBACK_HOSTS.has(parsed.hostname)
          );
        } catch {
          return false;
        }
      },
      {
        message:
          "GINGA_VISION_ENGINE_URL deve apontar exclusivamente para loopback local (http://127.0.0.1 ou http://localhost).",
      }
    )
    .optional()
    .default("http://127.0.0.1:8787"),
});

export type ServerEnv = z.infer<typeof ServerEnvSchema>;

/**
 * Valida variáveis de ambiente com defaults seguros para execução local
 * sem dependência de credenciais externas ou serviços pagos.
 */
export function getServerEnv(): ServerEnv {
  return ServerEnvSchema.parse({
    NODE_ENV: process.env.NODE_ENV,
    DATABASE_URL: process.env.DATABASE_URL,
    GINGA_VISION_ENGINE_URL: process.env.GINGA_VISION_ENGINE_URL || undefined,
  });
}

export function isDesignLabEnabled(): boolean {
  return process.env.NODE_ENV !== "production";
}
