"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Compass, Film, History, Trash2, Trophy } from "lucide-react";
import { Badge, Button } from "@/design-system";
import {
  clearRecentActivities,
  readRecentActivities,
  type ActivityModule,
  type RecentActivity,
} from "@/lib/continuity";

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

/**
 * Seção contextual de continuidade:
 * - Oculta integralmente quando não há atividades legítimas salvas pelo usuário.
 * - Lê storage somente após hidratação para evitar mismatch SSR/CSR.
 */
export function RecentActivitySection() {
  const [activities, setActivities] = React.useState<RecentActivity[]>([]);

  React.useEffect(() => {
    setActivities(readRecentActivities());
  }, []);

  if (activities.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="recent-activity-heading"
      className="mx-auto w-full max-w-[var(--container-xl)] px-4 sm:px-6 lg:px-8"
    >
      <div className="border-t border-[var(--color-border-subtle)] pt-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History
              className="h-4 w-4 text-[var(--color-primary-text)]"
              aria-hidden="true"
            />
            <h2
              id="recent-activity-heading"
              className="font-mono text-xs uppercase tracking-[var(--tracking-widest)] text-[var(--color-text-secondary)]"
            >
              Retomar de onde você parou
            </h2>
          </div>
          <Button
            size="sm"
            variant="ghost"
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={() => {
              clearRecentActivities();
              setActivities([]);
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
                href={item.href}
                className="group flex items-center justify-between gap-4 rounded-[var(--radius-lg)] bg-[var(--color-bg-surface)] px-4 py-3.5 border border-[var(--color-border-subtle)] transition-[border-color,background-color,transform] duration-[var(--duration-micro)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-bg-surface-elevated)] active:scale-[0.99]"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-[var(--tracking-wide)] text-[var(--color-text-muted)]">
                        {meta.label} · {formatRelativePtBr(item.updatedAtIso)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-sm font-semibold text-[var(--color-text-primary)]">
                      {item.title}
                    </p>
                    {item.subtitle && (
                      <p className="truncate text-xs text-[var(--color-text-secondary)]">
                        {item.subtitle}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge tone="neutral">{item.statusLabel}</Badge>
                  <ArrowUpRight
                    className="h-4 w-4 text-[var(--color-text-muted)] transition-transform duration-[var(--duration-micro)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--color-text-primary)]"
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
