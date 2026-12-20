"use client";

import * as React from "react";
import { Minus, Pause, Play, Plus, RotateCcw, Users } from "lucide-react";
import {
  Badge,
  Button,
  IconButton,
  MatchTimer,
  ScoreDisplay,
  Surface,
  useToast,
} from "@/design-system";

export function CompeticoesDemo() {
  const { pushToast } = useToast();
  const [homeScore, setHomeScore] = React.useState(2);
  const [awayScore, setAwayScore] = React.useState(1);
  const [seconds, setSeconds] = React.useState(412);
  const [running, setRunning] = React.useState(false);
  const [format, setFormat] = React.useState<"5+1" | "6+1">("6+1");

  React.useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const addGoal = (team: "home" | "away", delta: number) => {
    if (team === "home") {
      setHomeScore((s) => Math.max(0, s + delta));
    } else {
      setAwayScore((s) => Math.max(0, s + delta));
    }
    if (delta > 0) {
      pushToast({
        title: team === "home" ? "Gol — Colete Azul" : "Gol — Colete Branco",
        description: "Placar atualizado (demonstração local do Design Lab).",
        tone: "success",
      });
    }
  };

  return (
    <Surface elevation="surface" padding="md" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-[var(--tracking-widest)] text-[var(--color-primary-text)]">
            Demonstração A · Competições
          </span>
          <h3 className="text-lg font-semibold text-[var(--color-text-primary)]">
            Placar à Beira do Campo (Mobile-First)
          </h3>
        </div>
        <Badge tone="neutral">EXEMPLO DEMONSTRATIVO</Badge>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <MatchTimer seconds={seconds} periodLabel="PELADA · 10 MIN" running={running} />
        <div className="inline-flex items-center gap-1.5">
          <Badge tone="primary">
            <Users className="h-3 w-3" aria-hidden="true" />
            <span>{format} · 16 atletas</span>
          </Badge>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setFormat((f) => (f === "6+1" ? "5+1" : "6+1"))}
          >
            Alternar {format === "6+1" ? "5+1" : "6+1"}
          </Button>
        </div>
      </div>

      <ScoreDisplay
        homeName="Time Azul"
        homeColor="#2F6BFF"
        homeScore={homeScore}
        awayName="Time Branco"
        awayColor="#E2E8F0"
        awayScore={awayScore}
        statusLabel={running ? "EM ANDAMENTO" : "PAUSADO"}
      />

      {/* Controles ergonômicos (>= 48px) projetados para operação com uma mão */}
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-2 rounded-[var(--radius-md)] bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] p-3">
          <span className="text-xs font-medium text-[var(--color-text-secondary)]">
            Colete Azul
          </span>
          <div className="flex items-center gap-2">
            <IconButton
              size="lg"
              variant="secondary"
              label="Remover gol Colete Azul"
              icon={<Minus className="h-4 w-4" />}
              onClick={() => addGoal("home", -1)}
            />
            <Button
              size="lg"
              variant="primary"
              fullWidth
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => addGoal("home", 1)}
            >
              Gol
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-2 rounded-[var(--radius-md)] bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] p-3">
          <span className="text-xs font-medium text-[var(--color-text-secondary)]">
            Colete Branco
          </span>
          <div className="flex items-center gap-2">
            <IconButton
              size="lg"
              variant="secondary"
              label="Remover gol Colete Branco"
              icon={<Minus className="h-4 w-4" />}
              onClick={() => addGoal("away", -1)}
            />
            <Button
              size="lg"
              variant="secondary"
              fullWidth
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => addGoal("away", 1)}
            >
              Gol
            </Button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-2">
          <Button
            variant={running ? "secondary" : "primary"}
            size="md"
            leftIcon={
              running ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4" />
              )
            }
            onClick={() => setRunning((r) => !r)}
          >
            {running ? "Pausar relógio" : "Iniciar relógio"}
          </Button>
          <Button
            variant="ghost"
            size="md"
            leftIcon={<RotateCcw className="h-4 w-4" />}
            onClick={() => {
              setRunning(false);
              setSeconds(0);
              setHomeScore(0);
              setAwayScore(0);
            }}
          >
            Zerar
          </Button>
        </div>
        <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
          Alvos de toque ≥ 48 px · Sem burocracia
        </span>
      </div>
    </Surface>
  );
}
