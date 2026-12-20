import { z } from "zod";

export const RECENT_ACTIVITIES_STORAGE_KEY = "ginga.recent-activities.v1";

export const ActivityModuleSchema = z.enum(["competicoes", "vision", "playbook"]);
export type ActivityModule = z.infer<typeof ActivityModuleSchema>;

const ALLOWED_HREF_PREFIXES = ["/competicoes", "/vision", "/playbook"] as const;

export const RecentActivitySchema = z.object({
  id: z.string().min(1).max(80),
  module: ActivityModuleSchema,
  title: z.string().min(1).max(120),
  subtitle: z.string().max(160).optional(),
  updatedAtIso: z.string().datetime(),
  href: z
    .string()
    .refine(
      (val) =>
        ALLOWED_HREF_PREFIXES.some(
          (prefix) => val === prefix || val.startsWith(`${prefix}/`)
        ) && !val.startsWith("blob:") && !val.startsWith("data:"),
      { message: "Destino de continuidade deve ser uma rota interna válida." }
    ),
  statusLabel: z.string().min(1).max(40),
});

export type RecentActivity = z.infer<typeof RecentActivitySchema>;

const RecentActivityListSchema = z.array(RecentActivitySchema).max(6);

/**
 * Lê atividades recentes válidas do localStorage sem nunca inventar histórico
 * e recuperando com segurança caso o storage esteja indisponível ou corrompido.
 */
export function readRecentActivities(): RecentActivity[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_ACTIVITIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    const result = RecentActivityListSchema.safeParse(parsed);
    if (!result.success) {
      window.localStorage.removeItem(RECENT_ACTIVITIES_STORAGE_KEY);
      return [];
    }
    return [...result.data].sort(
      (a, b) => Date.parse(b.updatedAtIso) - Date.parse(a.updatedAtIso)
    );
  } catch {
    return [];
  }
}

/**
 * Salva ou atualiza uma atividade legítima iniciada pelo usuário.
 * Nunca persiste vídeos, blobs ou URLs temporárias.
 */
export function saveRecentActivity(activity: RecentActivity): boolean {
  if (typeof window === "undefined") return false;
  const validated = RecentActivitySchema.safeParse(activity);
  if (!validated.success) return false;
  try {
    const existing = readRecentActivities().filter(
      (item) => item.id !== validated.data.id
    );
    const next = [validated.data, ...existing].slice(0, 6);
    window.localStorage.setItem(
      RECENT_ACTIVITIES_STORAGE_KEY,
      JSON.stringify(next)
    );
    return true;
  } catch {
    return false;
  }
}

export function clearRecentActivities(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(RECENT_ACTIVITIES_STORAGE_KEY);
  } catch {
    // storage indisponível; segue normalmente
  }
}
