"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Compass, RotateCcw } from "lucide-react";
import {
  PLAYBOOK_PHASE_LABELS,
  type PlaybookCollection,
  type PlaybookLesson,
  type PlaybookPhase,
} from "@ginga/contracts";
import {
  filterPlaybookLessons,
  getPlaybookSceneBySlug,
  PLAYBOOK_CATALOG,
  PLAYBOOK_LESSONS,
} from "@ginga/domain";
import {
  Badge,
  Button,
  EmptyState,
  SearchInput,
  SegmentedControl,
} from "@/design-system";
import { PLAYBOOK_CATALOG_FILTER_KEY } from "@/lib/playbook/progressStorage";

const PHASE_FILTERS: Array<{ value: "all" | PlaybookPhase; label: string }> = [
  { value: "all", label: "Todas as fases" },
  { value: "construcao", label: PLAYBOOK_PHASE_LABELS.construcao },
  { value: "ataque", label: PLAYBOOK_PHASE_LABELS.ataque },
  { value: "defesa", label: PLAYBOOK_PHASE_LABELS.defesa },
  { value: "pressao", label: PLAYBOOK_PHASE_LABELS.pressao },
  { value: "transicao", label: PLAYBOOK_PHASE_LABELS.transicao },
];

/**
 * Miniatura estática leve (sem animação) mostrando a zona decisiva da 4ª etapa
 * e distribuição inicial dos atores. Evita 30 pranchetas animadas no catálogo.
 */
function StaticLessonThumbnail({ slug }: { slug: string }) {
  const scene = getPlaybookSceneBySlug(slug);
  if (!scene) return null;
  const finalZone = scene.steps[3].decisiveZone;
  const finalDrawing = scene.steps[3].drawings[0];

  return (
    <svg
      viewBox="0 0 105 68"
      aria-hidden="true"
      className="block w-full h-auto rounded-[var(--radius-sm)] bg-[#0D1E17] border border-white/10"
    >
      <g fill="none" stroke="rgba(226,232,240,0.22)" strokeWidth="0.4">
        <rect x="1.5" y="1.5" width="102" height="65" />
        <line x1="52.5" y1="1.5" x2="52.5" y2="66.5" />
        <circle cx="52.5" cy="34" r="9.15" />
        <rect x="1.5" y="14" width="15" height="40" />
        <rect x="88.5" y="14" width="15" height="40" />
      </g>
      <rect
        x={finalZone.x}
        y={finalZone.y}
        width={finalZone.width}
        height={finalZone.height}
        rx={1.8}
        fill="rgba(0, 209, 255, 0.14)"
        stroke="rgba(0, 209, 255, 0.5)"
        strokeWidth="0.45"
      />
      {finalDrawing && (
        <line
          x1={finalDrawing.from.x}
          y1={finalDrawing.from.y}
          x2={finalDrawing.to.x}
          y2={finalDrawing.to.y}
          stroke={finalDrawing.kind === "pass" ? "#00D1FF" : "#93B4FF"}
          strokeWidth="0.95"
          strokeDasharray={finalDrawing.kind === "pass" ? undefined : "2 1.4"}
        />
      )}
      {scene.actors.slice(0, 12).map((actor) => {
        const pt = scene.initialPositions[actor.id];
        if (!pt) return null;
        return (
          <circle
            key={actor.id}
            cx={pt.x}
            cy={pt.y}
            r="2"
            fill={actor.side === "home" ? scene.homeColor : "#CBD5E1"}
            opacity={actor.side === "home" ? 0.95 : 0.65}
          />
        );
      })}
    </svg>
  );
}

export function PlaybookCatalogView() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialQuery = searchParams.get("q") ?? "";
  const rawCol = searchParams.get("colecao");
  const initialCollection: "all" | PlaybookCollection =
    rawCol === "world" || rawCol === "brasileirao" ? rawCol : "all";
  const rawPhase = searchParams.get("fase");
  const initialPhase: "all" | PlaybookPhase =
    rawPhase === "construcao" ||
    rawPhase === "ataque" ||
    rawPhase === "defesa" ||
    rawPhase === "pressao" ||
    rawPhase === "transicao"
      ? rawPhase
      : "all";

  const [query, setQuery] = React.useState(initialQuery);
  const [collection, setCollection] = React.useState<"all" | PlaybookCollection>(
    initialCollection
  );
  const [phase, setPhase] = React.useState<"all" | PlaybookPhase>(initialPhase);
  const restoredRef = React.useRef(false);

  // Restaura filtros salvos ao voltar de uma aula sem query params explícitos
  React.useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    if (initialQuery || rawCol || rawPhase) return;
    try {
      const saved = window.sessionStorage.getItem(PLAYBOOK_CATALOG_FILTER_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved) as {
        q?: string;
        colecao?: "all" | PlaybookCollection;
        fase?: "all" | PlaybookPhase;
      };
      if (parsed.q) setQuery(parsed.q);
      if (parsed.colecao === "world" || parsed.colecao === "brasileirao") {
        setCollection(parsed.colecao);
      }
      if (
        parsed.fase === "construcao" ||
        parsed.fase === "ataque" ||
        parsed.fase === "defesa" ||
        parsed.fase === "pressao" ||
        parsed.fase === "transicao"
      ) {
        setPhase(parsed.fase);
      }
    } catch {
      // sessionStorage opcional
    }
  }, [initialQuery, rawCol, rawPhase]);

  // Persiste filtros em sessionStorage e sincroniza URL para retorno fiel
  React.useEffect(() => {
    try {
      window.sessionStorage.setItem(
        PLAYBOOK_CATALOG_FILTER_KEY,
        JSON.stringify({ q: query, colecao: collection, fase: phase })
      );
    } catch {
      // ignora em modo restrito
    }
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (collection !== "all") params.set("colecao", collection);
    if (phase !== "all") params.set("fase", phase);
    const qs = params.toString();
    router.replace(qs ? `/playbook?${qs}` : "/playbook", { scroll: false });
  }, [query, collection, phase, router]);

  const filteredLessons = React.useMemo(
    () => filterPlaybookLessons({ query, collection, phase }),
    [query, collection, phase]
  );

  const hasActiveFilters =
    query.trim().length > 0 || collection !== "all" || phase !== "all";

  const clearFilters = () => {
    setQuery("");
    setCollection("all");
    setPhase("all");
  };

  const backQueryString = React.useMemo(() => {
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (collection !== "all") params.set("colecao", collection);
    if (phase !== "all") params.set("fase", phase);
    const qs = params.toString();
    return qs ? `?${qs}` : "";
  }, [query, collection, phase]);

  return (
    <div className="mx-auto flex w-full max-w-[var(--container-xl)] flex-col gap-7 px-4 pt-6 pb-10 sm:px-6 sm:pt-10 lg:px-8">
      {/* Cabeçalho editorial */}
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[var(--tracking-widest)] text-[var(--color-accent)]">
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>GINGA Playbook · 30 modelos históricos (1970–2026) · 2D</span>
          </div>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-text-primary)]">
            O jogo por trás do jogo.
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[var(--color-text-secondary)] leading-relaxed">
            Biblioteca exclusivamente 2D com 20 modelos mundiais em ordem histórica e 10 campanhas
            marcantes do Brasileirão. Cada aula reúne pergunta central, quatro etapas animadas,
            risco tático e referências.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="accent">20 MUNDIAIS</Badge>
          <Badge tone="primary">10 BRASILEIRÃO</Badge>
          <Badge tone="neutral">EXCLUSIVAMENTE 2D</Badge>
        </div>
      </header>

      {/* Barra de busca e filtros */}
      <section
        aria-label="Busca e filtros da biblioteca"
        className="flex flex-col gap-3 rounded-[var(--radius-xl)] bg-[var(--color-bg-surface)] p-4 sm:p-5 border border-[var(--color-border-subtle)]"
      >
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6">
            <SearchInput
              aria-label="Buscar por treinador, equipe ou conceito tático"
              placeholder="Buscar por treinador, equipe ou conceito (ex.: Guardiola, Sacchi, falso nove, Grêmio)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onClear={() => setQuery("")}
            />
          </div>

          <div className="lg:col-span-6 flex flex-wrap items-center lg:justify-end gap-2">
            <SegmentedControl
              ariaLabel="Filtrar coleção de modelos"
              value={collection}
              onChange={setCollection}
              options={[
                { value: "all", label: `Todos (${PLAYBOOK_LESSONS.length})` },
                { value: "world", label: "Mundiais (20)" },
                { value: "brasileirao", label: "Brasileirão (10)" },
              ]}
            />
          </div>
        </div>

        {/* Filtro por fase do jogo + contagem + limpar filtros */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div
            role="group"
            aria-label="Filtrar por fase do jogo"
            className="flex flex-wrap items-center gap-1.5"
          >
            {PHASE_FILTERS.map((opt) => {
              const active = phase === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPhase(opt.value)}
                  className={`min-h-[36px] px-3 rounded-full border text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] text-[var(--color-text-primary)]"
                      : "border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <span
              role="status"
              aria-live="polite"
              className="font-mono text-xs text-[var(--color-text-secondary)] tabular-nums"
            >
              {filteredLessons.length}{" "}
              {filteredLessons.length === 1 ? "aula encontrada" : "aulas encontradas"}
            </span>
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={clearFilters}
              >
                Limpar filtros
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Grade de aulas */}
      {filteredLessons.length === 0 ? (
        <EmptyState
          title="Nenhuma aula corresponde aos filtros"
          description="Tente remover um filtro de fase ou buscar por outro treinador, equipe ou conceito tático."
          actionLabel="Limpar filtros"
          onAction={clearFilters}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredLessons.map((lesson: PlaybookLesson) => (
            <Link
              key={lesson.slug}
              href={`/playbook/${lesson.slug}${backQueryString}`}
              className="group flex flex-col justify-between gap-4 rounded-[var(--radius-xl)] bg-[var(--color-bg-surface)] p-4 sm:p-5 border border-[var(--color-border-subtle)] transition-[border-color,background-color,transform] duration-[var(--duration-micro)] hover:border-[var(--color-primary-border)] hover:bg-[var(--color-bg-surface-elevated)] active:scale-[0.99]"
            >
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {lesson.collection === "brasileirao" ? (
                      <Badge tone="primary">BR #{lesson.rank}</Badge>
                    ) : (
                      <Badge tone="neutral">MUNDIAL</Badge>
                    )}
                    <Badge tone="accent">{PLAYBOOK_PHASE_LABELS[lesson.phase]}</Badge>
                  </div>
                  <span className="font-mono text-xs text-[var(--color-text-muted)] tabular-nums shrink-0">
                    {lesson.period}
                  </span>
                </div>

                <StaticLessonThumbnail slug={lesson.slug} />

                <div>
                  <h2 className="text-base sm:text-lg font-bold tracking-tight text-[var(--color-text-primary)] group-hover:text-white leading-snug">
                    {lesson.title}
                  </h2>
                  <p className="mt-1 text-xs font-medium text-[var(--color-primary-text)]">
                    {lesson.team} · {lesson.coach}
                  </p>
                  <p className="mt-2 text-xs text-[var(--color-text-secondary)] leading-relaxed line-clamp-2">
                    {lesson.question}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--color-border-subtle)] pt-3 text-xs font-semibold text-[var(--color-text-primary)]">
                <span>Abrir aula 2D</span>
                <ArrowRight
                  className="h-4 w-4 text-[var(--color-primary-text)] transition-transform duration-[var(--duration-micro)] group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Nota editorial oficial do JSON */}
      <footer className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-4 py-3 text-xs text-[var(--color-text-muted)] leading-relaxed">
        {PLAYBOOK_CATALOG.editorialNote}
      </footer>
    </div>
  );
}
