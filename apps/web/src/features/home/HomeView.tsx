import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";
import { RecentActivitySection } from "@/components/shell/RecentActivitySection";
import { PillarsShowcase } from "./PillarsShowcase";
import { TacticalHero } from "./TacticalHero";

export function HomeView() {
  return (
    <div className="relative flex flex-col gap-16 sm:gap-24 overflow-x-clip">
      {/* Assinatura geométrica sutil de círculo central no fundo editorial */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-[-18%] h-[520px] w-[520px] rounded-full border border-[rgba(100,116,139,0.12)] sm:h-[680px] sm:w-[680px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-40 right-[-4%] h-px w-[48vw] bg-gradient-to-l from-transparent via-[rgba(100,116,139,0.16)] to-transparent"
      />

      {/* Hero Principal Assimétrico */}
      <section className="relative mx-auto w-full max-w-[var(--container-xl)] px-4 pt-8 sm:px-6 sm:pt-12 lg:px-8 lg:pt-16">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-8">
          {/* Esquerda: Tipografia monumental e ações diretas */}
          <div className="lg:col-span-5 flex flex-col items-start gap-6">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[var(--tracking-widest)] text-[var(--color-primary-text)]">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)]"
              />
              <span>Centro brasileiro de inteligência esportiva</span>
            </div>

            <div className="flex flex-col gap-3">
              <h1 className="font-display text-[clamp(2.5rem,5.4vw,4.35rem)] font-bold leading-[0.98] tracking-[-0.035em] text-[var(--color-text-primary)]">
                Da várzea à prancheta.
              </h1>
              <p className="text-lg sm:text-xl font-medium text-[var(--color-text-secondary)] leading-snug max-w-md">
                Inteligência para quem vive o jogo.
              </p>
            </div>

            <p className="text-sm sm:text-base text-[var(--color-text-secondary)] leading-relaxed max-w-md">
              Organize peladas com rapidez à beira do campo, analise lances profissionais com rigor
              espacial e estude filosofias táticas em 2D.
            </p>

            {/* CTAs honestos — mobile-first com áreas de toque >= 48px */}
            <div className="flex w-full sm:w-auto flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <Link
                href="/competicoes"
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 rounded-[var(--radius-md)] bg-[var(--color-primary)] text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] active:bg-[var(--color-primary-pressed)] transition-[background-color,transform] duration-[var(--duration-instant)] active:scale-[0.98] shadow-[0_1px_0_rgba(255,255,255,0.18)_inset,0_10px_28px_rgba(47,107,255,0.32)]"
              >
                <span>Abrir Competições</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>

              <Link
                href="/playbook"
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-[var(--radius-md)] bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] text-sm font-semibold text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-bg-surface-elevated)] transition-[background-color,border-color,transform] duration-[var(--duration-instant)] active:scale-[0.98]"
              >
                <Compass className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
                <span>Abrir Playbook</span>
              </Link>
            </div>
          </div>

          {/* Direita: Campo tático interativo integrado à composição */}
          <div className="lg:col-span-7 lg:-mr-4 xl:-mr-8">
            <TacticalHero />
          </div>
        </div>
      </section>

      {/* Continuidade contextual (oculta automaticamente quando não há registros reais do usuário) */}
      <RecentActivitySection />

      {/* Acesso assimétrico aos três pilares */}
      <PillarsShowcase />
    </div>
  );
}
