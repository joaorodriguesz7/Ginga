"use client";

import * as React from "react";
import { Bookmark, BookOpen, Compass, Pause, Play, RotateCcw } from "lucide-react";
import {
  Badge,
  Button,
  FormationBadge,
  Pitch2D,
  SegmentedControl,
  Surface,
  TacticalMarker,
  useToast,
} from "@/design-system";
import { saveRecentActivity } from "@/lib/continuity";

interface DidacticStep {
  id: number;
  title: string;
  phaseLabel: string;
  explanation: string;
  ball: { x: number; y: number };
  home: { id: string; label: string; x: number; y: number }[];
  away: { id: string; label: string; x: number; y: number }[];
  vector: { from: { x: number; y: number }; to: { x: number; y: number }; label: string };
  zone: { id: string; x: number; y: number; width: number; height: number; label: string };
}

const DIDACTIC_STEPS: readonly DidacticStep[] = [
  {
    id: 1,
    title: "Saída sustentada e atração da primeira linha",
    phaseLabel: "Construção · 3-2-5",
    explanation:
      "Os zagueiros alargam o corredor inicial enquanto o volante fixa o atacante adversário, abrindo linha de passe diagonal para o meio-espaço.",
    ball: { x: 28.5, y: 34.4 },
    home: [
      { id: "h1", label: "1", x: 9, y: 34 },
      { id: "h3", label: "3", x: 22, y: 19 },
      { id: "h4", label: "4", x: 24, y: 36 },
      { id: "h2", label: "2", x: 23, y: 51 },
      { id: "h5", label: "5", x: 37, y: 31 },
      { id: "h8", label: "8", x: 52, y: 22 },
      { id: "h10", label: "10", x: 55, y: 46 },
      { id: "h9", label: "9", x: 69, y: 34 },
    ],
    away: [
      { id: "a9", label: "9", x: 35, y: 35 },
      { id: "a7", label: "7", x: 42, y: 21 },
      { id: "a6", label: "6", x: 53, y: 34 },
      { id: "a4", label: "4", x: 69, y: 27 },
      { id: "a3", label: "3", x: 69, y: 42 },
    ],
    vector: { from: { x: 27.5, y: 34.8 }, to: { x: 35.2, y: 31.8 }, label: "Atração" },
    zone: { id: "z1", x: 46, y: 14, width: 22, height: 16, label: "MEIO-ESPAÇO" },
  },
  {
    id: 2,
    title: "Recepção orientada às costas do volante",
    phaseLabel: "Progressão · Entrelinhas",
    explanation:
      "Com a pressão atraída, o meia interior (#8) recebe no meio-espaço em superioridade numérica e já orientado de frente para a última linha.",
    ball: { x: 62.6, y: 21.5 },
    home: [
      { id: "h1", label: "1", x: 13, y: 34 },
      { id: "h3", label: "3", x: 31, y: 18 },
      { id: "h4", label: "4", x: 32, y: 36 },
      { id: "h2", label: "2", x: 32, y: 52 },
      { id: "h5", label: "5", x: 44, y: 33 },
      { id: "h8", label: "8", x: 59, y: 23 },
      { id: "h10", label: "10", x: 64, y: 47 },
      { id: "h9", label: "9", x: 77, y: 33 },
    ],
    away: [
      { id: "a9", label: "9", x: 42, y: 34 },
      { id: "a7", label: "7", x: 49, y: 24 },
      { id: "a6", label: "6", x: 58, y: 36 },
      { id: "a4", label: "4", x: 74, y: 28 },
      { id: "a3", label: "3", x: 75, y: 43 },
    ],
    vector: { from: { x: 46.5, y: 31.6 }, to: { x: 56.8, y: 24.4 }, label: "Quebra de linha" },
    zone: { id: "z2", x: 54, y: 14, width: 23, height: 18, label: "ENTRELINHAS" },
  },
  {
    id: 3,
    title: "Fixação dos zagueiros e ataque ao lado oposto",
    phaseLabel: "Último terço · Ruptura",
    explanation:
      "O centroavante (#9) fixa a linha defensiva enquanto o meia oposto (#10) ataca o espaço livre em diagonal para finalizar com vantagem espacial.",
    ball: { x: 86.6, y: 40.6 },
    home: [
      { id: "h1", label: "1", x: 18, y: 34 },
      { id: "h3", label: "3", x: 44, y: 19 },
      { id: "h4", label: "4", x: 45, y: 36 },
      { id: "h2", label: "2", x: 45, y: 52 },
      { id: "h5", label: "5", x: 56, y: 34 },
      { id: "h8", label: "8", x: 70, y: 22 },
      { id: "h10", label: "10", x: 83, y: 42 },
      { id: "h9", label: "9", x: 84, y: 28 },
    ],
    away: [
      { id: "a9", label: "9", x: 52, y: 33 },
      { id: "a7", label: "7", x: 63, y: 25 },
      { id: "a6", label: "6", x: 70, y: 36 },
      { id: "a4", label: "4", x: 81, y: 27 },
      { id: "a3", label: "3", x: 84, y: 38 },
    ],
    vector: { from: { x: 72.2, y: 24.6 }, to: { x: 81.2, y: 39.2 }, label: "Inversão diagonal" },
    zone: { id: "z3", x: 74, y: 34, width: 20, height: 18, label: "ZONA DE RUPTURA" },
  },
] as const;

const STUDY_AXES = [
  {
    code: "01",
    title: "Organização ofensiva",
    summary: "Estruturas de saída, ocupação racional dos corredores e formação de triângulos.",
  },
  {
    code: "02",
    title: "Linhas de pressão",
    summary: "Gatilhos de marcação alta, compactação em bloco médio e proteção do corredor central.",
  },
  {
    code: "03",
    title: "Transições",
    summary: "Reação imediata pós-perda (gegenpressing) e exploração de espaços em contra-ataque.",
  },
  {
    code: "04",
    title: "Superioridade numérica",
    summary: "Atração de marcadores e liberação do homem livre por dentro ou pelos lados.",
  },
] as const;

export function PlaybookEntryView() {
  const { pushToast } = useToast();
  const [stepIdx, setStepIdx] = React.useState(0);
  const [playing, setPlaying] = React.useState(false);
  const [speed, setSpeed] = React.useState<"0.5x" | "1x" | "1.5x">("1x");

  React.useEffect(() => {
    if (!playing) return;
    const delayMs = speed === "0.5x" ? 2600 : speed === "1.5x" ? 1100 : 1750;
    const id = window.setInterval(() => {
      setStepIdx((curr) => (curr + 1) % DIDACTIC_STEPS.length);
    }, delayMs);
    return () => window.clearInterval(id);
  }, [playing, speed]);

  const currentStep = DIDACTIC_STEPS[stepIdx] ?? DIDACTIC_STEPS[0]!;

  const handleBookmarkStudy = () => {
    const ok = saveRecentActivity({
      id: "playbook-didactic-demo",
      module: "playbook",
      title: "Prancheta 2D · Progressão por entrelinhas",
      subtitle: `Passo ${currentStep.id} de ${DIDACTIC_STEPS.length} · ${currentStep.phaseLabel}`,
      updatedAtIso: new Date().toISOString(),
      href: "/playbook",
      statusLabel: "2D",
    });
    pushToast({
      title: ok ? "Estudo marcado para retomar" : "Não foi possível salvar localmente",
      description: ok
        ? "Disponível na seção de continuidade da página inicial."
        : "O armazenamento local do navegador está indisponível.",
      tone: ok ? "success" : "error",
    });
  };

  return (
    <div className="mx-auto flex w-full max-w-[var(--container-xl)] flex-col gap-10 px-4 pt-6 sm:px-6 sm:pt-10 lg:px-8">
      {/* Cabeçalho editorial */}
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[var(--tracking-widest)] text-[var(--color-accent)]">
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>GINGA Playbook · Exclusivamente 2D</span>
          </div>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-text-primary)]">
            O jogo por trás do jogo.
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[var(--color-text-secondary)] leading-relaxed">
            Acervo tático bidimensional dedicado a compreender princípios coletivos, espaços e
            movimentações. A biblioteca completa com 20 filosofias históricas será incorporada na
            Fase 4.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <FormationBadge formation="3-2-5" phase="Demonstração Didática 2D" />
          <Badge tone="neutral">EXCLUSIVAMENTE 2D</Badge>
        </div>
      </header>

      {/* Prancheta Interativa 2D */}
      <section
        aria-labelledby="playbook-board-heading"
        className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start"
      >
        <div className="lg:col-span-8 flex flex-col gap-4 rounded-[var(--radius-xl)] bg-[var(--color-bg-surface)] p-4 sm:p-5 border border-[var(--color-border-subtle)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="playbook-board-heading"
              className="text-base font-semibold text-[var(--color-text-primary)]"
            >
              Demonstração didática · Progressão por entrelinhas
            </h2>
            <span className="font-mono text-xs text-[var(--color-text-muted)] tabular-nums">
              Passo {currentStep.id} / {DIDACTIC_STEPS.length}
            </span>
          </div>

          <Pitch2D
            showTacticalGrid
            ariaLabel={`Prancheta tática 2D demonstrativa — ${currentStep.title}`}
            zones={[currentStep.zone]}
            vectors={[
              {
                id: `step-vec-${currentStep.id}`,
                from: currentStep.vector.from,
                to: currentStep.vector.to,
                color: "#00D1FF",
                dashed: true,
                label: currentStep.vector.label,
              },
            ]}
          >
            {currentStep.home.map((p) => (
              <TacticalMarker
                key={p.id}
                xM={p.x}
                yM={p.y}
                label={p.label}
                teamId="team_a"
              />
            ))}
            {currentStep.away.map((p) => (
              <TacticalMarker
                key={p.id}
                xM={p.x}
                yM={p.y}
                label={p.label}
                teamId="team_b"
              />
            ))}
            <TacticalMarker
              xM={currentStep.ball.x}
              yM={currentStep.ball.y}
              label="•"
              color="#F59E0B"
              title="Bola na demonstração didática 2D"
            />
          </Pitch2D>

          {/* Controles sincronizados */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant={playing ? "secondary" : "primary"}
                size="md"
                leftIcon={
                  playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />
                }
                onClick={() => setPlaying((p) => !p)}
              >
                {playing ? "Pausar" : "Reproduzir"}
              </Button>
              <Button
                variant="ghost"
                size="md"
                leftIcon={<RotateCcw className="h-4 w-4" />}
                onClick={() => {
                  setPlaying(false);
                  setStepIdx(0);
                }}
              >
                Reiniciar
              </Button>
            </div>

            <SegmentedControl
              ariaLabel="Velocidade da movimentação 2D"
              value={speed}
              onChange={setSpeed}
              options={[
                { value: "0.5x", label: "0.5x" },
                { value: "1x", label: "1x" },
                { value: "1.5x", label: "1.5x" },
              ]}
            />
          </div>
        </div>

        {/* Leitura editorial da fase ativa */}
        <Surface elevation="surface" padding="md" className="lg:col-span-4 flex flex-col gap-5">
          <div>
            <span className="font-mono text-[11px] uppercase tracking-[var(--tracking-wide)] text-[var(--color-accent)]">
              {currentStep.phaseLabel}
            </span>
            <h3 className="mt-1 text-lg font-semibold text-[var(--color-text-primary)]">
              {currentStep.title}
            </h3>
            <p className="mt-2 text-sm text-[var(--color-text-secondary)] leading-relaxed">
              {currentStep.explanation}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[var(--tracking-wide)] text-[var(--color-text-muted)]">
              Fases da sequência didática
            </span>
            {DIDACTIC_STEPS.map((step, idx) => {
              const active = idx === stepIdx;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setStepIdx(idx);
                  }}
                  aria-pressed={active}
                  className={`flex items-start gap-3 rounded-[var(--radius-md)] border p-3 text-left transition-colors cursor-pointer ${
                    active
                      ? "border-[var(--color-primary-border)] bg-[var(--color-primary-soft)]"
                      : "border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] hover:border-[var(--color-border-strong)]"
                  }`}
                >
                  <span className="font-mono text-xs font-semibold text-[var(--color-primary-text)] tabular-nums">
                    0{step.id}
                  </span>
                  <span className="text-xs font-medium text-[var(--color-text-primary)] leading-snug">
                    {step.title}
                  </span>
                </button>
              );
            })}
          </div>

          <Button
            variant="secondary"
            size="md"
            fullWidth
            leftIcon={<Bookmark className="h-4 w-4" />}
            onClick={handleBookmarkStudy}
          >
            Salvar retomada deste estudo
          </Button>
        </Surface>
      </section>

      {/* Estrutura futura da biblioteca de 20 filosofias (sem inventar fatos históricos) */}
      <section aria-labelledby="playbook-axes-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
            <h2
              id="playbook-axes-heading"
              className="text-lg font-semibold text-[var(--color-text-primary)]"
            >
              Eixos de estudo da futura biblioteca de 20 filosofias
            </h2>
          </div>
          <span className="font-mono text-xs text-[var(--color-text-muted)]">
            Acervo histórico completo na Fase 4
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {STUDY_AXES.map((axis) => (
            <div
              key={axis.code}
              className="flex flex-col gap-2 rounded-[var(--radius-lg)] bg-[var(--color-bg-surface)] p-4 border border-[var(--color-border-subtle)]"
            >
              <span className="font-mono text-xs text-[var(--color-accent)]">{axis.code}</span>
              <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
                {axis.title}
              </h3>
              <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                {axis.summary}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
