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
      (val) => {
        if (
          val.includes("blob:") ||
          val.includes("data:") ||
          val.includes("..")
        ) {
          return false;
        }
        const pathOnly = val.split(/[?#]/)[0] ?? "";
        return ALLOWED_HREF_PREFIXES.some(
          (prefix) => pathOnly === prefix || pathOnly.startsWith(`${prefix}/`)
        );
      },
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

/**
 * Seleciona a atividade prioritária de retomada pelos contratos públicos:
 * 1. Sessão ativa da pelada (Competições) tem prioridade absoluta.
 * 2. Caso contrário, a atividade válida mais recente (Playbook ou Vision).
 */
export function getPrimaryResumeActivity(
  activities: readonly RecentActivity[] = readRecentActivities()
): RecentActivity | null {
  if (activities.length === 0) return null;

  const activePelada = activities.find(
    (item) =>
      item.module === "competicoes" &&
      (item.id === "competicoes-active-session" ||
        item.statusLabel === "Ao vivo" ||
        item.statusLabel === "Entre jogos")
  );
  if (activePelada) return activePelada;

  return activities[0] ?? null;
}

/**
 * Resolve o destino real de retomada preservando o pedido de reseleção de vídeo
 * no Vision e abrindo diretamente a sessão ativa em Competições.
 */
export function getResumeActivityHref(activity: RecentActivity): string {
  if (
    activity.module === "competicoes" &&
    activity.id === "competicoes-active-session" &&
    activity.href === "/competicoes"
  ) {
    return "/competicoes?retomar=1";
  }
  return activity.href;
}

/**
 * Nome acessível específico para o link "Retomar" na barra e na seção final.
 */
export function getResumeAccessibleLabel(activity: RecentActivity): string {
  if (activity.module === "competicoes") {
    return `Retomar pelada ativa: ${activity.title} (${activity.statusLabel})`;
  }
  if (activity.module === "vision") {
    return `Retomar análise no Vision: ${activity.title} (reabrir vídeo local)`;
  }
  return `Retomar estudo no Playbook: ${activity.title}`;
}
