"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Compass, Film, History, Trash2, Trophy } from "lucide-react";
import { Badge, Button } from "@/design-system";
import {
  clearRecentActivities,
  getResumeActivityHref,
  readRecentActivities,
  type ActivityModule,
  type RecentActivity,
} from "@/lib/continuity";
import { cn } from "@/lib/cn";

const MODULE_META: Record<
  ActivityModule,
  { label: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  competicoes: { label: "Competições", Icon: Trophy },
  vision: { label: "Vision", Icon: Film },
  playbook: { label: "Playbook", Icon: Compass },
};

function formatRelativePtBr(iso: string): string {
  const diffMin = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (diffMin < 1) return "agora há pouco";
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `há ${diffHours} h`;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
  }).format(new Date(iso));
}

export interface RecentActivitySectionProps {
  surfaceVariant?: "default" | "cover-dark";
  onCleared?: () => void;
}

/**
 * Seção contextual de continuidade:
 * - Oculta integralmente quando não há atividades legítimas salvas pelo usuário.
 * - Lê storage somente após hidratação para evitar mismatch SSR/CSR.
 */
export function RecentActivitySection({
  surfaceVariant = "default",
  onCleared,
}: RecentActivitySectionProps = {}) {
  const [activities, setActivities] = React.useState<RecentActivity[]>([]);

  React.useEffect(() => {
    setActivities(readRecentActivities());
  }, []);

  if (activities.length === 0) {
    return null;
  }

  const isCoverDark = surfaceVariant === "cover-dark";

  return (
    <section
      aria-labelledby="recent-activity-heading"
      className={cn(
        "mx-auto w-full px-4 sm:px-6 lg:px-8",
        isCoverDark
          ? "max-w-[1680px] px-[clamp(20px,3.8vw,56px)] pb-12"
          : "max-w-[var(--container-xl)]"
      )}
    >
      <div
        className={cn(
          "pt-8",
          isCoverDark
            ? "border-t border-[rgba(244,241,232,0.12)]"
            : "border-t border-[var(--color-border-subtle)]"
        )}
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History
              className={cn(
                "h-4 w-4",
                isCoverDark ? "text-[#F1CC5A]" : "text-[var(--color-primary-text)]"
              )}
              aria-hidden="true"
            />
            <h2
              id="recent-activity-heading"
              className={cn(
                "font-mono text-xs uppercase tracking-[var(--tracking-widest)]",
                isCoverDark
                  ? "text-[rgba(244,241,232,0.78)]"
                  : "text-[var(--color-text-secondary)]"
              )}
            >
              Retomar de onde você parou
            </h2>
          </div>
          <Button
            size="sm"
            variant="ghost"
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            className={
              isCoverDark
                ? "text-[rgba(244,241,232,0.78)] hover:bg-[rgba(244,241,232,0.08)] hover:text-[#F4F1E8]"
                : undefined
            }
            onClick={() => {
              clearRecentActivities();
              setActivities([]);
              onCleared?.();
            }}
          >
            Limpar registros locais
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {activities.map((item) => {
            const meta = MODULE_META[item.module];
            const Icon = meta.Icon;
            return (
              <Link
                key={item.id}
                href={getResumeActivityHref(item)}
                className={cn(
                  "group flex items-center justify-between gap-4 rounded-[var(--radius-lg)] px-4 py-3.5 border transition-[border-color,background-color,transform] duration-[var(--duration-micro)] active:scale-[0.99]",
                  isCoverDark
                    ? "bg-[rgba(244,241,232,0.045)] border-[rgba(244,241,232,0.14)] hover:border-[rgba(244,241,232,0.34)] hover:bg-[rgba(244,241,232,0.085)]"
                    : "bg-[var(--color-bg-surface)] border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-bg-surface-elevated)]"
                )}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className={cn(
                      "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)]",
                      isCoverDark
                        ? "bg-[rgba(241,204,90,0.14)] text-[#F1CC5A]"
                        : "bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]"
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "font-mono text-[10px] uppercase tracking-[var(--tracking-wide)]",
                          isCoverDark
                            ? "text-[rgba(244,241,232,0.68)]"
                            : "text-[var(--color-text-muted)]"
                        )}
                      >
                        {meta.label} · {formatRelativePtBr(item.updatedAtIso)}
                      </span>
                    </div>
                    <p
                      className={cn(
                        "mt-0.5 truncate text-sm font-semibold",
                        isCoverDark
                          ? "text-[#F4F1E8]"
                          : "text-[var(--color-text-primary)]"
                      )}
                    >
                      {item.title}
                    </p>
                    {item.subtitle && (
                      <p
                        className={cn(
                          "truncate text-xs",
                          isCoverDark
                            ? "text-[rgba(244,241,232,0.74)]"
                            : "text-[var(--color-text-secondary)]"
                        )}
                      >
                        {item.subtitle}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge
                    tone="neutral"
                    className={
                      isCoverDark
                        ? "bg-[rgba(244,241,232,0.09)] border-[rgba(244,241,232,0.18)] text-[#F4F1E8]"
                        : undefined
                    }
                  >
                    {item.statusLabel}
                  </Badge>
                  <ArrowUpRight
                    className={cn(
                      "h-4 w-4 transition-transform duration-[var(--duration-micro)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5",
                      isCoverDark
                        ? "text-[rgba(244,241,232,0.68)] group-hover:text-[#F4F1E8]"
                        : "text-[var(--color-text-muted)] group-hover:text-[var(--color-text-primary)]"
                    )}
                    aria-hidden="true"
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
