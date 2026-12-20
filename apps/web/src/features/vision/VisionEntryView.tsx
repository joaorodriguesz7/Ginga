"use client";

import * as React from "react";
import { VisionAssistancePanel } from "./VisionAssistancePanel";
import { VisionWorkspace } from "./VisionWorkspace";

/**
 * Entrada oficial da rota `/vision` na Fase 5:
 * Bloco A (editor manual offline completo) + Bloco B (assistência local opcional
 * exclusivamente sob ação explícita do usuário em 127.0.0.1).
 */
export function VisionEntryView() {
  return (
    <VisionWorkspace
      renderAssistancePanel={(ctx) => <VisionAssistancePanel ctx={ctx} />}
    />
  );
}
