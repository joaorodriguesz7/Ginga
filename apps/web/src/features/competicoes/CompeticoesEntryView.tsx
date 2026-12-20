"use client";

import * as React from "react";
import { BookmarkCheck, Shield, Trophy, Users } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import {
  Badge,
  Button,
  EmptyState,
  GINGA_TRANSITIONS,
  NumberDisplay,
  SegmentedControl,
  Surface,
  TeamIndicator,
  useToast,
} from "@/design-system";
import { saveRecentActivity } from "@/lib/continuity";

type PeladaFormat = "5+1" | "6+1";

interface FormatSpec {
  id: PeladaFormat;
  label: string;
  outfieldPerTeam: number;
  goalkeeperPerTeam: number;
  totalPerTeam: number;
  onPitchTotal: number;
  summary: string;
  reservesByGroup: { groupSize: number; reserves: number }[];
  markers: { id: string; num: string; role: string; x: number; y: number; team: "a" | "b" }[];
}

const FORMAT_SPECS: Record<PeladaFormat, FormatSpec> = {
  "5+1": {
    id: "5+1",
    label: "5 na linha + 1 goleiro",
    outfieldPerTeam: 5,
    goalkeeperPerTeam: 1,
    totalPerTeam: 6,
    onPitchTotal: 12,
    summary: "Ideal para society compacto e jogos de alta intensidade com 12 atletas em campo.",
    reservesByGroup: [
      { groupSize: 15, reserves: 3 },
      { groupSize: 16, reserves: 4 },
      { groupSize: 17, reserves: 5 },
    ],
    markers: [
      { id: "a-gk", num: "G", role: "Goleiro", x: 10, y: 34, team: "a" },
      { id: "a-2", num: "2", role: "Fixo", x: 25, y: 18, team: "a" },
      { id: "a-3", num: "3", role: "Fixo", x: 25, y: 50, team: "a" },
      { id: "a-5", num: "5", role: "Meia", x: 36, y: 34, team: "a" },
      { id: "a-7", num: "7", role: "Ala", x: 46, y: 20, team: "a" },
      { id: "a-9", num: "9", role: "Pivô", x: 46, y: 48, team: "a" },
      { id: "b-gk", num: "G", role: "Goleiro", x: 95, y: 34, team: "b" },
      { id: "b-2", num: "2", role: "Fixo", x: 80, y: 18, team: "b" },
      { id: "b-3", num: "3", role: "Fixo", x: 80, y: 50, team: "b" },
      { id: "b-5", num: "5", role: "Meia", x: 69, y: 34, team: "b" },
      { id: "b-7", num: "7", role: "Ala", x: 59, y: 20, team: "b" },
      { id: "b-9", num: "9", role: "Pivô", x: 59, y: 48, team: "b" },
    ],
  },
  "6+1": {
    id: "6+1",
    label: "6 na linha + 1 goleiro",
    outfieldPerTeam: 6,
    goalkeeperPerTeam: 1,
    totalPerTeam: 7,
    onPitchTotal: 14,
    summary: "Formato clássico de futebol 7 (society) com 14 atletas em campo e equilíbrio por setor.",
    reservesByGroup: [
      { groupSize: 15, reserves: 1 },
      { groupSize: 16, reserves: 2 },
      { groupSize: 17, reserves: 3 },
    ],
    markers: [
      { id: "a-gk", num: "G", role: "Goleiro", x: 9.5, y: 34, team: "a" },
      { id: "a-2", num: "2", role: "Zagueiro", x: 23, y: 15, team: "a" },
      { id: "a-3", num: "3", role: "Zagueiro", x: 23, y: 34, team: "a" },
      { id: "a-4", num: "4", role: "Zagueiro", x: 23, y: 53, team: "a" },
      { id: "a-8", num: "8", role: "Meia", x: 37, y: 22, team: "a" },
      { id: "a-10", num: "10", role: "Meia", x: 37, y: 46, team: "a" },
      { id: "a-9", num: "9", role: "Atacante", x: 47, y: 34, team: "a" },
      { id: "b-gk", num: "G", role: "Goleiro", x: 95.5, y: 34, team: "b" },
      { id: "b-2", num: "2", role: "Zagueiro", x: 82, y: 15, team: "b" },
      { id: "b-3", num: "3", role: "Zagueiro", x: 82, y: 34, team: "b" },
      { id: "b-4", num: "4", role: "Zagueiro", x: 82, y: 53, team: "b" },
      { id: "b-8", num: "8", role: "Meia", x: 68, y: 22, team: "b" },
      { id: "b-10", num: "10", role: "Meia", x: 68, y: 46, team: "b" },
      { id: "b-9", num: "9", role: "Atacante", x: 58, y: 34, team: "b" },
    ],
  },
};

export function CompeticoesEntryView() {
  const reducedMotion = useReducedMotion();
  const { pushToast } = useToast();
  const [format, setFormat] = React.useState<PeladaFormat>("6+1");
  const spec = FORMAT_SPECS[format];

  const handleSaveFormatPreference = () => {
    const saved = saveRecentActivity({
      id: "competicoes-format-pref",
      module: "competicoes",
      title: `Formato ${spec.id} preparado`,
      subtitle: `${spec.label} · ${spec.onPitchTotal} atletas em campo`,
      updatedAtIso: new Date().toISOString(),
      href: "/competicoes",
      statusLabel: spec.id,
    });
    pushToast({
      title: saved
        ? `Preferência ${spec.id} salva neste dispositivo`
        : "Não foi possível gravar localmente",
      description: saved
        ? "Você poderá retomar esta configuração diretamente pela tela inicial."
        : "O armazenamento local do navegador está indisponível.",
      tone: saved ? "success" : "error",
    });
  };

  return (
    <div className="mx-auto flex w-full max-w-[var(--container-xl)] flex-col gap-8 px-4 pt-6 sm:px-6 sm:pt-10 lg:px-8">
      {/* Cabeçalho direto e mobile-first */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[var(--tracking-widest)] text-[var(--color-primary-text)]">
            <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>GINGA Competições · Viver e organizar</span>
          </div>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-text-primary)]">
            Pelada organizada com poucos toques.
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[var(--color-text-secondary)] leading-relaxed">
            Projetado para operar com uma mão à beira do campo: escolha o formato abaixo para
            visualizar a distribuição de linha, goleiro e reservas antes do sorteio completo na
            próxima etapa.
          </p>
        </div>

        <Badge tone="primary" dot className="self-start sm:self-end">
          PRÉVIA DE FORMATO · MOBILE-FIRST
        </Badge>
      </header>

      {/* Área principal: Seletor de formato + Campo de Pelada */}
      <section
        aria-labelledby="pelada-config-heading"
        className="grid grid-cols-1 gap-6 lg:grid-cols-12"
      >
        <div className="lg:col-span-7 flex flex-col gap-4 rounded-[var(--radius-xl)] bg-[var(--color-bg-surface)] p-5 sm:p-6 border border-[var(--color-border-subtle)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2
                id="pelada-config-heading"
                className="text-lg font-semibold text-[var(--color-text-primary)]"
              >
                Disposição em campo ({spec.id})
              </h2>
              <p className="text-xs text-[var(--color-text-secondary)]">
                {spec.label} por equipe · demonstração interativa de capacidade
              </p>
            </div>
            <SegmentedControl
              ariaLabel="Selecionar formato da pelada"
              value={format}
              onChange={setFormat}
              options={[
                { value: "5+1", label: "5+1 (6/time)" },
                { value: "6+1", label: "6+1 (7/time)" },
              ]}
            />
          </div>

          {/* Campo reduzido interativo */}
          <div className="overflow-hidden rounded-[var(--radius-lg)] bg-[#0E2018] border border-white/10">
            <svg
              viewBox="0 0 105 68"
              className="block w-full h-auto"
              role="img"
              aria-label={`Campo de pelada no formato ${spec.id} com ${spec.onPitchTotal} jogadores em campo`}
            >
              <g fill="none" stroke="rgba(226,232,240,0.4)" strokeWidth="0.35">
                <rect x="1.2" y="1.2" width="102.6" height="65.6" rx="1.6" />
                <line x1="52.5" y1="1.2" x2="52.5" y2="66.8" />
                <circle cx="52.5" cy="34" r="8.5" />
                <circle cx="52.5" cy="34" r="0.5" fill="rgba(226,232,240,0.5)" />
                <rect x="1.2" y="17" width="13.5" height="34" />
                <rect x="90.3" y="17" width="13.5" height="34" />
              </g>

              {spec.markers.map((player) => {
                const isGk = player.num === "G";
                return (
                  <motion.g
                    key={player.id}
                    animate={{ x: player.x, y: player.y }}
                    transition={reducedMotion ? { duration: 0 } : GINGA_TRANSITIONS.tacticalSpring}
                  >
                    <circle
                      r="3"
                      fill={
                        isGk
                          ? "#EF4444"
                          : player.team === "a"
                            ? "#2F6BFF"
                            : "#E2E8F0"
                      }
                      stroke={player.team === "b" && !isGk ? "#0B0E14" : "#FFFFFF"}
                      strokeWidth="0.4"
                    />
                    <text
                      y="1.05"
                      textAnchor="middle"
                      fill={player.team === "b" && !isGk ? "#0B0E14" : "#FFFFFF"}
                      fontSize="2.5"
                      fontWeight="700"
                      fontFamily="monospace"
                    >
                      {player.num}
                    </text>
                  </motion.g>
                );
              })}
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-4">
              <TeamIndicator name="Time A" color="#2F6BFF" playerCount={spec.totalPerTeam} />
              <TeamIndicator name="Time B" color="#E2E8F0" playerCount={spec.totalPerTeam} />
              <TeamIndicator name="Goleiros" color="#EF4444" />
            </div>
            <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
              Representação ilustrativa
            </span>
          </div>
        </div>

        {/* Coluna operacional: Capacidade + Reservas + Ação acessível ao polegar */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-5">
          <Surface elevation="surface" padding="md" className="flex flex-col gap-5">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-[var(--radius-md)] bg-[var(--color-bg-canvas)] p-3 border border-[var(--color-border-subtle)]">
                <NumberDisplay value={spec.outfieldPerTeam} label="LINHA" size="lg" />
              </div>
              <div className="rounded-[var(--radius-md)] bg-[var(--color-bg-canvas)] p-3 border border-[var(--color-border-subtle)]">
                <NumberDisplay value={spec.goalkeeperPerTeam} label="GOLEIRO" size="lg" />
              </div>
              <div className="rounded-[var(--radius-md)] bg-[var(--color-bg-canvas)] p-3 border border-[var(--color-border-subtle)]">
                <NumberDisplay value={spec.onPitchTotal} label="EM CAMPO" size="lg" />
              </div>
            </div>

            <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
              {spec.summary}
            </p>

            {/* Tratamento previsto para grupos irregulares de 15, 16 e 17 jogadores */}
            <div className="flex flex-col gap-2">
              <span className="font-mono text-[11px] uppercase tracking-[var(--tracking-wide)] text-[var(--color-text-muted)]">
                Projeção de reservas para grupos irregulares
              </span>
              <div className="grid grid-cols-3 gap-2">
                {spec.reservesByGroup.map((row) => (
                  <div
                    key={row.groupSize}
                    className="rounded-[var(--radius-md)] bg-[var(--color-bg-canvas)] px-3 py-2.5 border border-[var(--color-border-subtle)]"
                  >
                    <span className="block font-mono text-xs text-[var(--color-text-secondary)] tabular-nums">
                      {row.groupSize} atletas
                    </span>
                    <span className="mt-0.5 block font-mono text-sm font-semibold text-[var(--color-text-primary)] tabular-nums">
                      {row.reserves} {row.reserves === 1 ? "reserva" : "reservas"}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Ação real e honesta na zona do polegar */}
            <div className="flex flex-col gap-2 pt-1">
              <Button
                variant="primary"
                size="lg"
                fullWidth
                leftIcon={<BookmarkCheck className="h-4 w-4" />}
                onClick={handleSaveFormatPreference}
              >
                Salvar formato {spec.id} para retomar
              </Button>
              <p className="text-center font-mono text-[11px] text-[var(--color-text-muted)]">
                Sorteio, empréstimos, rodízio justo e placar operacional chegam na Fase 3.
              </p>
            </div>
          </Surface>
        </div>
      </section>

      {/* Estruturas honestas preparadas para partidas em andamento e histórico real */}
      <section
        aria-label="Sessões e histórico de Competições"
        className="grid grid-cols-1 gap-4 md:grid-cols-2"
      >
        <EmptyState
          icon={<Users className="h-5 w-5" aria-hidden="true" />}
          title="Nenhuma pelada em andamento"
          description="Quando o fluxo operacional da Fase 3 estiver ativo, sua partida em curso, placar rápido e fila de rodízio aparecerão aqui."
        />
        <EmptyState
          icon={<Shield className="h-5 w-5" aria-hidden="true" />}
          title="Histórico da sessão vazio"
          description="Nenhum resultado fictício é exibido. Os jogos registrados no seu grupo serão listados somente após partidas reais."
        />
      </section>
    </div>
  );
}
