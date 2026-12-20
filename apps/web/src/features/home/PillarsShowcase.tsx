"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Compass, Film, Trophy } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { GINGA_TRANSITIONS, SegmentedControl } from "@/design-system";

const COMPETICOES_FORMATIONS = {
  "5+1": [
    { id: "c1", label: "G", x: 11, y: 34, team: "a" as const },
    { id: "c2", label: "2", x: 26, y: 18, team: "a" as const },
    { id: "c3", label: "3", x: 26, y: 50, team: "a" as const },
    { id: "c4", label: "5", x: 37, y: 34, team: "a" as const },
    { id: "c5", label: "7", x: 46, y: 20, team: "a" as const },
    { id: "c6", label: "9", x: 46, y: 48, team: "a" as const },
    { id: "d1", label: "G", x: 94, y: 34, team: "b" as const },
    { id: "d2", label: "2", x: 79, y: 18, team: "b" as const },
    { id: "d3", label: "3", x: 79, y: 50, team: "b" as const },
    { id: "d4", label: "5", x: 68, y: 34, team: "b" as const },
    { id: "d5", label: "7", x: 59, y: 20, team: "b" as const },
    { id: "d6", label: "9", x: 59, y: 48, team: "b" as const },
  ],
  "6+1": [
    { id: "c1", label: "G", x: 10, y: 34, team: "a" as const },
    { id: "c2", label: "2", x: 24, y: 15, team: "a" as const },
    { id: "c3", label: "3", x: 24, y: 34, team: "a" as const },
    { id: "c4", label: "4", x: 24, y: 53, team: "a" as const },
    { id: "c5", label: "8", x: 38, y: 22, team: "a" as const },
    { id: "c6", label: "10", x: 38, y: 46, team: "a" as const },
    { id: "c7", label: "9", x: 47, y: 34, team: "a" as const },
    { id: "d1", label: "G", x: 95, y: 34, team: "b" as const },
    { id: "d2", label: "2", x: 81, y: 15, team: "b" as const },
    { id: "d3", label: "3", x: 81, y: 34, team: "b" as const },
    { id: "d4", label: "4", x: 81, y: 53, team: "b" as const },
    { id: "d5", label: "8", x: 67, y: 22, team: "b" as const },
    { id: "d6", label: "10", x: 67, y: 46, team: "b" as const },
    { id: "d7", label: "9", x: 58, y: 34, team: "b" as const },
  ],
} as const;

const PLAYBOOK_SHAPES = {
  "4-3-3": [
    { id: "p1", label: "4", x: 22, y: 24 },
    { id: "p2", label: "3", x: 22, y: 44 },
    { id: "p3", label: "2", x: 31, y: 11 },
    { id: "p4", label: "6", x: 31, y: 57 },
    { id: "p5", label: "5", x: 45, y: 34 },
    { id: "p6", label: "8", x: 56, y: 21 },
    { id: "p7", label: "10", x: 56, y: 47 },
    { id: "p8", label: "7", x: 76, y: 13 },
    { id: "p9", label: "9", x: 82, y: 34 },
    { id: "p10", label: "11", x: 76, y: 55 },
  ],
  "3-2-5": [
    { id: "p1", label: "4", x: 25, y: 19 },
    { id: "p2", label: "3", x: 23, y: 34 },
    { id: "p3", label: "2", x: 44, y: 24 },
    { id: "p4", label: "6", x: 25, y: 49 },
    { id: "p5", label: "5", x: 44, y: 44 },
    { id: "p6", label: "8", x: 72, y: 23 },
    { id: "p7", label: "10", x: 72, y: 45 },
    { id: "p8", label: "7", x: 78, y: 9 },
    { id: "p9", label: "9", x: 84, y: 34 },
    { id: "p10", label: "11", x: 78, y: 59 },
  ],
} as const;

const VISION_POINTS = {
  frame: [
    { id: "v1", num: "10", x: 58, y: 42 },
    { id: "v2", num: "7", x: 72, y: 27 },
    { id: "v3", num: "9", x: 44, y: 34 },
    { id: "v4", num: "4", x: 39, y: 46 },
    { id: "v5", num: "5", x: 64, y: 52 },
  ],
  tactical: [
    { id: "v1", num: "10", x: 54, y: 41 },
    { id: "v2", num: "7", x: 76, y: 16 },
    { id: "v3", num: "9", x: 79, y: 35 },
    { id: "v4", num: "4", x: 64, y: 31 },
    { id: "v5", num: "5", x: 68, y: 49 },
  ],
} as const;

export function PillarsShowcase() {
  const reducedMotion = useReducedMotion();
  const [peladaFormat, setPeladaFormat] = React.useState<"5+1" | "6+1">("6+1");
  const [playbookShape, setPlaybookShape] = React.useState<"4-3-3" | "3-2-5">("4-3-3");
  const [visionStage, setVisionStage] = React.useState<"frame" | "tactical">("frame");

  const peladaPlayers = COMPETICOES_FORMATIONS[peladaFormat];
  const playbookPlayers = PLAYBOOK_SHAPES[playbookShape];
  const visionNodes = VISION_POINTS[visionStage];

  return (
    <section
      aria-labelledby="pillars-showcase-heading"
      className="mx-auto w-full max-w-[var(--container-xl)] px-4 sm:px-6 lg:px-8"
    >
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-[var(--tracking-widest)] text-[var(--color-primary-text)]">
            Três pilares independentes
          </span>
          <h2
            id="pillars-showcase-heading"
            className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[var(--color-text-primary)]"
          >
            Escolha como viver o futebol hoje.
          </h2>
        </div>
        <p className="max-w-md text-sm text-[var(--color-text-secondary)]">
          Da organização rápida à beira do campo à leitura espacial e histórica do jogo.
        </p>
      </div>

      {/* Composição assimétrica intencional: 7+5 na primeira linha + 12 panorâmico na segunda */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* 1. GINGA COMPETIÇÕES (7 colunas) */}
        <article className="lg:col-span-7 flex flex-col justify-between gap-6 rounded-[var(--radius-xl)] bg-gradient-to-br from-[#131A26] via-[#131822] to-[#0E131B] p-6 sm:p-8 border border-[rgba(100,116,139,0.24)]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-md">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[var(--tracking-widest)] text-[var(--color-primary-text)]">
                <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Competições · Viver e organizar</span>
              </div>
              <h3 className="mt-2.5 text-2xl sm:text-3xl font-bold tracking-tight text-[var(--color-text-primary)]">
                Do sorteio ao último gol.
              </h3>
              <p className="mt-2 text-sm sm:text-base text-[var(--color-text-secondary)] leading-relaxed">
                Organize sua pelada, monte os times e acompanhe cada partida.
              </p>
            </div>

            <SegmentedControl
              ariaLabel="Alternar disposição ilustrativa da pelada"
              value={peladaFormat}
              onChange={setPeladaFormat}
              options={[
                { value: "5+1", label: "5+1" },
                { value: "6+1", label: "6+1" },
              ]}
            />
          </div>

          {/* Diagrama dinâmico de pelada (sem placares fictícios) */}
          <div className="relative overflow-hidden rounded-[var(--radius-lg)] bg-[#0E2018] border border-white/10">
            <svg
              viewBox="0 0 105 68"
              className="block w-full h-auto"
              role="img"
              aria-label={`Disposição ilustrativa de pelada no formato ${peladaFormat}`}
            >
              <g fill="none" stroke="rgba(226,232,240,0.34)" strokeWidth="0.35">
                <rect x="1.2" y="1.2" width="102.6" height="65.6" rx="1.6" />
                <line x1="52.5" y1="1.2" x2="52.5" y2="66.8" />
                <circle cx="52.5" cy="34" r="8.2" />
                <rect x="1.2" y="18" width="13.5" height="32" />
                <rect x="90.3" y="18" width="13.5" height="32" />
              </g>
              {peladaPlayers.map((p) => (
                <motion.g
                  key={p.id}
                  animate={{ x: p.x, y: p.y }}
                  transition={reducedMotion ? { duration: 0 } : GINGA_TRANSITIONS.tacticalSpring}
                >
                  <circle
                    r="2.8"
                    fill={p.team === "a" ? "#2F6BFF" : "#E2E8F0"}
                    stroke={p.team === "a" ? "#93B4FF" : "#0B0E14"}
                    strokeWidth="0.4"
                  />
                  <text
                    y="1"
                    textAnchor="middle"
                    fill={p.team === "a" ? "#FFFFFF" : "#0B0E14"}
                    fontSize="2.35"
                    fontWeight="700"
                    fontFamily="monospace"
                  >
                    {p.label}
                  </text>
                </motion.g>
              ))}
            </svg>
            <div className="flex items-center justify-between border-t border-white/10 bg-[rgba(11,14,20,0.78)] px-3.5 py-2 font-mono text-[11px] text-[var(--color-text-secondary)]">
              <span>
                Formato {peladaFormat} · {peladaFormat === "5+1" ? "6 por time" : "7 por time"} (linha + goleiro)
              </span>
              <span className="text-[var(--color-text-muted)]">Ilustração</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-xs text-[var(--color-text-muted)]">
              Mobile-first · 15, 16 e 17 jogadores com reservas
            </span>
            <Link
              href="/competicoes"
              className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-[var(--radius-md)] bg-[var(--color-primary)] text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] transition-[background-color,transform] duration-[var(--duration-instant)] active:scale-[0.98]"
            >
              <span>Abrir Competições</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </article>

        {/* 2. GINGA PLAYBOOK (5 colunas — Exclusivamente 2D) */}
        <article className="lg:col-span-5 flex flex-col justify-between gap-6 rounded-[var(--radius-xl)] bg-[var(--color-bg-surface)] p-6 sm:p-8 border border-[rgba(100,116,139,0.22)]">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[var(--tracking-widest)] text-[var(--color-accent)]">
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Playbook · 2D</span>
              </div>
              <SegmentedControl
                ariaLabel="Alternar estrutura tática 2D"
                value={playbookShape}
                onChange={setPlaybookShape}
                options={[
                  { value: "4-3-3", label: "4-3-3" },
                  { value: "3-2-5", label: "3-2-5" },
                ]}
              />
            </div>

            <h3 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
              O jogo por trás do jogo.
            </h3>
            <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
              Explore filosofias, sistemas e movimentações que marcaram a história do futebol.
            </p>
          </div>

          {/* Prancheta 2D minimalista com transição entre 4-3-3 e 3-2-5 */}
          <div className="overflow-hidden rounded-[var(--radius-lg)] bg-[#0B1218] border border-[var(--color-border-subtle)]">
            <svg
              viewBox="0 0 105 68"
              className="block w-full h-auto"
              role="img"
              aria-label={`Prancheta 2D demonstrando estrutura ${playbookShape}`}
            >
              <g fill="none" stroke="rgba(100,116,139,0.34)" strokeWidth="0.35">
                <rect x="1.2" y="1.2" width="102.6" height="65.6" />
                <line x1="52.5" y1="1.2" x2="52.5" y2="66.8" />
                <circle cx="52.5" cy="34" r="9.15" />
                <line x1="35" y1="1.2" x2="35" y2="66.8" strokeDasharray="1.4 1.4" strokeOpacity="0.45" />
                <line x1="70" y1="1.2" x2="70" y2="66.8" strokeDasharray="1.4 1.4" strokeOpacity="0.45" />
              </g>
              {/* Setas curvas de transição para 3-2-5 */}
              {playbookShape === "3-2-5" && (
                <g fill="none" stroke="#00D1FF" strokeWidth="0.55" strokeDasharray="1.5 1.1" opacity="0.85">
                  <path d="M 31 11 Q 38 15 44 24" />
                  <path d="M 56 21 Q 64 21 72 23" />
                  <path d="M 56 47 Q 64 47 72 45" />
                </g>
              )}
              {playbookPlayers.map((p) => (
                <motion.g
                  key={p.id}
                  animate={{ x: p.x, y: p.y }}
                  transition={reducedMotion ? { duration: 0 } : GINGA_TRANSITIONS.tacticalSpring}
                >
                  <circle
                    r="2.6"
                    fill="#19202D"
                    stroke="#00D1FF"
                    strokeWidth="0.48"
                  />
                  <text
                    y="0.95"
                    textAnchor="middle"
                    fill="#F1F5F9"
                    fontSize="2.2"
                    fontWeight="600"
                    fontFamily="monospace"
                  >
                    {p.label}
                  </text>
                </motion.g>
              ))}
            </svg>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-xs text-[var(--color-text-muted)]">
              Exclusivamente 2D · Prancheta didática
            </span>
            <Link
              href="/playbook"
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-[var(--radius-md)] bg-[var(--color-bg-surface-elevated)] border border-[var(--color-border-default)] text-sm font-semibold text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-bg-surface-hover)] transition-colors"
            >
              <span>Abrir Playbook</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </article>

        {/* 3. GINGA VISION (Faixa panorâmica de 12 colunas — Técnico e cinematográfico) */}
        <article className="lg:col-span-12 grid grid-cols-1 gap-6 lg:grid-cols-12 items-center rounded-[var(--radius-xl)] bg-gradient-to-r from-[#0F141E] via-[#131822] to-[#0D131D] p-6 sm:p-8 border border-[rgba(47,107,255,0.24)]">
          <div className="lg:col-span-5 flex flex-col items-start gap-4">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[var(--tracking-widest)] text-[var(--color-primary-text)]">
              <Film className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Vision · Profissional & Assistido</span>
            </div>
            <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--color-text-primary)]">
              Enxergue além da jogada.
            </h3>
            <p className="text-sm sm:text-base text-[var(--color-text-secondary)] leading-relaxed">
              Analise lances, reconstrua momentos em 3D e explore decisões alternativas.
            </p>
            <ol className="flex flex-wrap gap-x-5 gap-y-1.5 font-mono text-xs text-[var(--color-text-secondary)]">
              <li><span className="text-[var(--color-primary-text)]">01</span> Vídeo local</li>
              <li><span className="text-[var(--color-primary-text)]">02</span> Campo 3D por momento</li>
              <li><span className="text-[var(--color-accent)]">03</span> Simulação independente</li>
            </ol>
            <Link
              href="/vision"
              className="mt-1 inline-flex items-center gap-2 min-h-[44px] px-5 rounded-[var(--radius-md)] bg-[var(--color-bg-surface-elevated)] border border-[var(--color-primary-border)] text-sm font-semibold text-[var(--color-text-primary)] hover:bg-[var(--color-primary-soft)] transition-colors"
            >
              <span>Abrir Vision</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="lg:col-span-7 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SegmentedControl
                ariaLabel="Alternar leitura ilustrativa do Vision"
                value={visionStage}
                onChange={setVisionStage}
                options={[
                  { value: "frame", label: "Leitura de enquadramento" },
                  { value: "tactical", label: "Projeção tática" },
                ]}
              />
              <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                Ilustração conceitual · Processamento local
              </span>
            </div>

            <div className="relative overflow-hidden rounded-[var(--radius-lg)] bg-[#0A0F17] border border-white/10">
              <svg
                viewBox="0 0 105 56"
                className="block w-full h-auto"
                role="img"
                aria-label={
                  visionStage === "frame"
                    ? "Ilustração conceitual de enquadramento de vídeo no Vision"
                    : "Ilustração conceitual de projeção espacial tática no Vision"
                }
              >
                {visionStage === "frame" ? (
                  <g fill="none" stroke="rgba(148,163,184,0.28)" strokeWidth="0.3">
                    {/* Perspectiva de transmissão (trapézio do gramado) */}
                    <polygon points="14,12 91,12 103,50 2,50" fill="rgba(16,37,28,0.45)" />
                    <line x1="52.5" y1="12" x2="52.5" y2="50" />
                    <ellipse cx="52.5" cy="30" rx="11" ry="5.2" />
                    {/* Retícula de câmera */}
                    <path d="M 6 10 L 6 6 L 10 6 M 95 6 L 99 6 L 99 10 M 6 46 L 6 50 L 10 50 M 95 50 L 99 50 L 99 46" stroke="#2F6BFF" strokeWidth="0.45" />
                  </g>
                ) : (
                  <g fill="none" stroke="rgba(226,232,240,0.34)" strokeWidth="0.3">
                    <rect x="2" y="3" width="101" height="50" fill="rgba(15,35,26,0.52)" />
                    <line x1="52.5" y1="3" x2="52.5" y2="53" />
                    <circle cx="52.5" cy="28" r="8" />
                    <rect x="86" y="12" width="17" height="32" />
                    <rect x="61" y="10" width="22" height="14" fill="rgba(0,209,255,0.12)" stroke="rgba(0,209,255,0.5)" strokeDasharray="1.2 1" />
                  </g>
                )}

                {/* Linha de análise entre portador e infiltração */}
                <motion.line
                  animate={{
                    x1: visionNodes[0]!.x,
                    y1: visionNodes[0]!.y,
                    x2: visionNodes[1]!.x,
                    y2: visionNodes[1]!.y,
                  }}
                  transition={reducedMotion ? { duration: 0 } : GINGA_TRANSITIONS.context}
                  stroke="#00D1FF"
                  strokeWidth="0.55"
                  strokeDasharray="1.6 1.1"
                />

                {visionNodes.map((node, idx) => (
                  <motion.g
                    key={node.id}
                    animate={{ x: node.x, y: node.y }}
                    transition={reducedMotion ? { duration: 0 } : GINGA_TRANSITIONS.tacticalSpring}
                  >
                    <circle
                      r="2.4"
                      fill={idx < 3 ? "#2F6BFF" : "#E2E8F0"}
                      stroke={idx === 0 ? "#00D1FF" : "rgba(255,255,255,0.5)"}
                      strokeWidth="0.4"
                    />
                    <text
                      y="0.85"
                      textAnchor="middle"
                      fill={idx < 3 ? "#FFFFFF" : "#0B0E14"}
                      fontSize="2"
                      fontWeight="700"
                      fontFamily="monospace"
                    >
                      {node.num}
                    </text>
                  </motion.g>
                ))}
              </svg>

              {/* Linha temporal ilustrativa inspirada em suíte profissional */}
              <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-[rgba(11,14,20,0.85)] px-3.5 py-2 font-mono text-[11px] text-[var(--color-text-secondary)]">
                <span>
                  {visionStage === "frame"
                    ? "MODO 01 · Enquadramento e marcações manuais"
                    : "MODO 02 · Momento calibrado no plano tático"}
                </span>
                <span className="hidden sm:inline text-[var(--color-accent)]">
                  30–60 s · local
                </span>
              </div>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
