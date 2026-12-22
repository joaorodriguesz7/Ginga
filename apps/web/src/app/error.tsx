"use client";

import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/design-system";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div
      role="alert"
      className="mx-auto flex min-h-[65dvh] w-full max-w-[var(--container-sm)] flex-col items-center justify-center px-4 py-16 text-center"
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[var(--color-error-border)] bg-[var(--color-error-soft)] text-[var(--color-error)]">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--color-text-primary)]">
        Algo saiu do esperado.
      </h1>
      <p className="mt-2 max-w-md text-sm text-[var(--color-text-secondary)] leading-relaxed">
        Não foi possível concluir a exibição desta tela agora. Você pode tentar carregar novamente
        ou voltar ao início.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Button
          variant="primary"
          size="md"
          leftIcon={<RotateCcw className="h-4 w-4" />}
          onClick={() => reset()}
        >
          Tentar novamente
        </Button>
        <Link
          href="/"
          className="inline-flex items-center min-h-[44px] px-4 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] text-sm font-medium text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)]"
        >
          Ir para o Início
        </Link>
      </div>
    </div>
  );
}
