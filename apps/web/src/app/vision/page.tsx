import type { Metadata } from "next";
import { VisionEntryView } from "@/features/vision/VisionEntryView";

export const metadata: Metadata = {
  title: "Vision",
  description:
    "Central interativa de análise tática de partidas profissionais com vídeo local, reconstrução 3D assistida por momento e simulação independente.",
};

export default function VisionPage() {
  return <VisionEntryView />;
}
