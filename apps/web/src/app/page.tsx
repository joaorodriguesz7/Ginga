import Link from "next/link";
import { ArrowUpRight, Compass, Film, ShieldCheck, Trophy } from "lucide-react";
import { Badge, GingaLogo, Surface } from "@/design-system";
import { isDesignLabEnabled } from "@/lib/env";

const PILLARS = [
  {
    code: "01",
    name: "GINGA Competições",
    tag: "MOBILE-FIRST · VÁRZEA",
    description:
      "Organização rápida de peladas à beira do campo: sorteio 5+1 e 6+1, grupos de 15/16/17 jogadores, reservas, empréstimos temporários, rodízio justo e placar operável com uma mão.",
    phase: "Fase 3",
    Icon: Trophy,
  },
  {
    code: "02",
    name: "GINGA Vision",
    tag: "PROFISSIONAL · ASSISTIDO",
    description:
      "Central tática em três modos integrados: análise sobre vídeo local com ferramentas manuais sempre ativas, reconstrução 3D assistida por momento calibrado e simulação independente.",
    phase: "Fases 5–6",
    Icon: Film,
  },
  {
    code: "03",
    name: "GINGA Playbook",
    tag: "EXCLUSIVAMENTE 2D",
    description:
      "Biblioteca interativa de 20 filosofias históricas do futebol com prancheta 2D, animações controláveis e explicações didáticas de ocupação de espaços e transições.",
    phase: "Fase 4",
    Icon: Compass,
  },
] as const;

export default function HomePage() {
  const showDesignLab = isDesignLabEnabled();

  return (
    <div className="min-h-dvh bg-[var(--color-bg-canvas)] text-[var(--color-text-primary)]">
      {/* Fundo sutil de linhas de campo em baixíssima opacidade — assinatura editorial sem poluição */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #64748B 1px, transparent 1px), linear-gradient(to bottom, #64748B 1px, transparent 1px)",
          backgroundSize: "72px 72px",
        }}
      />

      <header className="relative z-10 border-b border-[var(--color-border-subtle)]">
        <div className="mx-auto flex max-w-[var(--container-lg)] items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <GingaLogo size="sm" />
          <div className="flex items-center gap-2">
            <Badge tone="primary" dot>
              FASE 1 · FUNDAÇÃO
            </Badge>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex max-w-[var(--container-lg)] flex-col gap-12 px-4 py-12 sm:px-6 sm:py-16">
        <section className="flex flex-col items-start gap-6 max-w-3xl">
          <Badge tone="accent">DEEP CARBON & TELEMETRY BLUE · R$ 0</Badge>

          <h1 className="text-4xl sm:text-5xl font-bold leading-[1.08] tracking-tight text-[var(--color-text-primary)]">
            Da várzea à prancheta: inteligência para quem vive o jogo.
          </h1>

          <p className="text-base sm:text-lg text-[var(--color-text-secondary)] leading-relaxed max-w-2xl">
            Plataforma brasileira de tecnologia esportiva dedicada ao futebol. Esta fundação
            consolida a arquitetura modular, a identidade visual oficial, o Design System, a
            linguagem de movimento e as 10 políticas verificadas de integridade do GINGA Vision.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {showDesignLab && (
              <Link
                href="/dev/design-system"
                className="inline-flex items-center gap-2 min-h-[48px] px-5 rounded-[var(--radius-md)] bg-[var(--color-primary)] text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] transition-[background-color,transform] duration-[var(--duration-instant)] active:scale-[0.98] shadow-[0_6px_18px_rgba(47,107,255,0.28)]"
              >
                <span>Abrir GINGA Design Lab</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
            <span className="inline-flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-4 min-h-[48px] text-xs font-mono text-[var(--color-text-secondary)]">
              <ShieldCheck className="h-4 w-4 text-[var(--color-success)] shrink-0" aria-hidden="true" />
              <span>Fase 0 preservada · WebGL e motor Python isolados</span>
            </span>
          </div>
        </section>

        <section aria-labelledby="pillars-heading" className="flex flex-col gap-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2
              id="pillars-heading"
              className="font-mono text-xs uppercase tracking-[var(--tracking-widest)] text-[var(--color-text-muted)]"
            >
              Os Três Pilares do Produto
            </h2>
            <span className="font-mono text-xs text-[var(--color-text-muted)]">
              Desacoplados por domínio
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {PILLARS.map(({ code, name, tag, description, phase, Icon }) => (
              <Surface
                key={code}
                elevation="surface"
                padding="lg"
                interactive
                className="flex flex-col justify-between gap-6"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-primary-soft)] border border-[var(--color-primary-border)] text-[var(--color-primary)]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs text-[var(--color-text-muted)]">
                      {code} · {phase}
                    </span>
                  </div>
                  <div>
                    <span className="font-mono text-[10px] tracking-[var(--tracking-widest)] text-[var(--color-accent)]">
                      {tag}
                    </span>
                    <h3 className="mt-1 text-lg font-semibold text-[var(--color-text-primary)]">
                      {name}
                    </h3>
                  </div>
                  <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
                    {description}
                  </p>
                </div>
              </Surface>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
