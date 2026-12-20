import type { Metadata } from "next";
import { CompeticoesEntryView } from "@/features/competicoes/CompeticoesEntryView";

export const metadata: Metadata = {
  title: "Competições",
  description:
    "Organização mobile-first de peladas amadoras em formatos 5+1 e 6+1, reservas, rodízio justo e placar à beira do campo.",
};

export default function CompeticoesPage() {
  return <CompeticoesEntryView />;
}
