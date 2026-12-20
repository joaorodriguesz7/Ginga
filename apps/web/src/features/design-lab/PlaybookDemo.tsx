"use client";

import * as React from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import {
  Badge,
  Button,
  FormationBadge,
  Pitch2D,
  SegmentedControl,
  Surface,
  TacticalMarker,
} from "@/design-system";

interface PlaybookStep {
  title: string;
  explanation: string;
  ball: { x: number; y: number };
  home: { id: string; label: string; x: number; y: number }[];
  away: { id: string; label: string; x: number; y: number }[];
  vector?: { from: { x: number; y: number }; to: { x: number; y: number }; label: string };
}

const STEPS: PlaybookStep[] = [
  {
    title: "Fase 1 — Atração na saída 3+2",
    explanation:
      "Zagueiros abrem largura e o volante atrai a primeira linha de pressão adversária para liberar o corredor central.",
    ball: { x: 22, y: 34 },
    home: [
      { id: "h1", label: "1", x: 8, y: 34 },
      { id: "h3", label: "3", x: 21, y: 20 },
      { id: "h4", label: "4", x: 22, y: 36 },
      { id: "h5", label: "5", x: 35, y: 31 },
      { id: "h8", label: "8", x: 51, y: 22 },
      { id: "h10", label: "10", x: 54, y: 45 },
      { id: "h9", label: "9", x: 67, y: 34 },
    ],
    away: [
      { id: "a9", label: "9", x: 34, y: 35 },
      { id: "a7", label: "7", x: 40, y: 22 },
      { id: "a6", label: "6", x: 52, y: 34 },
      { id: "a4", label: "4", x: 68, y: 28 },
      { id: "a3", label: "3", x: 68, y: 42 },
    ],
    vector: { from: { x: 22, y: 36 }, to: { x: 35, y: 31 }, label: "Passe de atração" },
  },
  {
    title: "Fase 2 — Quebra de linha para o entrelinhas",
    explanation:
      "O meia interior (#8) ataca o espaço às costas do volante rival e recebe orientado para frente em superioridade numérica.",
    ball: { x: 58, y: 24 },
    home: [
      { id: "h1", label: "1", x: 11, y: 34 },
      { id: "h3", label: "3", x: 29, y: 18 },
      { id: "h4", label: "4", x: 30, y: 36 },
      { id: "h5", label: "5", x: 42, y: 33 },
      { id: "h8", label: "8", x: 58, y: 24 },
      { id: "h10", label: "10", x: 62, y: 46 },
      { id: "h9", label: "9", x: 75, y: 35 },
    ],
    away: [
      { id: "a9", label: "9", x: 39, y: 34 },
      { id: "a7", label: "7", x: 47, y: 26 },
      { id: "a6", label: "6", x: 57, y: 36 },
      { id: "a4", label: "4", x: 72, y: 29 },
      { id: "a3", label: "3", x: 73, y: 43 },
    ],
    vector: { from: { x: 42, y: 33 }, to: { x: 58, y: 24 }, label: "Quebra de linha" },
  },
  {
    title: "Fase 3 — Ataque ao espaço e último terço",
    explanation:
      "O centroavante (#9) fixa os zagueiros enquanto o meia oposto (#10) infiltra em diagonal para receber em condição de finalização.",
    ball: { x: 81, y: 42 },
    home: [
      { id: "h1", label: "1", x: 16, y: 34 },
      { id: "h3", label: "3", x: 42, y: 19 },
      { id: "h4", label: "4", x: 43, y: 37 },
      { id: "h5", label: "5", x: 55, y: 33 },
      { id: "h8", label: "8", x: 69, y: 22 },
      { id: "h10", label: "10", x: 81, y: 42 },
      { id: "h9", label: "9", x: 83, y: 29 },
    ],
    away: [
      { id: "a9", label: "9", x: 50, y: 33 },
      { id: "a7", label: "7", x: 62, y: 26 },
      { id: "a6", label: "6", x: 69, y: 36 },
      { id: "a4", label: "4", x: 80, y: 28 },
      { id: "a3", label: "3", x: 84, y: 38 },
    ],
    vector: { from: { x: 69, y: 22 }, to: { x: 81, y: 42 }, label: "Inversão diagonal" },
  },
];

export function PlaybookDemo() {
  const [stepIdx, setStepIdx] = React.useState(0);
  const [playing, setPlaying] = React.useState(false);
  const [speed, setSpeed] = React.useState<"0.5x" | "1x" | "1.5x">("1x");

  React.useEffect(() => {
    if (!playing) return;
    const delayMs = speed === "0.5x" ? 2600 : speed === "1.5x" ? 1100 : 1700;
    const id = window.setInterval(() => {
      setStepIdx((curr) => (curr + 1) % STEPS.length);
    }, delayMs);
    return () => window.clearInterval(id);
  }, [playing, speed]);

  const step = STEPS[stepIdx] ?? STEPS[0]!;

  return (
    <Surface elevation="surface" padding="md" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-[var(--tracking-widest)] text-[var(--color-primary-text)]">
            Demonstração C · Playbook (Exclusivamente 2D)
          </span>
          <h3 className="text-lg font-semibold text-[var(--color-text-primary)]">
            Jogo Posicional — Progressão por Entrelinhas
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <FormationBadge formation="3-2-5" phase="Organização Ofensiva" />
          <Badge tone="neutral">EXEMPLO 2D</Badge>
        </div>
      </div>

      <Pitch2D
        showTacticalGrid
        ariaLabel="Prancheta tática 2D demonstrativa do GINGA Playbook"
        zones={[
          {
            id: "halfspace",
            x: 50,
            y: 14,
            width: 24,
            height: 18,
            label: "MEIO-ESPAÇO",
          },
        ]}
        vectors={
          step.vector
            ? [
                {
                  id: `vec-${stepIdx}`,
                  from: step.vector.from,
                  to: step.vector.to,
                  color: "#00D1FF",
                  dashed: true,
                  label: step.vector.label,
                },
              ]
            : []
        }
      >
        {step.home.map((p) => (
          <TacticalMarker
            key={p.id}
            xM={p.x}
            yM={p.y}
            label={p.label}
            teamId="team_a"
          />
        ))}
        {step.away.map((p) => (
          <TacticalMarker
            key={p.id}
            xM={p.x}
            yM={p.y}
            label={p.label}
            teamId="team_b"
          />
        ))}
        <TacticalMarker
          xM={step.ball.x}
          yM={step.ball.y}
          label="•"
          color="#F59E0B"
          title="Bola na sequência didática 2D"
        />
      </Pitch2D>

      <div className="rounded-[var(--radius-md)] bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-[var(--color-text-primary)]">
            {step.title}
          </span>
          <span className="font-mono text-xs text-[var(--color-text-muted)] tabular-nums">
            {stepIdx + 1} / {STEPS.length}
          </span>
        </div>
        <p className="mt-1 text-xs text-[var(--color-text-secondary)] leading-relaxed">
          {step.explanation}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button
            variant={playing ? "secondary" : "primary"}
            size="sm"
            leftIcon={
              playing ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )
            }
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? "Pausar" : "Reproduzir"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            onClick={() => {
              setPlaying(false);
              setStepIdx(0);
            }}
          >
            Reiniciar
          </Button>
        </div>

        <SegmentedControl
          ariaLabel="Velocidade da animação 2D"
          value={speed}
          onChange={setSpeed}
          options={[
            { value: "0.5x", label: "0.5x" },
            { value: "1x", label: "1x" },
            { value: "1.5x", label: "1.5x" },
          ]}
        />
      </div>
    </Surface>
  );
}
