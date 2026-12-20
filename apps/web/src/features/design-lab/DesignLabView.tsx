"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  Layers,
  Palette,
  Sliders,
  Sparkles,
  Type,
} from "lucide-react";
import {
  Avatar,
  Badge,
  BottomSheet,
  Button,
  Checkbox,
  ConfidenceIndicator,
  Dialog,
  Divider,
  DropdownMenu,
  EmptyState,
  ErrorState,
  FormationBadge,
  GingaLogo,
  GingaMark,
  IconButton,
  Input,
  LoadingState,
  MatchTimer,
  NumberDisplay,
  ObservationStatus,
  PlayerAvatar,
  Progress,
  ScoreDisplay,
  SearchInput,
  SegmentedControl,
  Select,
  SimulationBadge,
  Skeleton,
  Surface,
  Switch,
  Tabs,
  TeamIndicator,
  Tooltip,
  useToast,
} from "@/design-system";
import { CompeticoesDemo } from "./CompeticoesDemo";
import { PlaybookDemo } from "./PlaybookDemo";
import { VisionDemo } from "./VisionDemo";

const PALETTE_SWATCHES = [
  { name: "Deep Carbon Canvas", hex: "#0B0E14", token: "--color-bg-canvas", role: "Background principal" },
  { name: "Carbon Surface", hex: "#131822", token: "--color-bg-surface", role: "Superfícies primárias" },
  { name: "Elevated Surface", hex: "#19202D", token: "--color-bg-surface-elevated", role: "Cards elevados / menus" },
  { name: "Telemetry Blue", hex: "#2F6BFF", token: "--color-primary", role: "Ação primária e foco" },
  { name: "Cyan Telemetry", hex: "#00D1FF", token: "--color-accent", role: "Acento seletivo / simulação" },
  { name: "Axis Slate", hex: "#64748B", token: "--color-axis-line", role: "Linhas, eixos e bordas" },
  { name: "Success", hex: "#10B981", token: "--color-success", role: "Observado / validado" },
  { name: "Warning", hex: "#F59E0B", token: "--color-warning", role: "Estimado / alerta" },
  { name: "Error", hex: "#EF4444", token: "--color-error", role: "Indisponível / falha" },
] as const;

export function DesignLabView() {
  const { pushToast } = useToast();
  const [searchValue, setSearchValue] = React.useState("");
  const [selectedRole, setSelectedRole] = React.useState("meia");
  const [checkedRule, setCheckedRule] = React.useState(true);
  const [reducedGlow, setReducedGlow] = React.useState(false);
  const [segmentValue, setSegmentValue] = React.useState<"video" | "3d" | "sim">("video");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [sheetOpen, setSheetOpen] = React.useState(false);

  return (
    <div className="min-h-dvh bg-[var(--color-bg-canvas)] text-[var(--color-text-primary)] pb-16">
      {/* Cabeçalho fixo do laboratório interno */}
      <header className="sticky top-0 z-[var(--z-sticky)] border-b border-[var(--color-border-subtle)] bg-[rgba(11,14,20,0.88)] backdrop-blur-[var(--blur-md)]">
        <div className="mx-auto flex max-w-[var(--container-xl)] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <GingaLogo size="sm" />
            <Badge tone="primary" dot className="hidden xs:inline-flex">
              DESIGN LAB · DEV ONLY
            </Badge>
          </div>
          <nav aria-label="Navegação do Design Lab" className="flex items-center gap-2">
            <a
              href="#demonstracoes"
              className="hidden md:inline-flex items-center rounded-[var(--radius-sm)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)]"
            >
              Demonstrações
            </a>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] text-xs font-medium text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Início</span>
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex max-w-[var(--container-xl)] flex-col gap-10 px-4 pt-8 sm:px-6">
        {/* Hero do Laboratório */}
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent">DEEP CARBON & TELEMETRY BLUE</Badge>
            <Badge tone="neutral">FASE 1 · FUNDAÇÃO</Badge>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-text-primary)] max-w-3xl">
            GINGA Design Lab
          </h1>
          <p className="max-w-2xl text-sm sm:text-base text-[var(--color-text-secondary)] leading-relaxed">
            Ambiente interno de validação visual, interativa e responsiva do Design System
            oficial do GINGA — <em className="text-[var(--color-text-primary)] not-italic">“Da várzea à prancheta: inteligência para quem vive o jogo.”</em>
            {" "}Esta rota permanece fora da navegação pública e bloqueada (HTTP 404) em produção.
          </p>
        </section>

        {/* 1. Identidade & Logotipo 03 — Tactical Field */}
        <section aria-labelledby="sec-brand" className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
            <h2 id="sec-brand" className="text-xl font-semibold">
              1. Identidade & Logotipo (03 — Tactical Field)
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Surface elevation="surface" padding="lg" className="flex flex-col items-start justify-between gap-6">
              <GingaLogo size="lg" showTagline />
              <p className="text-xs text-[var(--color-text-secondary)]">
                Assinatura principal sobre Deep Carbon (
                <code className="text-[var(--color-text-primary)]">#0B0E14</code> /{" "}
                <code className="text-[var(--color-text-primary)]">#131822</code>) com símbolo
                geométrico 03 — Tactical Field e wordmark em Satoshi Bold.
              </p>
            </Surface>

            <Surface elevation="elevated" padding="lg" className="flex flex-col items-center justify-center gap-4">
              <GingaMark size={84} className="text-[var(--color-primary)]" />
              <span className="font-mono text-xs text-[var(--color-text-secondary)]">
                Símbolo isolado · Telemetry Blue #2F6BFF
              </span>
            </Surface>

            <Surface elevation="base" padding="lg" className="flex flex-col items-center justify-center gap-4">
              <GingaMark size={64} className="text-[var(--color-text-primary)]" />
              <span className="font-mono text-xs text-[var(--color-text-secondary)]">
                Versão monocromática clara · Uso editorial
              </span>
            </Surface>
          </div>
        </section>

        {/* 2. Paleta Oficial & Escalas */}
        <section aria-labelledby="sec-palette" className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
            <h2 id="sec-palette" className="text-xl font-semibold">
              2. Paleta Oficial & Tokens de Superfície
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {PALETTE_SWATCHES.map((sw) => (
              <Surface key={sw.hex} elevation="surface" padding="sm" className="flex items-center gap-3.5">
                <div
                  className="h-12 w-12 shrink-0 rounded-[var(--radius-md)] border border-white/15 shadow-inner"
                  style={{ backgroundColor: sw.hex }}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--color-text-primary)] truncate">
                      {sw.name}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--color-text-secondary)]">
                      {sw.hex}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--color-text-muted)] truncate">
                    {sw.role} · <code>{sw.token}</code>
                  </p>
                </div>
              </Surface>
            ))}
          </div>
        </section>

        {/* 3. Tipografia & Espaçamento */}
        <section aria-labelledby="sec-type" className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Type className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
            <h2 id="sec-type" className="text-xl font-semibold">
              3. Tipografia (Satoshi · Inter · JetBrains Mono) & Ritmo Espacial
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Surface elevation="surface" padding="md" className="flex flex-col gap-4">
              <div>
                <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                  DISPLAY / TÍTULOS · SATOSHI
                </span>
                <p className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  Inteligência para quem vive o jogo.
                </p>
              </div>
              <Divider />
              <div>
                <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                  INTERFACE & LEITURA · INTER
                </span>
                <p className="mt-1 text-sm text-[var(--color-text-secondary)] leading-relaxed">
                  Hierarquia objetiva para leitura rápida tanto à beira do campo sob luz
                  natural quanto em análises táticas detalhadas no desktop.
                </p>
              </div>
              <Divider />
              <div className="flex flex-wrap items-end justify-between gap-4">
                <NumberDisplay value="105.0 × 68.0" unit="m" label="MÉTRICAS · JETBRAINS MONO" size="md" />
                <NumberDisplay value="00:42.8" unit="s" label="TABULAR NUMS" size="md" />
              </div>
            </Surface>

            <Surface elevation="surface" padding="md" className="flex flex-col gap-3">
              <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                ESCALA DE ESPAÇAMENTO (BASE 4 PX) & ELEVAÇÕES
              </span>
              <div className="flex flex-col gap-2">
                {[
                  { token: "--space-2", px: "8px", w: "w-2" },
                  { token: "--space-4", px: "16px", w: "w-4" },
                  { token: "--space-6", px: "24px", w: "w-6" },
                  { token: "--space-8", px: "32px", w: "w-8" },
                  { token: "--space-12", px: "48px", w: "w-12" },
                  { token: "--space-16", px: "64px", w: "w-16" },
                ].map((s) => (
                  <div key={s.token} className="flex items-center gap-3 text-xs font-mono">
                    <span className="w-24 text-[var(--color-text-secondary)]">{s.token}</span>
                    <span className={`h-3 rounded-sm bg-[var(--color-primary)] ${s.w}`} />
                    <span className="text-[var(--color-text-muted)]">{s.px}</span>
                  </div>
                ))}
              </div>
              <Divider label="Elevações" />
              <div className="grid grid-cols-3 gap-2 text-center font-mono text-[11px]">
                <Surface elevation="base" padding="sm">base</Surface>
                <Surface elevation="surface" padding="sm">surface</Surface>
                <Surface elevation="elevated" padding="sm">elevated</Surface>
              </div>
            </Surface>
          </div>
        </section>

        {/* 4. Componentes Fundamentais (24 Primitivos) */}
        <section aria-labelledby="sec-primitives" className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
            <h2 id="sec-primitives" className="text-xl font-semibold">
              4. Componentes Fundamentais (24 Primitivos Interativos)
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Ações, Overlays, Badges e Tooltip */}
            <Surface elevation="surface" padding="md" className="flex flex-col gap-4">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--color-text-muted)]">
                Botões, Overlays & Feedback Imediato
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="primary">Primário</Button>
                <Button variant="secondary">Secundário</Button>
                <Button variant="subtle">Sutil</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="danger">Perigo</Button>
                <Button variant="primary" loading>Salvando</Button>
                <Button variant="secondary" disabled>Desabilitado</Button>
                <Tooltip content="Notificações táticas (hover ou foco)">
                  <IconButton
                    label="Testar notificação"
                    icon={<Bell className="h-4 w-4" />}
                    onClick={() =>
                      pushToast({
                        title: "Toast disparado",
                        description: "Feedback não-bloqueante com saída automática.",
                        tone: "info",
                      })
                    }
                  />
                </Tooltip>
              </div>

              <Divider />

              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" onClick={() => setDialogOpen(true)}>
                  Abrir Dialog
                </Button>
                <Button size="sm" onClick={() => setSheetOpen(true)}>
                  Abrir BottomSheet
                </Button>
                <DropdownMenu
                  triggerLabel="Menu de ações"
                  items={[
                    {
                      id: "cal",
                      label: "Confirmar referências",
                      onSelect: () =>
                        pushToast({
                          title: "Ação selecionada",
                          description: "Referências confirmadas no menu.",
                          tone: "success",
                        }),
                    },
                    {
                      id: "sim",
                      label: "Duplicar como simulação",
                      onSelect: () =>
                        pushToast({ title: "Cenário duplicado como hipótese", tone: "info" }),
                    },
                    {
                      id: "reset",
                      label: "Invalidar calibração",
                      danger: true,
                      onSelect: () =>
                        pushToast({
                          title: "Calibração invalidada",
                          description: "Comportamento fail-closed acionado.",
                          tone: "error",
                        }),
                    },
                  ]}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="neutral">NEUTRAL</Badge>
                <Badge tone="primary" dot>PRIMARY</Badge>
                <Badge tone="accent">ACCENT</Badge>
                <Badge tone="success">VALID</Badge>
                <Badge tone="warning">DEGRADED</Badge>
                <Badge tone="error">UNAVAILABLE</Badge>
                <Avatar name="João Paulo" size="sm" />
                <Avatar name="Pep Guardiola" size="md" accentColor="#2F6BFF" />
              </div>
            </Surface>

            {/* Formulários & Seleção */}
            <Surface elevation="surface" padding="md" className="flex flex-col gap-4">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--color-text-muted)]">
                Entradas, Seleção & Navegação Interna
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Nome da pelada"
                  placeholder="Ex.: Terça 20h · Quadra Sul"
                  hint="Criação rápida com poucos toques"
                />
                <Input
                  label="Validação de erro"
                  defaultValue="valor inválido"
                  error="Informe entre 10 e 24 participantes."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <SearchInput
                  label="Buscar filosofia tática"
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  onClear={() => setSearchValue("")}
                  placeholder="Cruyff, Guardiola, Ancelotti..."
                />
                <Select
                  label="Função tática"
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value)}
                  options={[
                    { value: "goleiro", label: "Goleiro" },
                    { value: "zagueiro", label: "Zagueiro" },
                    { value: "meia", label: "Meia Interior" },
                    { value: "atacante", label: "Atacante" },
                  ]}
                />
              </div>

              <SegmentedControl
                ariaLabel="Modos do GINGA Vision"
                value={segmentValue}
                onChange={setSegmentValue}
                fullWidth
                options={[
                  { value: "video", label: "Modo 01 · Vídeo" },
                  { value: "3d", label: "Modo 02 · Campo 3D" },
                  { value: "sim", label: "Modo 03 · Simulação" },
                ]}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <Checkbox
                  checked={checkedRule}
                  onChange={setCheckedRule}
                  label="Exigir geometria validada"
                  description="Política fail-closed para medições em metros"
                />
                <Switch
                  checked={reducedGlow}
                  onChange={setReducedGlow}
                  label="Contraste tático alto"
                  description="Foco em leitura sob luz externa"
                />
              </div>
            </Surface>

            {/* Estados de Carregamento, Progresso, Vazio e Erro */}
            <Surface elevation="surface" padding="md" className="lg:col-span-2 flex flex-col gap-4">
              <Tabs
                ariaLabel="Estados de sistema e componentes"
                items={[
                  {
                    id: "states",
                    label: "Estados de Sistema",
                    badge: "4",
                    content: (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <EmptyState
                          title="Nenhum momento calibrado neste clipe"
                          description="Pause o vídeo profissional no lance desejado e confirme quatro referências do gramado para habilitar a visão 3D."
                          actionLabel="Selecionar momento"
                          onAction={() =>
                            pushToast({ title: "Fluxo de seleção demonstrativo", tone: "info" })
                          }
                        />
                        <div className="flex flex-col gap-3">
                          <ErrorState
                            title="Motor Python local offline"
                            description="A detecção automática está indisponível, mas todas as ferramentas manuais do editor continuam ativas."
                            retryLabel="Reconectar"
                            onRetry={() =>
                              pushToast({
                                title: "Verificação local concluída",
                                description: "Modo manual preservado conforme Regra 9.",
                                tone: "info",
                              })
                            }
                          />
                          <LoadingState label="Validando integridade espacial do momento..." />
                        </div>
                      </div>
                    ),
                  },
                  {
                    id: "progress",
                    label: "Progresso & Skeleton",
                    badge: "2",
                    content: (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-3">
                          <Progress value={92} label="Cobertura de rastreamento (demo)" tone="success" />
                          <Progress value={64} label="Confiança da calibração (demo)" tone="warning" />
                        </div>
                        <div className="flex flex-col gap-2.5 p-3 rounded-[var(--radius-md)] bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)]">
                          <Skeleton className="h-4 w-2/3" />
                          <Skeleton className="h-3 w-full" />
                          <Skeleton className="h-3 w-4/5" />
                        </div>
                      </div>
                    ),
                  },
                ]}
              />
            </Surface>
          </div>
        </section>

        {/* 5. Componentes Esportivos Iniciais (10 Componentes) */}
        <section aria-labelledby="sec-sports" className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
            <h2 id="sec-sports" className="text-xl font-semibold">
              5. Componentes Esportivos Iniciais (10 Componentes de Domínio)
            </h2>
          </div>

          <Surface elevation="surface" padding="md" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <PlayerAvatar name="Matheus Pereira" number={10} teamColor="#2F6BFF" roleLabel="MEIA · EQUIPE A" />
              <PlayerAvatar name="Raphael Veiga" number={23} teamColor="#E2E8F0" roleLabel="MEIA · EQUIPE B" />
              <TeamIndicator name="Cruzeiro" shortName="CRU" color="#2F6BFF" playerCount={11} />
              <TeamIndicator name="Palmeiras" shortName="PAL" color="#E2E8F0" playerCount={11} />
              <FormationBadge formation="4-3-3" phase="Pressão Alta" />
              <MatchTimer seconds={1423} periodLabel="1º TEMPO" running />
            </div>

            <Divider label="Procedência & Simulação (Contrato Vision)" />

            <div className="flex flex-wrap items-center gap-2.5">
              <ObservationStatus source="observed" />
              <ObservationStatus source="estimated" />
              <ObservationStatus source="manually_corrected" />
              <ObservationStatus source="unavailable" />
              <SimulationBadge />
              <ConfidenceIndicator confidence={0.94} />
              <ConfidenceIndicator confidence={0.61} label="Escala" />
            </div>
          </Surface>
        </section>

        {/* 6. Três Demonstrações Interativas de Produto */}
        <section
          id="demonstracoes"
          data-section="demos"
          aria-labelledby="sec-demos"
          className="flex flex-col gap-5 scroll-mt-20"
        >
          <div>
            <Badge tone="primary" dot className="mb-2">
              VALIDAÇÃO EM CONTEXTO REAL DE PRODUTO
            </Badge>
            <h2 id="sec-demos" className="text-2xl font-bold">
              6. Demonstrações dos Três Pilares
            </h2>
            <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
              Composições interativas isoladas para testar ritmo, hierarquia, responsividade e
              integridade de domínio antes da construção das telas definitivas nas Fases 2–6.
            </p>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <CompeticoesDemo />
            <VisionDemo />
          </div>

          <PlaybookDemo />
        </section>
      </main>

      {/* Overlays demonstrativos */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Confirmar calibração do momento"
        description="Exemplo de diálogo modal com fechamento por tecla Esc, foco visível e animação composta."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setDialogOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setDialogOpen(false);
                pushToast({
                  title: "Momento confirmado",
                  description: "Geometria e escala validadas na demonstração.",
                  tone: "success",
                });
              }}
            >
              Confirmar
            </Button>
          </>
        }
      >
        <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
          Cada momento no Modo 02 do GINGA Vision possui uma calibração independente validada
          pelo usuário antes da projeção no campo tridimensional.
        </p>
      </Dialog>

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Empréstimo rápido de goleiro (Mobile)"
      >
        <div className="flex flex-col gap-3">
          <p className="text-xs text-[var(--color-text-secondary)]">
            Painel inferior ergonômico com suporte a safe-area, projetado para uso com uma mão
            no pilar GINGA Competições.
          </p>
          <ScoreDisplay
            homeName="Colete Azul"
            homeColor="#2F6BFF"
            homeScore={2}
            awayName="Colete Branco"
            awayColor="#E2E8F0"
            awayScore={1}
          />
          <Button variant="primary" fullWidth size="lg" onClick={() => setSheetOpen(false)}>
            Confirmar empréstimo temporário
          </Button>
        </div>
      </BottomSheet>
    </div>
  );
}
