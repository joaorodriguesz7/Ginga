import type { Metadata } from "next";
import { PlaybookEntryView } from "@/features/playbook/PlaybookEntryView";

export const metadata: Metadata = {
  title: "Playbook",
  description:
    "Biblioteca tática exclusivamente 2D para explorar filosofias históricas, sistemas e movimentações coordenadas do futebol.",
};

export default function PlaybookPage() {
  return <PlaybookEntryView />;
}
