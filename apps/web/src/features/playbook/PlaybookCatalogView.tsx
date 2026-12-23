"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import {
  AlertTriangle,
  ArrowUpRight,
  ChevronDown,
  ExternalLink,
  List,
  Minus,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  PLAYBOOK_PHASE_LABELS,
  type PlaybookCollection,
  type PlaybookEnrichedLesson,
  type PlaybookPhase,
} from "@ginga/contracts";
import {
  filterPlaybookEnrichedLessons,
  formatCoachQuoteCredit,
  getPlaybookSceneBySlug,
  getSourceDomainLabel,
  PLAYBOOK_CATALOG,
  PLAYBOOK_ENRICHED_LESSONS,
} from "@ginga/domain";
import {
  Button,
  EmptyState,
  GINGA_TRANSITIONS,
  SearchInput,
} from "@/design-system";
import { useMotionPreference } from "@/lib/motionPreference";
import { PLAYBOOK_CATALOG_FILTER_KEY } from "@/lib/playbook/progressStorage";
import { PlaybookBoard2D } from "./PlaybookBoard2D";
import { PlaybookHistoricalMedia } from "./PlaybookHistoricalMedia";

const PHASE_FILTERS: Array<{ value: "all" | PlaybookPhase; label: string }> = [
  { value: "all", label: "Todas as fases" },
  { value: "construcao", label: PLAYBOOK_PHASE_LABELS.construcao },
  { value: "ataque", label: PLAYBOOK_PHASE_LABELS.ataque },
  { value: "defesa", label: PLAYBOOK_PHASE_LABELS.defesa },
  { value: "pressao", label: PLAYBOOK_PHASE_LABELS.pressao },
  { value: "transicao", label: PLAYBOOK_PHASE_LABELS.transicao },
];

const COLLECTION_OPTIONS: Array<{
  value: "all" | PlaybookCollection;
  label: string;
}> = [
  { value: "all", label: "Todas" },
  { value: "world", label: "Mundiais" },
  { value: "brasileirao", label: "Brasileirão" },
];

function isValidPhase(value: string | null | undefined): value is PlaybookPhase {
  return (
    value === "construcao" ||
    value === "ataque" ||
    value === "defesa" ||
    value === "pressao" ||
    value === "transicao"
  );
}

/**
 * Divide formação em base numérica e complemento editorial (ex.: "4-3-3" + "com permutas").
 */
function splitFormation(formation: string): { code: string; note: string } {
  const trimmed = formation.trim();
  const match = trimmed.match(/^([0-9]+(?:-[0-9]+)+(?:\s*\/\s*[0-9]+(?:-[0-9]+)+)?)\s*(.*)$/);
  if (match) {
    return { code: match[1]!, note: match[2]?.trim() ?? "" };
  }
  return { code: trimmed, note: "" };
}

/**
 * Biblioteca Playbook (Fase 7 Unificada — Prancha 03-playbook.png):
 * - Desktop: barra de filtros enxuta, índice editorial à esquerda (292px) com filete ativo,
 *   manchete + citação + foto histórica P&B e prancheta 2D dominante acima da dobra (1440×900).
 * - Celular: seletor pesquisável com foco contido, prancheta 2D antes da foto/contexto expansíveis.
 */
export function PlaybookCatalogView() {
  const searchParams = useSearchParams();
  const { reducedMotion } = useMotionPreference();

  const initialQuery = searchParams.get("q") ?? "";
  const rawCol = searchParams.get("colecao");
  const initialCollection: "all" | PlaybookCollection =
    rawCol === "world" || rawCol === "brasileirao" ? rawCol : "all";
  const rawPhase = searchParams.get("fase");
  const initialPhase: "all" | PlaybookPhase = isValidPhase(rawPhase)
    ? rawPhase
    : "all";
  const initialSlugParam = searchParams.get("modelo") ?? "";

  const [query, setQuery] = React.useState(initialQuery);
  const [collection, setCollection] = React.useState<"all" | PlaybookCollection>(
    initialCollection
  );
  const [phase, setPhase] = React.useState<"all" | PlaybookPhase>(initialPhase);
  const [selectedSlug, setSelectedSlug] = React.useState<string>(
    initialSlugParam || PLAYBOOK_ENRICHED_LESSONS[0]!.lesson.slug
  );
  const [mobileIndexOpen, setMobileIndexOpen] = React.useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = React.useState(false);
  const [mobileContextOpen, setMobileContextOpen] = React.useState(false);
  const [principlesOpen, setPrinciplesOpen] = React.useState(false);

  const restoredRef = React.useRef(false);
  const mobileTriggerRef = React.useRef<HTMLButtonElement | null>(null);
  const mobileDialogRef = React.useRef<HTMLDivElement | null>(null);
  const mobileSearchRef = React.useRef<HTMLInputElement | null>(null);
  const wasMobileOpenRef = React.useRef(false);

  // Restaura filtros e seleção salvos ao voltar sem query explícita
  React.useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    if (initialQuery || rawCol || rawPhase || initialSlugParam) return;
    try {
      const saved = window.sessionStorage.getItem(PLAYBOOK_CATALOG_FILTER_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved) as {
        q?: string;
        colecao?: "all" | PlaybookCollection;
        fase?: "all" | PlaybookPhase;
        modelo?: string;
      };
      if (parsed.q) setQuery(parsed.q);
      if (parsed.colecao === "world" || parsed.colecao === "brasileirao") {
        setCollection(parsed.colecao);
      }
      if (isValidPhase(parsed.fase)) {
        setPhase(parsed.fase);
      }
      if (parsed.modelo) {
        setSelectedSlug(parsed.modelo);
      }
    } catch {
      // sessionStorage opcional
    }
  }, [initialQuery, rawCol, rawPhase, initialSlugParam]);

  const prevUrlSlugRef = React.useRef(initialSlugParam);

  // Sincroniza apenas quando o parâmetro de URL `modelo` muda externamente (Voltar/Avançar)
  React.useEffect(() => {
    const urlSlug = searchParams.get("modelo") ?? "";
    if (urlSlug && urlSlug !== prevUrlSlugRef.current) {
      prevUrlSlugRef.current = urlSlug;
      setSelectedSlug(urlSlug);
    }
  }, [searchParams]);

  const filteredItems = React.useMemo(
    () => filterPlaybookEnrichedLessons({ query, collection, phase }),
    [query, collection, phase]
  );

  // Seleção efetiva: se a seleção atual sair do filtro, usa a primeira visível sem sobrescrever progresso
  const activeItem: PlaybookEnrichedLesson | null = React.useMemo(() => {
    if (filteredItems.length === 0) return null;
    const match = filteredItems.find((i) => i.lesson.slug === selectedSlug);
    return match ?? filteredItems[0]!;
  }, [filteredItems, selectedSlug]);

  const activeSlug = activeItem?.lesson.slug ?? "";

  // Persiste filtros + modelo na URL (instantâneo, sem roundtrip RSC) e sessionStorage
  React.useEffect(() => {
    try {
      window.sessionStorage.setItem(
        PLAYBOOK_CATALOG_FILTER_KEY,
        JSON.stringify({
          q: query,
          colecao: collection,
          fase: phase,
          modelo: activeSlug,
        })
      );
    } catch {
      // ignora em modo restrito
    }
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (collection !== "all") params.set("colecao", collection);
    if (phase !== "all") params.set("fase", phase);
    if (activeSlug) params.set("modelo", activeSlug);
    const qs = params.toString();
    const nextUrl = qs ? `/playbook?${qs}` : "/playbook";
    if (typeof window !== "undefined" && window.history?.replaceState) {
      window.history.replaceState(null, "", nextUrl);
    }
  }, [query, collection, phase, activeSlug]);

  // Controle de foco contido (focus trap), Escape e devolução ao acionador no painel mobile
  React.useEffect(() => {
    if (mobileIndexOpen) {
      wasMobileOpenRef.current = true;
      const timer = window.setTimeout(() => {
        mobileSearchRef.current?.focus();
      }, 20);
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          e.preventDefault();
          setMobileIndexOpen(false);
          return;
        }
        if (e.key === "Tab" && mobileDialogRef.current) {
          const focusables = mobileDialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
          );
          if (focusables.length === 0) return;
          const first = focusables[0]!;
          const last = focusables[focusables.length - 1]!;
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      };
      document.addEventListener("keydown", onKeyDown);
      return () => {
        window.clearTimeout(timer);
        document.removeEventListener("keydown", onKeyDown);
      };
    } else if (wasMobileOpenRef.current) {
      wasMobileOpenRef.current = false;
      mobileTriggerRef.current?.focus();
    }
  }, [mobileIndexOpen]);

  const hasActiveFilters =
    query.trim().length > 0 || collection !== "all" || phase !== "all";

  const clearFilters = () => {
    setQuery("");
    setCollection("all");
    setPhase("all");
  };

  const handleSelectPhilosophy = (slug: string) => {
    setSelectedSlug(slug);
    setPrinciplesOpen(false);
    setMobileContextOpen(false);
    setMobileIndexOpen(false);
  };

  const backQueryString = React.useMemo(() => {
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (collection !== "all") params.set("colecao", collection);
    if (phase !== "all") params.set("fase", phase);
    if (activeSlug) params.set("modelo", activeSlug);
    const qs = params.toString();
    return qs ? `?${qs}` : "";
  }, [query, collection, phase, activeSlug]);

  const activeScene = activeItem
    ? getPlaybookSceneBySlug(activeItem.lesson.slug)
    : null;
  const quoteCredit = activeItem?.plus.coachQuote
    ? formatCoachQuoteCredit(activeItem.plus.coachQuote)
    : null;
  const formationParts = activeItem
    ? splitFormation(activeItem.plus.formation)
    : { code: "", note: "" };

  return (
    <div className="ginga-archive mx-auto flex w-full max-w-[1440px] flex-col gap-3 px-4 pt-2 pb-10 sm:px-6 lg:px-12 lg:pt-3">
      {/* Barra superior enxuta: Desktop em 1 linha limpa; Mobile com seletor de índice + botão Buscar e filtrar */}
      <section
        aria-label="Busca e filtros da biblioteca Playbook"
        className="ginga-filters pb-2.5"
      >
        {/* Linha principal mobile (< 1100px): Filosofias · 30 + Buscar e filtrar */}
        <div className="flex min-[1100px]:hidden items-center justify-between gap-2">
          <button
            ref={mobileTriggerRef}
            type="button"
            onClick={() => setMobileIndexOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={mobileIndexOpen}
            className="inline-flex min-h-[44px] items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] px-3 text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              <List className="h-4 w-4 text-[var(--color-primary-text)]" aria-hidden="true" />
              <span>Filosofias · {PLAYBOOK_ENRICHED_LESSONS.length}</span>
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-[var(--color-text-muted)]" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-expanded={mobileFiltersOpen}
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 text-xs font-semibold cursor-pointer ${
              hasActiveFilters || mobileFiltersOpen
                ? "text-[var(--color-primary-text)]"
                : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Buscar e filtrar</span>
          </button>
        </div>

        {/* Controles de busca, coleção e fase (únicos no DOM: sempre visíveis >=1100px; expansíveis no mobile) */}
        <div
          className={`${
            mobileFiltersOpen ? "flex mt-2.5 pt-2.5 border-t border-[var(--color-border-subtle)]" : "hidden"
          } min-[1100px]:flex flex-wrap items-center gap-3 lg:gap-5`}
        >
          <span className="ginga-section-label hidden min-[1100px]:inline-flex shrink-0">
            03 / Playbook
          </span>

          <div className="w-full min-[1100px]:w-auto min-[1100px]:min-w-[260px] min-[1100px]:max-w-[340px] flex-1">
            <SearchInput
              aria-label="Buscar por filosofia, conceito, equipe ou treinador"
              placeholder="Buscar filosofia, equipe ou técnico..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onClear={() => setQuery("")}
            />
          </div>

          {/* Abas inline sublinhadas de coleção (sem caixa pesada) */}
          <div
            role="radiogroup"
            aria-label="Filtrar coleção de filosofias"
            className="inline-flex items-center gap-4"
          >
            {COLLECTION_OPTIONS.map((opt) => {
              const active = collection === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setCollection(opt.value)}
                  className={`relative min-h-[38px] pb-1 text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? "font-semibold text-[var(--color-primary-text)]"
                      : "font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                  }`}
                >
                  <span>{opt.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--color-primary-text)]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="playbook-phase-select" className="sr-only">
              Filtrar por fase do jogo
            </label>
            <select
              id="playbook-phase-select"
              value={phase}
              onChange={(e) => setPhase(e.target.value as "all" | PlaybookPhase)}
              className="min-h-[38px] rounded-[var(--radius-sm)] border border-transparent hover:border-[var(--color-border-subtle)] bg-transparent px-2 text-xs sm:text-sm font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus-ring)] cursor-pointer"
            >
              {PHASE_FILTERS.map((opt) => (
                <option
                  key={opt.value}
                  value={opt.value}
                  className="bg-[var(--color-bg-surface)] text-[var(--color-text-primary)]"
                >
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <span
              role="status"
              aria-live="polite"
              className="font-mono text-[11px] text-[var(--color-text-muted)] tabular-nums whitespace-nowrap"
            >
              {filteredItems.length}{" "}
              {filteredItems.length === 1 ? "filosofia" : "filosofias"}
            </span>
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={clearFilters}
              >
                Limpar
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Estado vazio quando filtros não retornam resultados */}
      {filteredItems.length === 0 || !activeItem || !activeScene ? (
        <EmptyState
          title="Nenhuma filosofia corresponde aos filtros"
          description="Tente remover o filtro de fase ou buscar por outro treinador, equipe ou conceito tático."
          actionLabel="Limpar filtros"
          onAction={clearFilters}
        />
      ) : (
        /* Composição editorial: Índice 292px à esquerda + Estudo à direita */
        <div className="grid grid-cols-1 gap-4 min-[1100px]:grid-cols-[292px_minmax(0,1fr)] min-[1100px]:gap-0 items-start">
          {/* Índice persistente à esquerda (Desktop >= 1100px) */}
          <aside
            aria-label="Índice de filosofias históricas"
            className="ginga-archive-rail hidden min-[1100px]:flex flex-col overflow-hidden sticky top-[68px] h-[calc(100dvh-132px)] max-h-[760px]"
          >
            <div className="flex items-center justify-between border-b border-[var(--color-border-subtle)] px-2 pb-2.5">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.09em] text-[var(--color-text-muted)]">
                Índice
              </span>
              <span className="font-mono text-[10px] text-[var(--color-text-muted)] tabular-nums">
                1970 — 2026
              </span>
            </div>

            <nav className="flex-1 overflow-y-auto pr-1" aria-label="Lista de filosofias">
              <ul className="divide-y divide-[var(--color-border-subtle)]">
                {filteredItems.map((item) => {
                  const isSelected = item.lesson.slug === activeItem.lesson.slug;
                  const num = String(item.indexNumber).padStart(2, "0");
                  return (
                    <li key={item.lesson.slug}>
                      <button
                        type="button"
                        onClick={() => handleSelectPhilosophy(item.lesson.slug)}
                        aria-current={isSelected ? "true" : undefined}
                        className={`relative flex w-full items-start gap-2.5 px-3 py-2.5 text-left transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-[var(--color-primary-soft)] text-[var(--color-text-primary)]"
                            : "bg-transparent text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-text-primary)]"
                        }`}
                      >
                        {isSelected && (
                          <motion.span
                            layoutId={
                              reducedMotion ? undefined : "playbook-active-rail"
                            }
                            transition={GINGA_TRANSITIONS.micro}
                            aria-hidden="true"
                            className="absolute inset-y-0 left-0 w-[3px] bg-[var(--color-primary)]"
                          />
                        )}
                        <span
                          className={`font-mono text-[11px] font-semibold tabular-nums pt-0.5 shrink-0 ${
                            isSelected
                              ? "text-[var(--color-primary-text)]"
                              : "text-[var(--color-text-muted)]"
                          }`}
                        >
                          {num}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-[13px] leading-snug truncate ${
                              isSelected
                                ? "font-semibold text-[var(--color-primary-text)]"
                                : "font-medium text-[var(--color-text-primary)]"
                            }`}
                          >
                            {item.lesson.team} · {item.lesson.period}
                            <span className="sr-only"> · {item.lesson.coach}</span>
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--color-text-muted)] line-clamp-2">
                            {item.plus.headline}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </aside>

          {/* Área principal direita: Manchete + Foto (desktop) + Prancheta 2D dominante + Coluna de leitura */}
          <section
            aria-label={`Estudo de ${activeItem.plus.headline}`}
            className="min-w-0 flex flex-col gap-3 min-[1100px]:pl-8"
          >
            {/* Cabeçalho editorial sincronizado (título + foto trocam juntos em 200ms) */}
            <header className="ginga-study">
              <motion.div
                key={activeItem.lesson.slug}
                initial={reducedMotion ? false : { opacity: 0.55, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={
                  reducedMotion
                    ? { duration: 0 }
                    : { duration: 0.22, ease: [0.19, 0.93, 0.24, 1] }
                }
                className="flex flex-col gap-2 md:grid md:grid-cols-[minmax(0,1fr)_270px] xl:grid-cols-[minmax(0,1fr)_310px] md:items-start md:gap-6"
              >
                <div className="min-w-0 flex flex-col gap-1.5">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-secondary)]">
                    {activeItem.lesson.team} / {activeItem.lesson.period}
                    <span className="hidden md:inline">
                      {" "}
                      · {activeItem.lesson.coach}
                    </span>
                    {activeItem.lesson.collection === "brasileirao" && (
                      <span className="ml-2 text-[var(--color-primary-text)]">
                        · BR #{activeItem.lesson.rank}
                      </span>
                    )}
                  </span>

                  {/* Título editorial: DOM mantém "02 Futebol Total", visual exibe "FUTEBOL TOTAL 02" em Bodoni azul */}
                  <h1 className="ginga-lesson-title inline-flex flex-wrap items-baseline gap-x-3">
                    <span className="order-2 ginga-lesson-title-num">
                      {String(activeItem.indexNumber).padStart(2, "0")}
                    </span>
                    <span className="order-1">{activeItem.plus.headline}</span>
                  </h1>

                  {/* Linha compacta de técnico + formação no celular (antes da prancheta) */}
                  <p className="md:hidden text-xs text-[var(--color-text-secondary)]">
                    {activeItem.lesson.coach} · {activeItem.plus.formation}
                  </p>

                  {/* Resumo e citação visíveis diretamente no desktop (>= md) */}
                  <p className="hidden md:block text-sm text-[var(--color-text-secondary)] leading-snug line-clamp-2 max-w-2xl">
                    {activeItem.plus.summary}
                  </p>

                  {activeItem.plus.coachQuote && quoteCredit && (
                    <blockquote className="hidden md:block mt-1 border-l-2 border-[var(--color-primary)] pl-3 py-0.5 max-w-2xl">
                      <p className="ginga-quote">
                        “{activeItem.plus.coachQuote.text}”
                      </p>
                      <footer className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--color-text-muted)]">
                        <span className="font-medium text-[var(--color-text-secondary)]">
                          {quoteCredit.speakerLabel}
                        </span>
                        {quoteCredit.noteLabel && (
                          <span>· {quoteCredit.noteLabel}</span>
                        )}
                        <a
                          href={activeItem.plus.coachQuote.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 font-medium text-[var(--color-primary-text)] hover:underline"
                        >
                          <span>Ver fonte</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      </footer>
                    </blockquote>
                  )}
                </div>

                {/* Foto histórica P&B creditada (desktop >= md) com espaço reservado */}
                <div className="hidden md:block shrink-0">
                  <PlaybookHistoricalMedia
                    key={`desk-${activeItem.lesson.slug}`}
                    photo={activeItem.photo}
                    team={activeItem.lesson.team}
                    period={activeItem.lesson.period}
                    formation={activeItem.plus.formation}
                    compact
                  />
                </div>
              </motion.div>
            </header>

            {/* Abaixo: Prancheta 2D dominante + coluna curta editorial (Formação, Onde olhar, Princípios e riscos, CTA) */}
            <div className="grid grid-cols-1 gap-4 min-[1100px]:grid-cols-[minmax(0,1fr)_272px] min-[1100px]:gap-7 items-start">
              {/* Prévia 2D pausada (Capítulo 2 — Mecanismo; não grava progresso) */}
              <div className="min-w-0 w-full min-[1100px]:max-w-[540px]">
                <PlaybookBoard2D
                  lesson={activeItem.lesson}
                  scene={activeScene}
                  stepDescriptions={activeItem.lesson.steps}
                  chapter="mechanism"
                  chapterTitle={activeItem.lesson.title}
                  mode="preview"
                  initialTimeMs={0}
                  resetNonce={activeItem.lesson.slug}
                />
              </div>

              {/* Mobile: bloco expansível "Foto e contexto histórico +" logo após a prancheta */}
              <div className="md:hidden border-y border-[var(--color-border-subtle)] py-1">
                <button
                  type="button"
                  aria-expanded={mobileContextOpen}
                  onClick={() => setMobileContextOpen((v) => !v)}
                  className="flex min-h-[44px] w-full items-center justify-between gap-2 text-left text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer"
                >
                  <span>Foto e contexto histórico</span>
                  {mobileContextOpen ? (
                    <Minus className="h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />
                  ) : (
                    <Plus className="h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />
                  )}
                </button>
                {mobileContextOpen && (
                  <div className="pb-3 pt-1 flex flex-col gap-2.5">
                    <PlaybookHistoricalMedia
                      key={`mob-${activeItem.lesson.slug}`}
                      photo={activeItem.photo}
                      team={activeItem.lesson.team}
                      period={activeItem.lesson.period}
                      formation={activeItem.plus.formation}
                      compact
                    />
                    <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                      {activeItem.plus.summary}
                    </p>
                    {activeItem.plus.coachQuote && quoteCredit && (
                      <blockquote className="border-l-2 border-[var(--color-primary)] pl-2.5 py-0.5">
                        <p className="ginga-quote text-sm">
                          “{activeItem.plus.coachQuote.text}”
                        </p>
                        <footer className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-[var(--color-text-muted)]">
                          <span>{quoteCredit.speakerLabel}</span>
                          {quoteCredit.noteLabel && <span>· {quoteCredit.noteLabel}</span>}
                          <a
                            href={activeItem.plus.coachQuote.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[var(--color-primary-text)] hover:underline"
                          >
                            {getSourceDomainLabel(activeItem.plus.coachQuote.url)}
                          </a>
                        </footer>
                      </blockquote>
                    )}
                  </div>
                )}
              </div>

              {/* Coluna editorial direita (sem caixa pesada: filetes finos, Formação, Onde olhar, Princípios e riscos +, CTA azul) */}
              <aside
                aria-label="Formação, ponto de leitura e aula completa"
                className="flex flex-col gap-3.5"
              >
                {/* Formação monumental no desktop */}
                <div className="hidden md:flex flex-col gap-0.5 border-b border-[var(--color-border-subtle)] pb-3">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.09em] text-[var(--color-text-muted)]">
                    Formação
                  </span>
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="ginga-condensed text-[2.4rem] font-bold leading-none tracking-[-0.02em] text-[var(--color-text-primary)] tabular-nums">
                      {formationParts.code}
                    </span>
                    {formationParts.note && (
                      <span
                        className="text-base text-[var(--color-text-secondary)]"
                        style={{
                          fontFamily: "var(--font-cover-editorial)",
                          fontStyle: "italic",
                        }}
                      >
                        {formationParts.note}
                      </span>
                    )}
                  </div>
                </div>

                {/* Onde olhar */}
                <div className="border-b border-[var(--color-border-subtle)] pb-3">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.09em] text-[var(--color-primary-text)]">
                    Onde olhar
                  </span>
                  <p className="mt-1 text-sm font-semibold text-[var(--color-text-primary)] leading-snug">
                    {activeItem.plus.watchFor}
                  </p>
                  <p className="mt-1.5 text-xs text-[var(--color-text-secondary)] leading-snug">
                    <strong className="text-[var(--color-text-primary)]">Pergunta:</strong>{" "}
                    {activeItem.lesson.question}
                  </p>
                </div>

                {/* Acordeão limpo: Princípios, risco e fontes */}
                <div className="border-b border-[var(--color-border-subtle)] pb-2">
                  <button
                    type="button"
                    aria-expanded={principlesOpen}
                    onClick={() => setPrinciplesOpen((v) => !v)}
                    className="flex min-h-[40px] w-full items-center justify-between gap-2 text-left text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer"
                  >
                    <span>Princípios, risco e fontes</span>
                    {principlesOpen ? (
                      <Minus className="h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />
                    ) : (
                      <Plus className="h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />
                    )}
                  </button>

                  {principlesOpen && (
                    <div className="mt-2 flex flex-col gap-3 pb-2 text-xs">
                      <ol className="flex flex-col gap-1.5">
                        {activeItem.plus.principles.map((p, idx) => (
                          <li
                            key={idx}
                            className="flex items-baseline gap-2 text-[var(--color-text-primary)]"
                          >
                            <span className="font-mono text-[10px] font-semibold text-[var(--color-primary-text)] shrink-0">
                              0{idx + 1}
                            </span>
                            <span className="leading-snug">{p}</span>
                          </li>
                        ))}
                      </ol>

                      <div className="border-l-2 border-[var(--color-warning)] pl-2.5">
                        <div className="flex items-center gap-1 font-semibold text-[var(--color-warning)]">
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Risco e contramedida</span>
                        </div>
                        <p className="mt-0.5 text-[var(--color-text-secondary)] leading-relaxed">
                          {activeItem.lesson.risk}
                        </p>
                      </div>

                      {activeScene.glossaryTip && (
                        <div className="border-t border-[var(--color-border-subtle)] pt-2">
                          <span className="font-mono text-[10px] uppercase text-[var(--color-accent)]">
                            Glossário · {activeScene.glossaryTip.term}
                          </span>
                          <p className="mt-0.5 text-[var(--color-text-secondary)] leading-relaxed">
                            {activeScene.glossaryTip.explanation}
                          </p>
                        </div>
                      )}

                      <div className="border-t border-[var(--color-border-subtle)] pt-2 flex flex-col gap-1.5">
                        <span className="font-mono text-[10px] uppercase text-[var(--color-text-muted)]">
                          Fontes ({activeItem.analysisSources.length + 1})
                        </span>
                        <ul className="flex flex-col gap-1">
                          {activeItem.analysisSources.map((url) => (
                            <li key={url}>
                              <a
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[var(--color-primary-text)] hover:underline break-all"
                              >
                                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                                <span>{getSourceDomainLabel(url)}</span>
                              </a>
                            </li>
                          ))}
                          <li>
                            <a
                              href={activeItem.contextSource}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:underline break-all"
                            >
                              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>
                                Contexto: {getSourceDomainLabel(activeItem.contextSource)}
                              </span>
                            </a>
                          </li>
                        </ul>
                        <p className="text-[10px] text-[var(--color-text-muted)] leading-relaxed">
                          {activeScene.scopeNote}. {PLAYBOOK_CATALOG.editorialNote}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* CTA principal dominante (sobe logo após Foto/Contexto no mobile, abaixo no desktop) */}
                <Link
                  href={`/playbook/${activeItem.lesson.slug}${backQueryString}`}
                  className="order-first md:order-last inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-4 text-sm font-semibold text-[var(--color-primary-foreground)] transition-colors hover:bg-[var(--color-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)]"
                >
                  <span>Estudar os 12 passos</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </aside>
            </div>
          </section>
        </div>
      )}

      {/* Drawer / lista pesquisável mobile e tablet estreito ("Filosofias · 30") com foco contido */}
      {mobileIndexOpen && (
        <div
          ref={mobileDialogRef}
          role="dialog"
          aria-modal="true"
          aria-label="Selecionar filosofia histórica"
          className="fixed inset-0 z-50 flex flex-col bg-[var(--color-bg-canvas)]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border-subtle)] px-4 py-3">
            <span className="ginga-condensed text-xl font-bold uppercase tracking-tight text-[var(--color-text-primary)]">
              Filosofias · {filteredItems.length}
            </span>
            <button
              type="button"
              onClick={() => setMobileIndexOpen(false)}
              aria-label="Fechar lista de filosofias"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] text-[var(--color-text-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="border-b border-[var(--color-border-subtle)] px-4 py-2.5">
            <input
              ref={mobileSearchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrar por filosofia, equipe ou técnico..."
              aria-label="Filtrar lista de filosofias"
              className="min-h-[44px] w-full rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] px-3 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus-ring)]"
            />
          </div>

          <div className="flex-1 overflow-y-auto px-4 pb-20">
            {filteredItems.length === 0 ? (
              <p className="p-4 text-center text-xs text-[var(--color-text-secondary)]">
                Nenhuma filosofia encontrada para “{query}”.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--color-border-subtle)]">
                {filteredItems.map((item) => {
                  const isSelected = item.lesson.slug === activeSlug;
                  const num = String(item.indexNumber).padStart(2, "0");
                  return (
                    <li key={item.lesson.slug}>
                      <button
                        type="button"
                        onClick={() => handleSelectPhilosophy(item.lesson.slug)}
                        aria-current={isSelected ? "true" : undefined}
                        className={`relative flex min-h-[54px] w-full items-center gap-3 px-2 py-2.5 text-left cursor-pointer ${
                          isSelected
                            ? "bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]"
                            : "text-[var(--color-text-primary)]"
                        }`}
                      >
                        <span className="font-mono text-xs font-semibold text-[var(--color-primary-text)] tabular-nums shrink-0">
                          {num}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold leading-tight truncate">
                            {item.lesson.team} ({item.lesson.period}) · {item.lesson.coach}
                          </p>
                          <p className="text-xs text-[var(--color-text-muted)] truncate">
                            {item.plus.headline}
                          </p>
                        </div>
                        {isSelected && (
                          <span className="font-mono text-[10px] font-semibold text-[var(--color-primary-text)] shrink-0">
                            Ativa
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
