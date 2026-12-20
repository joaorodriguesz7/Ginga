import * as React from "react";
import type { Metadata } from "next";
import { LoadingState } from "@/design-system";
import { PlaybookCatalogView } from "@/features/playbook/PlaybookCatalogView";

export const metadata: Metadata = {
  title: "Playbook",
  description:
    "Biblioteca tática exclusivamente 2D com 30 modelos históricos (20 mundiais e 10 do Brasileirão), prancheta animada passo a passo e referências.",
};

export default function PlaybookPage() {
  return (
    <React.Suspense
      fallback={
        <div className="mx-auto flex min-h-[50dvh] max-w-[var(--container-md)] items-center justify-center px-4">
          <LoadingState label="Carregando biblioteca tática 2D..." />
        </div>
      }
    >
      <PlaybookCatalogView />
    </React.Suspense>
  );
}
