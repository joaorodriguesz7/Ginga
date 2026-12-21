"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Compass,
  ExternalLink,
  Eye,
  List,
  RotateCcw,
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
  Badge,
  Button,
  EmptyState,
  GINGA_TRANSITIONS,
  SearchInput,
  SegmentedControl,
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
 * Biblioteca Playbook (Fase 4.1): composição persistente de índice à esquerda e
 * painel de estudo à direita, permitindo explorar qualquer filosofia em 1 toque
 * sem modal, mantendo a prancheta e o botão Reproduzir visíveis em 1440×900.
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
  const [detailsOpen, setDetailsOpen] = React.useState(false);

  const restoredRef = React.useRef(false);
  const mobileTriggerRef = React.useRef<HTMLButtonElement | null>(null);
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
    prevUrlSlugRef.current = activeSlug;
    if (typeof window !== "undefined" && window.history?.replaceState) {
      window.history.replaceState(null, "", nextUrl);
    }
  }, [query, collection, phase, activeSlug]);

  // Controle de foco e Escape no seletor mobile "Filosofias · 30"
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
    setDetailsOpen(false);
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
  const quoteCredit =
    activeItem?.plus.coachQuote
      ? formatCoachQuoteCredit(activeItem.plus.coachQuote)
      : null;

  return (
    <div className="mx-auto flex w-full max-w-[1340px] flex-col gap-2.5 px-3 pt-2 pb-10 sm:px-5 lg:px-6">
      {/* Barra superior compacta: busca + Todas/Mundiais/Brasileirão + fase + contagem */}
      <section
        aria-label="Busca e filtros da biblioteca Playbook"
        className="flex flex-col gap-2 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-3 py-2"
      >
        <div className="flex flex-wrap items-center gap-2">
          {/* Seletor mobile / tablet estreito "Filosofias · 30" */}
          <button
            ref={mobileTriggerRef}
            type="button"
            onClick={() => setMobileIndexOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={mobileIndexOpen}
            className="inline-flex min-[1100px]:hidden min-h-[44px] items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-3 text-xs font-semibold text-white cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              <List className="h-4 w-4 text-[#60A5FA]" aria-hidden="true" />
              <span>Filosofias · {PLAYBOOK_ENRICHED_LESSONS.length}</span>
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-[#93B4FF]" aria-hidden="true" />
          </button>

          <div className="min-w-[200px] flex-1">
            <SearchInput
              aria-label="Buscar por filosofia, conceito, equipe ou treinador"
              placeholder="Buscar filosofia, conceito, equipe ou treinador..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onClear={() => setQuery("")}
            />
          </div>

          <SegmentedControl
            ariaLabel="Filtrar coleção de filosofias"
            value={collection}
            onChange={setCollection}
            options={[
              { value: "all", label: "Todas" },
              { value: "world", label: "Mundiais" },
              { value: "brasileirao", label: "Brasileirão" },
            ]}
          />

          <div className="flex items-center gap-1.5 overflow-x-auto">
            <label htmlFor="playbook-phase-select" className="sr-only">
              Filtrar por fase do jogo
            </label>
            <select
              id="playbook-phase-select"
              value={phase}
              onChange={(e) => setPhase(e.target.value as "all" | PlaybookPhase)}
              className="min-h-[40px] rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-2.5 text-xs font-medium text-[var(--color-text-primary)] focus:outline-none focus:ring-2 focus:ring-[#2F6BFF] cursor-pointer"
            >
              {PHASE_FILTERS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <span
              role="status"
              aria-live="polite"
              className="font-mono text-[11px] text-[var(--color-text-secondary)] tabular-nums whitespace-nowrap"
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
        /* Composição persistente: Índice à esquerda (308px em >=1100px) + Painel de estudo à direita */
        <div className="grid grid-cols-1 gap-3.5 min-[1100px]:grid-cols-[308px_minmax(0,1fr)] items-start">
          {/* Índice persistente de filosofias à esquerda (Desktop >= 1100px, sem miniaturas) */}
          <aside
            aria-label="Índice de filosofias históricas"
            className="hidden min-[1100px]:flex flex-col overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] sticky top-[72px] h-[calc(100dvh-138px)] max-h-[760px]"
          >
            <div className="flex items-center justify-between border-b border-[var(--color-border-subtle)] px-3.5 py-2.5">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[var(--tracking-widest)] text-[var(--color-text-secondary)]">
                <Compass className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
                <span>Índice · 1970–2026</span>
              </span>
              <span className="font-mono text-[10px] text-[var(--color-text-muted)] tabular-nums">
                {filteredItems.length}/{PLAYBOOK_ENRICHED_LESSONS.length}
              </span>
            </div>

            <nav className="flex-1 overflow-y-auto p-1.5" aria-label="Lista de filosofias">
              <ul className="flex flex-col gap-1">
                {filteredItems.map((item) => {
                  const isSelected = item.lesson.slug === activeItem.lesson.slug;
                  const num = String(item.indexNumber).padStart(2, "0");
                  return (
                    <li key={item.lesson.slug}>
                      <button
                        type="button"
                        onClick={() => handleSelectPhilosophy(item.lesson.slug)}
                        aria-current={isSelected ? "true" : undefined}
                        className={`relative flex w-full items-start gap-2.5 rounded-[var(--radius-md)] border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                          isSelected
                            ? "border-[#2F6BFF]/75 bg-[rgba(47,107,255,0.14)] text-white"
                            : "border-transparent bg-transparent text-[var(--color-text-secondary)] hover:bg-white/[0.04] hover:text-[var(--color-text-primary)]"
                        }`}
                      >
                        {isSelected && (
                          <motion.span
                            layoutId={
                              reducedMotion ? undefined : "playbook-active-rail"
                            }
                            transition={GINGA_TRANSITIONS.micro}
                            aria-hidden="true"
                            className="absolute inset-y-1.5 left-0 w-1 rounded-r bg-[#2F6BFF]"
                          />
                        )}
                        <span
                          className={`font-mono text-[11px] font-semibold tabular-nums pt-0.5 shrink-0 ${
                            isSelected ? "text-[#60A5FA]" : "text-[var(--color-text-muted)]"
                          }`}
                        >
                          {num}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-[13px] leading-tight line-clamp-2 ${
                              isSelected
                                ? "font-semibold text-white"
                                : "font-medium text-[var(--color-text-primary)]"
                            }`}
                          >
                            {item.plus.headline}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--color-text-muted)] truncate">
                            {item.lesson.team} · {item.lesson.period}
                          </p>
                          <p className="text-[10px] text-[var(--color-text-muted)]/85 truncate">
                            {item.lesson.coach}
                          </p>
                        </div>
                        {isSelected && (
                          <ChevronRight
                            className="h-3.5 w-3.5 shrink-0 self-center text-[#60A5FA]"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </aside>

          {/* Painel direito: detalhe editorial + prancheta 2D + coluna de princípios */}
          <section
            aria-label={`Estudo de ${activeItem.plus.headline}`}
            className="min-w-0 flex flex-col gap-3"
          >
            {/* Parte superior: equipe/período, título com nº azul, resumo, frase + foto histórica P&B (30-36%) sincronizados */}
            <header className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-3 sm:px-4 sm:py-3">
              <motion.div
                key={activeItem.lesson.slug}
                initial={reducedMotion ? false : { opacity: 0.68, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={
                  reducedMotion ? { duration: 0 } : GINGA_TRANSITIONS.micro
                }
                className="flex flex-col gap-2.5 md:flex-row md:items-start md:justify-between md:gap-4"
              >
                <div className="min-w-0 flex-1 flex flex-col gap-1.5">
                  {/* Equipe e período + classificação discreta */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] uppercase tracking-[var(--tracking-wide)] text-[var(--color-text-secondary)]">
                      {activeItem.lesson.team} · {activeItem.lesson.period} ·{" "}
                      {activeItem.lesson.coach}
                    </span>
                    <Badge tone="accent">
                      {PLAYBOOK_PHASE_LABELS[activeItem.lesson.phase]}
                    </Badge>
                    {activeItem.lesson.collection === "brasileirao" && (
                      <Badge tone="primary">BR #{activeItem.lesson.rank}</Badge>
                    )}
                  </div>

                  {/* Título expressivo com número azul (até 2 linhas quando couber) */}
                  <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-[var(--color-text-primary)] leading-[1.12] line-clamp-2">
                    <span className="font-mono text-[#2F6BFF] mr-2 tabular-nums">
                      {String(activeItem.indexNumber).padStart(2, "0")}
                    </span>{" "}
                    {activeItem.plus.headline}
                  </h1>

                  {/* Foto compacta no celular logo abaixo do título */}
                  <div className="block md:hidden pt-0.5">
                    <PlaybookHistoricalMedia
                      key={`mob-${activeItem.lesson.slug}`}
                      photo={activeItem.photo}
                      team={activeItem.lesson.team}
                      period={activeItem.lesson.period}
                      formation={activeItem.plus.formation}
                      compact
                    />
                  </div>

                  {/* Resumo curto */}
                  <p className="text-xs sm:text-[13px] text-[var(--color-text-secondary)] leading-snug line-clamp-2">
                    {activeItem.plus.summary}
                  </p>

                  {/* Fala em serifa itálica com filete azul, autor e fonte clicável */}
                  {activeItem.plus.coachQuote && quoteCredit && (
                    <blockquote className="mt-0.5 border-l-2 border-[#2F6BFF] pl-2.5 py-0.5">
                      <p className="font-serif italic text-[13px] text-[var(--color-text-primary)]/95 leading-snug line-clamp-2">
                        “{activeItem.plus.coachQuote.text}”
                      </p>
                      <footer className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--color-text-muted)]">
                        <span className="font-medium text-[var(--color-text-secondary)]">
                          — {quoteCredit.speakerLabel}
                        </span>
                        {quoteCredit.noteLabel && (
                          <span>({quoteCredit.noteLabel})</span>
                        )}
                        <span className="hidden xl:inline">
                          · {activeItem.plus.coachQuote.context}
                        </span>
                        <a
                          href={activeItem.plus.coachQuote.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#60A5FA] hover:underline"
                        >
                          <span>
                            {getSourceDomainLabel(activeItem.plus.coachQuote.url)}
                          </span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      </footer>
                    </blockquote>
                  )}
                </div>

                {/* Foto histórica horizontal em P&B (30–36% da largura em desktop/tablet) */}
                <div className="hidden md:block md:w-[31%] md:min-w-[230px] md:max-w-[290px] shrink-0">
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

            {/* Abaixo: Prancheta 2D como elemento principal + coluna de 248px (princípios, estrutura, onde olhar) */}
            <div className="grid grid-cols-1 gap-3.5 min-[1100px]:grid-cols-[minmax(0,1fr)_248px] items-start">
              {/* Única demonstração 2D pausada (Capítulo 2 — Mecanismo; não grava progresso) */}
              <div className="min-w-0 w-full min-[1100px]:max-w-[555px] min-[1100px]:mx-auto">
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

              {/* Coluna lateral (desktop) / bloco abaixo (tablet e celular): 4 princípios, formação, Onde olhar, CTA 12 passos */}
              <aside
                aria-label="Princípios e ponto de leitura"
                className="flex flex-col gap-2.5 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-3.5"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border-subtle)] pb-2">
                  <span className="font-mono text-[10px] uppercase tracking-[var(--tracking-widest)] text-[var(--color-text-muted)]">
                    Estrutura
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-[#93B4FF] text-right">
                    {activeItem.plus.formation}
                  </span>
                </div>

                <div>
                  <h2 className="font-mono text-[10px] uppercase tracking-[var(--tracking-widest)] text-[var(--color-text-muted)]">
                    Quatro princípios
                  </h2>
                  <ol className="mt-1.5 flex flex-col gap-1.5">
                    {activeItem.plus.principles.map((p, idx) => (
                      <li
                        key={idx}
                        className="flex items-baseline gap-2 rounded-[var(--radius-sm)] bg-[var(--color-bg-canvas)]/70 px-2.5 py-1.5 text-xs text-[var(--color-text-primary)]"
                      >
                        <span className="font-mono text-[10px] font-semibold text-[#2F6BFF] shrink-0">
                          0{idx + 1}
                        </span>
                        <span className="leading-snug">{p}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="rounded-[var(--radius-md)] border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] p-2.5">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[var(--tracking-wide)] text-[#93B4FF]">
                    <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Onde olhar</span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--color-text-primary)] leading-snug">
                    {activeItem.plus.watchFor}
                  </p>
                  <p className="mt-1.5 border-t border-white/10 pt-1.5 text-[11px] text-[var(--color-text-secondary)] leading-snug">
                    <strong className="text-[var(--color-text-primary)]">
                      Pergunta:
                    </strong>{" "}
                    {activeItem.lesson.question}
                  </p>
                </div>

                <Link
                  href={`/playbook/${activeItem.lesson.slug}${backQueryString}`}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[#2F6BFF] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#3B76FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D1FF]"
                >
                  <span>Estudar os 12 passos</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </aside>
            </div>

            {/* Risco, glossário, escopo e bibliografia sob demanda (recolhível para não empurrar a dobra) */}
            <section className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-4 py-3">
              <button
                type="button"
                aria-expanded={detailsOpen}
                onClick={() => setDetailsOpen((v) => !v)}
                className="flex min-h-[40px] w-full items-center justify-between gap-2 text-left text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-[#60A5FA]" aria-hidden="true" />
                  <span>
                    Risco, glossário, escopo e bibliografia (
                    {activeItem.analysisSources.length + 1} fontes)
                  </span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-[var(--color-text-muted)] transition-transform ${
                    detailsOpen ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>

              {detailsOpen && (
                <div className="mt-3 grid grid-cols-1 gap-4 border-t border-[var(--color-border-subtle)] pt-3 md:grid-cols-2 text-xs">
                  <div className="flex flex-col gap-3">
                    <div className="rounded-[var(--radius-md)] border border-[var(--color-warning-border)] bg-[var(--color-bg-canvas)] p-3">
                      <div className="flex items-center gap-1.5 font-semibold text-[#FCD34D]">
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Risco e contramedida</span>
                      </div>
                      <p className="mt-1 text-[var(--color-text-secondary)] leading-relaxed">
                        {activeItem.lesson.risk}
                      </p>
                    </div>

                    {activeScene.glossaryTip && (
                      <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] p-3">
                        <span className="font-mono text-[10px] uppercase text-[var(--color-accent)]">
                          Glossário · {activeScene.glossaryTip.term}
                        </span>
                        <p className="mt-1 text-[var(--color-text-secondary)] leading-relaxed">
                          {activeScene.glossaryTip.explanation}
                        </p>
                      </div>
                    )}

                    <p className="text-[11px] text-[var(--color-text-muted)] leading-relaxed">
                      <strong className="text-[var(--color-text-secondary)]">
                        Escopo:
                      </strong>{" "}
                      {activeScene.scopeNote}. {PLAYBOOK_CATALOG.editorialNote}
                    </p>
                  </div>

                  <div className="flex flex-col gap-3">
                    <div>
                      <h3 className="font-mono text-[10px] uppercase tracking-wider text-[var(--color-text-muted)]">
                        Fontes de análise tática
                      </h3>
                      <ul className="mt-1.5 flex flex-col gap-1.5">
                        {activeItem.analysisSources.map((url) => (
                          <li key={url}>
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-[#60A5FA] hover:underline break-all"
                            >
                              <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
                        href={activeItem.contextSource}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex items-center gap-1.5 text-[var(--color-text-secondary)] hover:text-white hover:underline break-all"
                      >
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{getSourceDomainLabel(activeItem.contextSource)}</span>
                      </a>
                    </div>

                    {activeItem.photo && (
                      <div className="border-t border-[var(--color-border-subtle)] pt-2.5 text-[11px] text-[var(--color-text-muted)] leading-relaxed">
                        <strong className="text-[var(--color-text-secondary)]">
                          Crédito fotográfico:
                        </strong>{" "}
                        {activeItem.photo.author} ·{" "}
                        <a
                          href={activeItem.photo.licenseUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#60A5FA] hover:underline"
                        >
                          {activeItem.photo.license}
                        </a>{" "}
                        ·{" "}
                        <a
                          href={activeItem.photo.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#60A5FA] hover:underline"
                        >
                          Wikimedia Commons
                        </a>
                        . {activeItem.photo.modifications}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          </section>
        </div>
      )}

      {/* Drawer / lista pesquisável mobile e tablet estreito ("Filosofias · 30") */}
      {mobileIndexOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Selecionar filosofia histórica"
          className="fixed inset-0 z-50 flex flex-col bg-[#0B0E14]/95 supports-[backdrop-filter]:backdrop-blur-md"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-4 py-3">
            <span className="font-display text-sm font-bold text-white">
              Filosofias · {filteredItems.length}
            </span>
            <button
              type="button"
              onClick={() => setMobileIndexOpen(false)}
              aria-label="Fechar lista de filosofias"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] text-[var(--color-text-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="border-b border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-4 py-2.5">
            <input
              ref={mobileSearchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrar por filosofia, equipe ou técnico..."
              aria-label="Filtrar lista de filosofias"
              className="min-h-[44px] w-full rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-bg-canvas)] px-3 text-sm text-white placeholder:text-[var(--color-text-muted)] focus:outline-none focus:ring-2 focus:ring-[#2F6BFF]"
            />
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-2.5 pb-20">
            {filteredItems.length === 0 ? (
              <p className="p-4 text-center text-xs text-[var(--color-text-secondary)]">
                Nenhuma filosofia encontrada para “{query}”.
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {filteredItems.map((item) => {
                  const isSelected = item.lesson.slug === activeSlug;
                  const num = String(item.indexNumber).padStart(2, "0");
                  return (
                    <li key={item.lesson.slug}>
                      <button
                        type="button"
                        onClick={() => handleSelectPhilosophy(item.lesson.slug)}
                        aria-current={isSelected ? "true" : undefined}
                        className={`relative flex min-h-[52px] w-full items-center gap-3 rounded-[var(--radius-md)] border px-3 py-2.5 text-left cursor-pointer ${
                          isSelected
                            ? "border-[#2F6BFF] bg-[rgba(47,107,255,0.16)] text-white"
                            : "border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] text-[var(--color-text-primary)]"
                        }`}
                      >
                        <span className="font-mono text-xs font-semibold text-[#60A5FA] tabular-nums shrink-0">
                          {num}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold leading-tight truncate">
                            {item.plus.headline}
                          </p>
                          <p className="text-xs text-[var(--color-text-muted)] truncate">
                            {item.lesson.team} ({item.lesson.period}) · {item.lesson.coach}
                          </p>
                        </div>
                        {isSelected && (
                          <span className="font-mono text-[10px] text-[#60A5FA] shrink-0">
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
