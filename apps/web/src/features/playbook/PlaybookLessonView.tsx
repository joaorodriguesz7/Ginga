"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BookmarkCheck,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Info,
} from "lucide-react";
import {
  PLAYBOOK_PHASE_LABELS,
  type PlaybookLesson,
  type PlaybookScene,
} from "@ginga/contracts";
import { getSourceDomainLabel } from "@ginga/domain";
import { Badge, Button, Surface, useToast } from "@/design-system";
import {
  readPlaybookLessonProgress,
  savePlaybookLessonProgress,
} from "@/lib/playbook/progressStorage";
import { PlaybookBoard2D } from "./PlaybookBoard2D";

export interface PlaybookLessonViewProps {
  lesson: PlaybookLesson;
  scene: PlaybookScene;
}

export function PlaybookLessonView({ lesson, scene }: PlaybookLessonViewProps) {
  const searchParams = useSearchParams();
  const { pushToast } = useToast();

  const [initialTimeMs, setInitialTimeMs] = React.useState(0);
  const [resumedNotice, setResumedNotice] = React.useState<string | null>(null);
  const [currentStep, setCurrentStep] = React.useState<0 | 1 | 2 | 3>(0);
  const [sourcesOpen, setSourcesOpen] = React.useState(false);

  const lastKnownTimeRef = React.useRef(0);

  // Restaura progresso salvo pausado após hidratação
  React.useEffect(() => {
    const saved = readPlaybookLessonProgress(lesson.slug);
    if (saved && saved.timeMs > 0) {
      setInitialTimeMs(saved.timeMs);
      setCurrentStep(saved.stepIndex as 0 | 1 | 2 | 3);
      lastKnownTimeRef.current = saved.timeMs;
      setResumedNotice(`Retomado pausado na Etapa ${saved.stepIndex + 1}/4.`);
    }
  }, [lesson.slug]);

  const handlePersist = React.useCallback(
    (stepIndex: 0 | 1 | 2 | 3, timeMs: number) => {
      lastKnownTimeRef.current = timeMs;
      savePlaybookLessonProgress({
        slug: lesson.slug,
        title: lesson.title,
        team: lesson.team,
        period: lesson.period,
        stepIndex,
        timeMs,
      });
    },
    [lesson.slug, lesson.title, lesson.team, lesson.period]
  );

  const handleManualBookmark = () => {
    const ok = savePlaybookLessonProgress({
      slug: lesson.slug,
      title: lesson.title,
      team: lesson.team,
      period: lesson.period,
      stepIndex: currentStep,
      timeMs: lastKnownTimeRef.current,
    });
    pushToast({
      title: ok ? "Progresso da aula salvo" : "Armazenamento local indisponível",
      description: ok
        ? `Etapa ${currentStep + 1}/4 disponível para retomada na tela inicial.`
        : "Você pode continuar estudando normalmente nesta sessão.",
      tone: ok ? "success" : "info",
    });
  };

  const backHref = React.useMemo(() => {
    const qs = searchParams.toString();
    return qs ? `/playbook?${qs}` : "/playbook";
  }, [searchParams]);

  return (
    <div className="mx-auto flex w-full max-w-[var(--container-xl)] flex-col gap-6 px-4 pt-5 pb-12 sm:px-6 sm:pt-8 lg:px-8">
      {/* Navegação de retorno preservando busca/filtros */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] text-xs font-medium text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Voltar à biblioteca</span>
        </Link>

        <div className="flex flex-wrap items-center gap-1.5">
          {lesson.collection === "brasileirao" ? (
            <Badge tone="primary">BRASILEIRÃO · #{lesson.rank}</Badge>
          ) : (
            <Badge tone="neutral">MODELO MUNDIAL</Badge>
          )}
          <Badge tone="accent">{PLAYBOOK_PHASE_LABELS[lesson.phase]}</Badge>
          <Badge tone="neutral">{lesson.period}</Badge>
        </div>
      </div>

      {/* 1. Pergunta central e breve explicação de como o time criava vantagem */}
      <header className="flex flex-col gap-3">
        <div>
          <span className="font-mono text-xs uppercase tracking-[var(--tracking-wide)] text-[var(--color-primary-text)]">
            {lesson.team} · {lesson.coach} ({lesson.period})
          </span>
          <h1 className="mt-1 font-display text-2xl sm:text-4xl font-bold tracking-tight text-[var(--color-text-primary)]">
            {lesson.title}
          </h1>
        </div>

        <div className="rounded-[var(--radius-lg)] border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-4 py-3.5">
          <span className="font-mono text-[10px] uppercase tracking-[var(--tracking-widest)] text-[var(--color-primary-text)]">
            Pergunta central
          </span>
          <p className="mt-1 text-base sm:text-lg font-semibold text-[var(--color-text-primary)] leading-snug">
            {lesson.question}
          </p>
          <p className="mt-1.5 text-xs sm:text-sm text-[var(--color-text-secondary)] leading-relaxed">
            {scene.contextSummary}
          </p>
        </div>

        {resumedNotice && (
          <div
            role="status"
            className="inline-flex items-center gap-2 self-start rounded-full border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] px-3 py-1 text-xs text-[var(--color-text-secondary)]"
          >
            <Info className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
            <span>{resumedNotice}</span>
          </div>
        )}
      </header>

      {/* 2. Campo 2D amplo + coluna lateral de etapas, risco e contexto */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <Surface elevation="surface" padding="md" className="lg:col-span-8">
          <PlaybookBoard2D
            lesson={lesson}
            scene={scene}
            initialTimeMs={initialTimeMs}
            onStepChange={setCurrentStep}
            onPersistCheckpoint={handlePersist}
          />
        </Surface>

        <div className="lg:col-span-4 flex flex-col gap-4">
          {/* Sequência textual equivalente às 4 etapas */}
          <Surface elevation="surface" padding="md" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">
                Quatro etapas da jogada
              </h2>
              <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                {scene.scopeNote}
              </span>
            </div>

            <ol className="flex flex-col gap-2">
              {lesson.steps.map((text, idx) => {
                const active = currentStep === idx;
                return (
                  <li
                    key={idx}
                    className={`rounded-[var(--radius-md)] border px-3 py-2.5 text-xs leading-relaxed transition-colors ${
                      active
                        ? "border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] text-[var(--color-text-primary)]"
                        : "border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] text-[var(--color-text-secondary)]"
                    }`}
                  >
                    <span className="font-mono text-[10px] font-semibold text-[var(--color-primary-text)] mr-1.5">
                      0{idx + 1}
                    </span>
                    <span>{text}</span>
                  </li>
                );
              })}
            </ol>

            {scene.glossaryTip && (
              <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] p-3 text-xs">
                <span className="font-mono text-[10px] uppercase text-[var(--color-accent)]">
                  No contexto · {scene.glossaryTip.term}
                </span>
                <p className="mt-1 text-[var(--color-text-secondary)] leading-relaxed">
                  {scene.glossaryTip.explanation}
                </p>
              </div>
            )}

            <Button
              variant="secondary"
              size="md"
              fullWidth
              leftIcon={<BookmarkCheck className="h-4 w-4" />}
              onClick={handleManualBookmark}
            >
              Salvar ponto para retomar
            </Button>
          </Surface>

          {/* 4. Risco e o que o adversário poderia explorar */}
          <Surface
            elevation="surface"
            padding="md"
            className="flex flex-col gap-2 border-[var(--color-warning-border)]"
          >
            <div className="flex items-center gap-2 text-[#FCD34D]">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <h2 className="text-sm font-semibold">Risco e contramedida</h2>
            </div>
            <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] leading-relaxed">
              {lesson.risk}
            </p>
          </Surface>

          {/* 5. Fontes recolhíveis + aviso de ilustração tática */}
          <Surface elevation="base" padding="md" className="flex flex-col gap-3">
            <button
              type="button"
              aria-expanded={sourcesOpen}
              onClick={() => setSourcesOpen((v) => !v)}
              className="flex items-center justify-between gap-2 text-left text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer"
            >
              <span>Fontes de contexto ({lesson.sources.length})</span>
              {sourcesOpen ? (
                <ChevronUp className="h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />
              )}
            </button>

            {sourcesOpen && (
              <ul className="flex flex-col gap-2">
                {lesson.sources.map((url) => (
                  <li key={url}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-[var(--color-primary-text)] hover:underline break-all"
                    >
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{getSourceDomainLabel(url)}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}

            <p className="border-t border-[var(--color-border-subtle)] pt-2.5 text-[11px] text-[var(--color-text-muted)] leading-relaxed">
              <strong className="text-[var(--color-text-secondary)]">
                Ilustração tática inspirada no modelo histórico.
              </strong>{" "}
              A campanha e o treinador são históricos; as trajetórias são didáticas.
            </p>
          </Surface>
        </div>
      </div>
    </div>
  );
}
