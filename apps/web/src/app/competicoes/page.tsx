import type { Metadata } from "next";
import { CompeticoesWorkspace } from "@/features/competicoes/CompeticoesWorkspace";

export const metadata: Metadata = {
  title: "Competições",
  description:
    "Pelada rápida mobile-first: sorteio 5+1 e 6+1, 15/16/17 jogadores, empréstimos temporários, rodízio justo, cronômetro e placar ao vivo.",
};

export default function CompeticoesPage() {
  return <CompeticoesWorkspace />;
}
