import { notFound } from "next/navigation";
import { DesignLabView } from "@/features/design-lab/DesignLabView";
import { isDesignLabEnabled } from "@/lib/env";

export const dynamic = "force-dynamic";

export default function DesignSystemLabPage() {
  if (!isDesignLabEnabled()) {
    notFound();
  }
  return <DesignLabView />;
}
