import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { GingaMark } from "@/design-system";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[70dvh] w-full max-w-[var(--container-md)] flex-col items-center justify-center px-4 py-16 text-center">
      <div className="mb-5 flex h-16 w-20 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
        <GingaMark size={44} className="text-[var(--color-primary)]" />
      </div>
      <span className="font-mono text-xs uppercase tracking-[var(--tracking-widest)] text-[var(--color-primary-text)]">
        Erro 404 · Fora das quatro linhas
      </span>
      <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-text-primary)]">
        Esta página não faz parte do jogo.
      </h1>
      <p className="mt-3 max-w-md text-sm sm:text-base text-[var(--color-text-secondary)] leading-relaxed">
        O endereço acessado não existe ou está indisponível neste ambiente. Volte para o início ou
        acesse diretamente um dos módulos do GINGA.
      </p>

      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-[var(--radius-md)] bg-[var(--color-primary)] text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Voltar ao Início</span>
        </Link>
        <Link
          href="/competicoes"
          className="inline-flex items-center min-h-[44px] px-4 rounded-[var(--radius-md)] bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] text-sm font-medium text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)]"
        >
          Competições
        </Link>
        <Link
          href="/vision"
          className="inline-flex items-center min-h-[44px] px-4 rounded-[var(--radius-md)] bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] text-sm font-medium text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)]"
        >
          Vision
        </Link>
        <Link
          href="/playbook"
          className="inline-flex items-center min-h-[44px] px-4 rounded-[var(--radius-md)] bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] text-sm font-medium text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)]"
        >
          Playbook
        </Link>
      </div>
    </div>
  );
}
