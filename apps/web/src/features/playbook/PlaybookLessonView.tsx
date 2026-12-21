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
import { Badge, Button, Surface, useToast } from "@/design-system";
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
    <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-5 px-4 pt-4 pb-12 sm:px-6 lg:px-8">
      {/* Navegação de retorno preservando filtros e filosofia selecionada */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] text-xs font-medium text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Voltar ao índice</span>
        </Link>

        <div className="flex flex-wrap items-center gap-1.5">
          {lesson.collection === "brasileirao" ? (
            <Badge tone="primary">BRASILEIRÃO · #{lesson.rank}</Badge>
          ) : (
            <Badge tone="neutral">MODELO MUNDIAL</Badge>
          )}
          <Badge tone="accent">{PLAYBOOK_PHASE_LABELS[lesson.phase]}</Badge>
          <Badge tone="neutral">{plus.formation}</Badge>
        </div>
      </div>

      {/* Cabeçalho editorial da aula + foto histórica verificada */}
      <header className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-4 sm:p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between md:gap-6">
          <div className="min-w-0 flex-1 flex flex-col gap-2.5">
            <span className="font-mono text-xs uppercase tracking-[var(--tracking-wide)] text-[var(--color-primary-text)]">
              {lesson.team} · {lesson.coach} ({lesson.period})
            </span>
            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[var(--color-text-primary)] leading-tight">
              <span className="font-mono text-[#2F6BFF] mr-2.5 tabular-nums">
                {String(indexNumber).padStart(2, "0")}
              </span>{" "}
              {plus.headline}
            </h1>
            <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
              {plus.summary}
            </p>

            {plus.coachQuote && quoteCredit && (
              <blockquote className="border-l-2 border-[#2F6BFF] pl-3.5 py-0.5">
                <p className="font-serif italic text-sm sm:text-base text-[var(--color-text-primary)] leading-snug">
                  “{plus.coachQuote.text}”
                </p>
                <footer className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--color-text-muted)]">
                  <span className="font-medium text-[var(--color-text-secondary)]">
                    — {quoteCredit.speakerLabel}
                  </span>
                  {quoteCredit.noteLabel && <span>({quoteCredit.noteLabel})</span>}
                  <span>· {plus.coachQuote.context}</span>
                  <a
                    href={plus.coachQuote.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#60A5FA] hover:underline"
                  >
                    <span>{getSourceDomainLabel(plus.coachQuote.url)}</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </footer>
              </blockquote>
            )}

            {resumedNotice && (
              <div
                role="status"
                className="inline-flex items-center gap-2 self-start rounded-full border border-[var(--color-border-default)] bg-[var(--color-bg-canvas)] px-3 py-1 text-xs text-[var(--color-text-secondary)]"
              >
                <Info
                  className="h-3.5 w-3.5 text-[var(--color-accent)] shrink-0"
                  aria-hidden="true"
                />
                <span>{resumedNotice}</span>
              </div>
            )}
          </div>

          <div className="w-full md:w-[34%] md:max-w-[340px] shrink-0">
            <PlaybookHistoricalMedia
              key={lesson.slug}
              photo={photo}
              team={lesson.team}
              period={lesson.period}
              formation={plus.formation}
            />
          </div>
        </div>
      </header>

      {/* Seletor direto dos 3 capítulos (12 passos em recortes didáticos independentes) */}
      <section aria-label="Capítulos da aula em 12 passos">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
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
                className={`flex min-h-[60px] flex-col justify-between gap-1 rounded-[var(--radius-md)] border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                  active
                    ? "border-[#2F6BFF] bg-[rgba(47,107,255,0.16)] text-white"
                    : "border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)] hover:text-white"
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider">
                  <span className={active ? "text-[#60A5FA] font-semibold" : ""}>
                    0{meta.number} · {meta.label}
                  </span>
                  <span className="text-[var(--color-text-muted)]">
                    Passos {meta.stepRange}
                  </span>
                </div>
                <span className="text-xs sm:text-sm font-semibold leading-snug line-clamp-1">
                  {chTitle}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Prancheta 2D ampla + coluna de leitura dos 4 passos do capítulo, princípios, risco e fontes */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8 flex flex-col gap-4">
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

          {/* Pergunta central + Onde olhar no ponto de decisão */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-[var(--radius-lg)] border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] p-4">
              <span className="font-mono text-[10px] uppercase tracking-[var(--tracking-widest)] text-[#93B4FF]">
                Pergunta central
              </span>
              <p className="mt-1 text-sm font-semibold text-white leading-snug">
                {lesson.question}
              </p>
              <p className="mt-1.5 text-xs text-[var(--color-text-secondary)] leading-relaxed">
                {activeScene.contextSummary}
              </p>
            </div>

            <div className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-4">
              <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[var(--tracking-widest)] text-[var(--color-accent)]">
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Onde olhar</span>
              </div>
              <p className="mt-1.5 text-sm text-[var(--color-text-primary)] leading-relaxed">
                {plus.watchFor}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 flex flex-col gap-4">
          {/* Lista sincronizada dos 4 passos do capítulo atual */}
          <Surface elevation="surface" padding="md" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">
                Cap. {activeChapterMeta.number} · {activeChapterMeta.label}
              </h2>
              <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                Passos {activeChapterMeta.stepRange}
              </span>
            </div>

            <ol className="flex flex-col gap-2">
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
                      className={`w-full rounded-[var(--radius-md)] border px-3 py-2.5 text-left text-xs leading-relaxed transition-colors cursor-pointer ${
                        active
                          ? "border-[#2F6BFF] bg-[rgba(47,107,255,0.16)] text-white"
                          : "border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] text-[var(--color-text-secondary)] hover:text-white"
                      }`}
                    >
                      <span className="font-mono text-[10px] font-semibold text-[#60A5FA] mr-1.5">
                        {String(globalStep).padStart(2, "0")}
                      </span>
                      <span>{text}</span>
                    </button>
                  </li>
                );
              })}
            </ol>

            {/* Quatro princípios */}
            <div className="border-t border-[var(--color-border-subtle)] pt-3">
              <h3 className="font-mono text-[10px] uppercase tracking-wider text-[var(--color-text-muted)]">
                Quatro princípios
              </h3>
              <ul className="mt-1.5 grid grid-cols-2 gap-1.5">
                {plus.principles.map((p, idx) => (
                  <li
                    key={idx}
                    className="rounded-[var(--radius-sm)] bg-[var(--color-bg-canvas)] px-2.5 py-1.5 text-[11px] text-[var(--color-text-primary)]"
                  >
                    <span className="font-mono text-[10px] text-[#2F6BFF] mr-1">
                      0{idx + 1}
                    </span>
                    {p}
                  </li>
                ))}
              </ul>
            </div>

            {activeScene.glossaryTip && (
              <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] p-3 text-xs">
                <span className="font-mono text-[10px] uppercase text-[var(--color-accent)]">
                  No contexto · {activeScene.glossaryTip.term}
                </span>
                <p className="mt-1 text-[var(--color-text-secondary)] leading-relaxed">
                  {activeScene.glossaryTip.explanation}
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

          {/* Risco e contramedida */}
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

          {/* Fontes recolhíveis (análise deduplicada + leitura histórica separada + créditos de foto) */}
          <Surface elevation="base" padding="md" className="flex flex-col gap-3">
            <button
              type="button"
              aria-expanded={sourcesOpen}
              onClick={() => setSourcesOpen((v) => !v)}
              className="flex min-h-[36px] items-center justify-between gap-2 text-left text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer"
            >
              <span>
                Fontes e créditos ({analysisSources.length + 1})
              </span>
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
                    className="mt-1 inline-flex items-center gap-1.5 text-[var(--color-text-secondary)] hover:text-white hover:underline break-all"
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
                    {photo.author} ·{" "}
                    <a
                      href={photo.licenseUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[var(--color-primary-text)] hover:underline"
                    >
                      {photo.license}
                    </a>{" "}
                    ·{" "}
                    <a
                      href={photo.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[var(--color-primary-text)] hover:underline"
                    >
                      Fonte original
                    </a>
                    . {photo.modifications}
                  </div>
                )}
              </div>
            )}

            <p className="border-t border-[var(--color-border-subtle)] pt-2.5 text-[11px] text-[var(--color-text-muted)] leading-relaxed">
              <strong className="text-[var(--color-text-secondary)]">
                Ilustração tática inspirada no modelo histórico.
              </strong>{" "}
              Recorte tático ilustrativo — a campanha e o treinador são históricos; as trajetórias são didáticas.
            </p>
          </Surface>
        </div>
      </div>
    </div>
  );
}
