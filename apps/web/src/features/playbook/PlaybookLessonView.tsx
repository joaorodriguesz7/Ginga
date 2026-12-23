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
  Eye,
  Info,
} from "lucide-react";
import {
  PLAYBOOK_CHAPTER_META,
  PLAYBOOK_CHAPTER_ORDER,
  PLAYBOOK_PHASE_LABELS,
  type PlaybookChapterKey,
  type PlaybookEnrichedLesson,
  type PlaybookLessonChapters,
} from "@ginga/contracts";
import {
  formatCoachQuoteCredit,
  getStepStartTimesMs,
  getSourceDomainLabel,
} from "@ginga/domain";
import { Button, useToast } from "@/design-system";
import {
  readPlaybookLessonProgress,
  savePlaybookLessonProgress,
} from "@/lib/playbook/progressStorage";
import { PlaybookBoard2D } from "./PlaybookBoard2D";
import { PlaybookHistoricalMedia } from "./PlaybookHistoricalMedia";

export interface PlaybookLessonViewProps {
  enriched: PlaybookEnrichedLesson;
  chapters: PlaybookLessonChapters;
}

/**
 * Aula completa em 12 passos (3 capítulos × 4 passos) — concentrada na prancheta 2D.
 * Cabeçalho editorial enxuto e faixa de capítulos sublinhada mantêm a prancheta 2D e os
 * controles de reprodução integralmente visíveis em 1440×900 e 390×844.
 */
export function PlaybookLessonView({
  enriched,
  chapters,
}: PlaybookLessonViewProps) {
  const { lesson, plus, indexNumber, analysisSources, contextSource, photo } =
    enriched;
  const searchParams = useSearchParams();
  const { pushToast } = useToast();

  const [activeChapter, setActiveChapter] =
    React.useState<PlaybookChapterKey>("preparation");
  const [initialTimeMs, setInitialTimeMs] = React.useState(0);
  const [chapterSwitchNonce, setChapterSwitchNonce] = React.useState(0);
  const [currentStep, setCurrentStep] = React.useState<0 | 1 | 2 | 3>(0);
  const [resumedNotice, setResumedNotice] = React.useState<string | null>(null);
  const [transitionNotice, setTransitionNotice] = React.useState<string | null>(
    null
  );
  const [sourcesOpen, setSourcesOpen] = React.useState(false);

  const lastKnownTimeRef = React.useRef(0);

  // Restaura progresso salvo (v2 ou migrado de v1 -> capítulo 2) sempre pausado, inclusive em t=0
  React.useEffect(() => {
    const saved = readPlaybookLessonProgress(lesson.slug);
    if (saved) {
      const targetScene = chapters[saved.chapter];
      const starts = getStepStartTimesMs(targetScene);
      const validTime =
        saved.timeMs >= 0 ? saved.timeMs : starts[saved.stepIndex as 0 | 1 | 2 | 3];
      setActiveChapter(saved.chapter);
      setInitialTimeMs(validTime);
      setCurrentStep(saved.stepIndex as 0 | 1 | 2 | 3);
      lastKnownTimeRef.current = validTime;
      setChapterSwitchNonce((n) => n + 1);
      const meta = PLAYBOOK_CHAPTER_META[saved.chapter];
      const globalStep = meta.stepOffset + saved.stepIndex + 1;
      setResumedNotice(
        `Retomado pausado · Capítulo ${meta.number} de 3, Passo ${globalStep} de 12.`
      );
    }
  }, [lesson.slug, chapters]);

  const activeScene = chapters[activeChapter];
  const activeChapterMeta = PLAYBOOK_CHAPTER_META[activeChapter];

  const activeChapterTitle =
    activeChapter === "preparation"
      ? plus.preparation.title
      : activeChapter === "mechanism"
        ? lesson.title
        : plus.response.title;

  const activeSteps: readonly [string, string, string, string] =
    activeChapter === "preparation"
      ? plus.preparation.steps
      : activeChapter === "mechanism"
        ? lesson.steps
        : plus.response.steps;

  const handlePersist = React.useCallback(
    (stepIndex: 0 | 1 | 2 | 3, timeMs: number) => {
      lastKnownTimeRef.current = timeMs;
      savePlaybookLessonProgress({
        slug: lesson.slug,
        title: plus.headline,
        team: lesson.team,
        period: lesson.period,
        chapter: activeChapter,
        stepIndex,
        timeMs,
      });
    },
    [lesson.slug, plus.headline, lesson.team, lesson.period, activeChapter]
  );

  const switchToChapter = React.useCallback(
    (
      nextChapter: PlaybookChapterKey,
      targetStepIndex: 0 | 1 | 2 | 3,
      announce: boolean
    ) => {
      const nextScene = chapters[nextChapter];
      const starts = getStepStartTimesMs(nextScene);
      const targetTimeMs = starts[targetStepIndex];
      const meta = PLAYBOOK_CHAPTER_META[nextChapter];
      const nextTitle =
        nextChapter === "preparation"
          ? plus.preparation.title
          : nextChapter === "mechanism"
            ? lesson.title
            : plus.response.title;

      setActiveChapter(nextChapter);
      setInitialTimeMs(targetTimeMs);
      setCurrentStep(targetStepIndex);
      lastKnownTimeRef.current = targetTimeMs;
      setChapterSwitchNonce((n) => n + 1);
      setTransitionNotice(
        announce
          ? `Novo recorte tático · Capítulo ${meta.number} de 3 (${meta.label}): ${nextTitle}`
          : null
      );

      savePlaybookLessonProgress({
        slug: lesson.slug,
        title: plus.headline,
        team: lesson.team,
        period: lesson.period,
        chapter: nextChapter,
        stepIndex: targetStepIndex,
        timeMs: targetTimeMs,
      });
    },
    [
      chapters,
      lesson.slug,
      lesson.title,
      lesson.team,
      lesson.period,
      plus.headline,
      plus.preparation.title,
      plus.response.title,
    ]
  );

  const chapterIdx = PLAYBOOK_CHAPTER_ORDER.indexOf(activeChapter);
  const hasPrevChapter = chapterIdx > 0;
  const hasNextChapter = chapterIdx < PLAYBOOK_CHAPTER_ORDER.length - 1;

  const handleRequestPrevChapter = React.useCallback(() => {
    if (!hasPrevChapter) return;
    const prevKey = PLAYBOOK_CHAPTER_ORDER[chapterIdx - 1]!;
    switchToChapter(prevKey, 3, true);
  }, [hasPrevChapter, chapterIdx, switchToChapter]);

  const handleRequestNextChapter = React.useCallback(() => {
    if (!hasNextChapter) return;
    const nextKey = PLAYBOOK_CHAPTER_ORDER[chapterIdx + 1]!;
    switchToChapter(nextKey, 0, true);
  }, [hasNextChapter, chapterIdx, switchToChapter]);

  const handleManualBookmark = () => {
    const ok = savePlaybookLessonProgress({
      slug: lesson.slug,
      title: plus.headline,
      team: lesson.team,
      period: lesson.period,
      chapter: activeChapter,
      stepIndex: currentStep,
      timeMs: lastKnownTimeRef.current,
    });
    const globalStep = activeChapterMeta.stepOffset + currentStep + 1;
    pushToast({
      title: ok ? "Progresso salvo" : "Armazenamento local indisponível",
      description: ok
        ? `Capítulo ${activeChapterMeta.number}/3 · Passo ${globalStep}/12 pronto para retomada.`
        : "Você pode continuar estudando normalmente nesta sessão.",
      tone: ok ? "success" : "info",
    });
  };

  const backHref = React.useMemo(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("modelo", lesson.slug);
    const qs = params.toString();
    return qs ? `/playbook?${qs}` : `/playbook?modelo=${lesson.slug}`;
  }, [searchParams, lesson.slug]);

  const quoteCredit = plus.coachQuote
    ? formatCoachQuoteCredit(plus.coachQuote)
    : null;

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-3 px-4 pt-2 pb-10 sm:px-6 lg:px-12 lg:pt-4">
      {/* Cabeçalho editorial compacto: deixa a prancheta 2D imediatamente no centro da tela */}
      <header className="flex flex-col gap-1.5 border-b border-[var(--color-border-default)] pb-2.5 lg:flex-row lg:items-end lg:justify-between lg:gap-6">
        <div className="min-w-0 flex flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Link
              href={backHref}
              className="inline-flex min-h-[34px] items-center gap-1 text-xs font-semibold text-[var(--color-primary-text)] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Voltar ao índice</span>
            </Link>
            <span className="text-[var(--color-border-strong)]" aria-hidden="true">
              ·
            </span>
            <span className="font-mono text-[11px] uppercase tracking-[0.07em] text-[var(--color-text-secondary)]">
              {lesson.team} / {lesson.period} · {lesson.coach}
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <h1 className="ginga-lesson-title inline-flex flex-wrap items-baseline gap-x-2.5 !text-[clamp(1.75rem,2.9vw,2.75rem)]">
              <span className="order-2 ginga-lesson-title-num">
                {String(indexNumber).padStart(2, "0")}
              </span>
              <span className="order-1">{plus.headline}</span>
            </h1>
            <span className="font-mono text-xs text-[var(--color-text-muted)]">
              {plus.formation} · {PLAYBOOK_PHASE_LABELS[lesson.phase]}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {resumedNotice && (
            <div
              role="status"
              className="inline-flex items-center gap-1.5 border-l-2 border-[var(--color-primary-text)] pl-2.5 text-xs text-[var(--color-text-secondary)]"
            >
              <Info
                className="h-3.5 w-3.5 text-[var(--color-primary-text)] shrink-0"
                aria-hidden="true"
              />
              <span>{resumedNotice}</span>
            </div>
          )}
        </div>
      </header>

      {/* Seletor sublinhado dos 3 capítulos (Passos 1-4 / 5-8 / 9-12) */}
      <section aria-label="Capítulos da aula em 12 passos">
        <div className="grid grid-cols-3 border-b border-[var(--color-border-subtle)]">
          {PLAYBOOK_CHAPTER_ORDER.map((key) => {
            const meta = PLAYBOOK_CHAPTER_META[key];
            const active = activeChapter === key;
            const chTitle =
              key === "preparation"
                ? plus.preparation.title
                : key === "mechanism"
                  ? lesson.title
                  : plus.response.title;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => switchToChapter(key, 0, true)}
                className={`relative flex flex-col gap-0.5 px-2 sm:px-3.5 py-2 text-left transition-colors cursor-pointer ${
                  active
                    ? "text-[var(--color-text-primary)]"
                    : "text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.07em]">
                  <span
                    className={
                      active
                        ? "text-[var(--color-primary-text)] font-bold"
                        : ""
                    }
                  >
                    0{meta.number} · {meta.label}
                  </span>
                  <span className="hidden sm:inline tabular-nums">
                    Passos {meta.stepRange}
                  </span>
                </div>
                <span className="hidden sm:block text-xs font-semibold leading-snug truncate">
                  {chTitle}
                </span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2.5px] bg-[var(--color-primary)]"
                  />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Prancheta 2D dominante (esquerda) + filete + Passos do capítulo & contexto (direita) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_348px] lg:gap-0 items-start">
        <div className="min-w-0 flex flex-col gap-4 lg:border-r lg:border-[var(--color-border-subtle)] lg:pr-8">
          <div className="min-w-0 w-full lg:max-w-[740px]">
            <PlaybookBoard2D
              lesson={lesson}
              scene={activeScene}
              stepDescriptions={activeSteps}
              chapter={activeChapter}
              chapterTitle={activeChapterTitle}
              mode="study"
              initialTimeMs={initialTimeMs}
              resetNonce={`${lesson.slug}-${activeChapter}-${chapterSwitchNonce}`}
              hasPrevChapter={hasPrevChapter}
              hasNextChapter={hasNextChapter}
              onRequestPrevChapter={handleRequestPrevChapter}
              onRequestNextChapter={handleRequestNextChapter}
              transitionNotice={transitionNotice}
              onStepChange={setCurrentStep}
              onPersistCheckpoint={handlePersist}
            />
          </div>

          {/* Pergunta central + Onde olhar em grade editorial de filetes */}
          <div className="grid grid-cols-1 gap-4 border-t border-[var(--color-border-subtle)] pt-4 sm:grid-cols-2">
            <div className="border-l-2 border-[var(--color-primary)] pl-3.5">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.09em] text-[var(--color-primary-text)]">
                Pergunta central
              </span>
              <p className="mt-1 text-sm font-semibold text-[var(--color-text-primary)] leading-snug">
                {lesson.question}
              </p>
              <p className="mt-1 text-xs text-[var(--color-text-secondary)] leading-relaxed">
                {activeScene.contextSummary}
              </p>
            </div>

            <div className="border-l border-[var(--color-border-default)] pl-3.5">
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.09em] text-[var(--color-accent)]">
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Onde olhar</span>
              </div>
              <p className="mt-1 text-sm text-[var(--color-text-primary)] leading-snug">
                {plus.watchFor}
              </p>
            </div>
          </div>

          {/* Contexto editorial, citação e foto histórica abaixo da prancheta (sem empurrar a aula) */}
          <section
            aria-label="Contexto histórico e arquivo"
            className="grid grid-cols-1 gap-4 border-t border-[var(--color-border-subtle)] pt-4 md:grid-cols-[minmax(0,1fr)_260px] items-start"
          >
            <div className="flex flex-col gap-2">
              <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
                {plus.summary}
              </p>
              {plus.coachQuote && quoteCredit && (
                <blockquote className="border-l-2 border-[var(--color-primary)] pl-3 py-0.5">
                  <p className="ginga-quote">“{plus.coachQuote.text}”</p>
                  <footer className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--color-text-muted)]">
                    <span className="font-medium text-[var(--color-text-secondary)]">
                      — {quoteCredit.speakerLabel}
                    </span>
                    {quoteCredit.noteLabel && (
                      <span>({quoteCredit.noteLabel})</span>
                    )}
                    <span>· {plus.coachQuote.context}</span>
                    <a
                      href={plus.coachQuote.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[var(--color-primary-text)] hover:underline"
                    >
                      <span>{getSourceDomainLabel(plus.coachQuote.url)}</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </footer>
                </blockquote>
              )}
            </div>
            <PlaybookHistoricalMedia
              key={lesson.slug}
              photo={photo}
              team={lesson.team}
              period={lesson.period}
              formation={plus.formation}
            />
          </section>
        </div>

        {/* Coluna lateral direita: 4 passos do capítulo, princípios, risco, salvar ponto, fontes */}
        <aside className="flex flex-col gap-4 lg:pl-7">
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.09em] text-[var(--color-text-primary)]">
                Cap. {activeChapterMeta.number} · {activeChapterMeta.label}
              </h2>
              <span className="font-mono text-[11px] text-[var(--color-text-muted)] tabular-nums">
                Passos {activeChapterMeta.stepRange}
              </span>
            </div>

            <ol className="divide-y divide-[var(--color-border-subtle)] border-y border-[var(--color-border-subtle)]">
              {activeSteps.map((text, idx) => {
                const active = currentStep === idx;
                const globalStep = activeChapterMeta.stepOffset + idx + 1;
                return (
                  <li key={idx}>
                    <button
                      type="button"
                      onClick={() =>
                        switchToChapter(
                          activeChapter,
                          idx as 0 | 1 | 2 | 3,
                          false
                        )
                      }
                      aria-current={active ? "step" : undefined}
                      className={`relative flex w-full items-start gap-2.5 px-2.5 py-2.5 text-left text-xs leading-relaxed transition-colors cursor-pointer ${
                        active
                          ? "bg-[var(--color-primary-soft)] text-[var(--color-text-primary)] font-medium"
                          : "bg-transparent text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-text-primary)]"
                      }`}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-0 left-0 w-[3px] bg-[var(--color-primary)]"
                        />
                      )}
                      <span
                        className={`font-mono text-[11px] font-semibold tabular-nums shrink-0 ${
                          active
                            ? "text-[var(--color-primary-text)]"
                            : "text-[var(--color-text-muted)]"
                        }`}
                      >
                        {String(globalStep).padStart(2, "0")}
                      </span>
                      <span>{text}</span>
                    </button>
                  </li>
                );
              })}
            </ol>

            <Button
              variant="secondary"
              size="md"
              fullWidth
              leftIcon={<BookmarkCheck className="h-4 w-4" />}
              onClick={handleManualBookmark}
            >
              Salvar ponto para retomar
            </Button>
          </div>

          {/* Quatro princípios */}
          <div className="border-t border-[var(--color-border-subtle)] pt-3.5">
            <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.09em] text-[var(--color-text-muted)]">
              Quatro princípios
            </h3>
            <ul className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
              {plus.principles.map((p, idx) => (
                <li
                  key={idx}
                  className="flex items-baseline gap-2 text-xs text-[var(--color-text-primary)]"
                >
                  <span className="font-mono text-[10px] font-semibold text-[var(--color-primary-text)] shrink-0">
                    0{idx + 1}
                  </span>
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Glossário no contexto */}
          {activeScene.glossaryTip && (
            <div className="border-t border-[var(--color-border-subtle)] pt-3.5 text-xs">
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--color-accent)]">
                No contexto · {activeScene.glossaryTip.term}
              </span>
              <p className="mt-1 text-[var(--color-text-secondary)] leading-relaxed">
                {activeScene.glossaryTip.explanation}
              </p>
            </div>
          )}

          {/* Risco e contramedida */}
          <div className="border-t border-[var(--color-border-subtle)] pt-3.5 flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5 text-[var(--color-warning)]">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em]">
                Risco e contramedida
              </h2>
            </div>
            <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
              {lesson.risk}
            </p>
          </div>

          {/* Fontes e créditos recolhíveis */}
          <div className="border-t border-[var(--color-border-subtle)] pt-3 flex flex-col gap-2.5">
            <button
              type="button"
              aria-expanded={sourcesOpen}
              onClick={() => setSourcesOpen((v) => !v)}
              className="flex min-h-[38px] items-center justify-between gap-2 text-left text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer"
            >
              <span>Fontes e créditos ({analysisSources.length + 1})</span>
              {sourcesOpen ? (
                <ChevronUp
                  className="h-4 w-4 text-[var(--color-text-muted)]"
                  aria-hidden="true"
                />
              ) : (
                <ChevronDown
                  className="h-4 w-4 text-[var(--color-text-muted)]"
                  aria-hidden="true"
                />
              )}
            </button>

            {sourcesOpen && (
              <div className="flex flex-col gap-3 text-xs">
                <div>
                  <h3 className="font-mono text-[10px] uppercase tracking-wider text-[var(--color-text-muted)]">
                    Análise tática
                  </h3>
                  <ul className="mt-1.5 flex flex-col gap-1.5">
                    {analysisSources.map((url) => (
                      <li key={url}>
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-[var(--color-primary-text)] hover:underline break-all"
                        >
                          <ExternalLink
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{getSourceDomainLabel(url)}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="border-t border-[var(--color-border-subtle)] pt-2.5">
                  <h3 className="font-mono text-[10px] uppercase tracking-wider text-[var(--color-text-muted)]">
                    Leitura histórica (contexto)
                  </h3>
                  <a
                    href={contextSource}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1.5 text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:underline break-all"
                  >
                    <ExternalLink
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{getSourceDomainLabel(contextSource)}</span>
                  </a>
                </div>

                {photo && (
                  <div className="border-t border-[var(--color-border-subtle)] pt-2.5 text-[11px] text-[var(--color-text-muted)] leading-relaxed">
                    <strong className="text-[var(--color-text-secondary)]">
                      Foto histórica:
                    </strong>{" "}
                    {photo.author ? `${photo.author} · ` : ""}
                    {photo.license && photo.licenseUrl ? (
                      <>
                        <a
                          href={photo.licenseUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[var(--color-primary-text)] hover:underline"
                        >
                          {photo.license}
                        </a>
                        {photo.sourceUrl ? " · " : ""}
                      </>
                    ) : photo.license ? (
                      <>
                        {photo.license}
                        {photo.sourceUrl ? " · " : ""}
                      </>
                    ) : null}
                    {photo.sourceUrl && (
                      <>
                        <a
                          href={photo.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[var(--color-primary-text)] hover:underline"
                        >
                          Fonte original
                        </a>
                        {" · "}
                      </>
                    )}
                    {photo.modifications}
                  </div>
                )}
              </div>
            )}

            <p className="text-[11px] text-[var(--color-text-muted)] leading-relaxed">
              <strong className="text-[var(--color-text-secondary)]">
                Ilustração tática inspirada no modelo histórico.
              </strong>{" "}
              Recorte tático ilustrativo — a campanha e o treinador são históricos; as
              trajetórias são didáticas.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
