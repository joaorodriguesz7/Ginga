# GINGA

> *"Da várzea à prancheta: inteligência para quem vive o jogo."*

Plataforma brasileira de inteligência futebolística — pessoal, não comercial e operada localmente com orçamento recorrente de **R$ 0**.

## Estado Atual: Fase 0 — Validação Técnica do GINGA Vision

Esta fase valida, de forma reproduzível e mensurável, a viabilidade técnica do pilar **GINGA Vision**: converter trechos reais de transmissões profissionais de futebol em uma reconstrução tática tridimensional interativa sincronizada com o vídeo original, executada 100% localmente com software open source e modelos gratuitos.

### Estrutura

```text
Ginga/
├── AGENTS.md                        # Regras, escopo e diretrizes do projeto
├── PROGRESS.md                      # Registro incremental de avanço da Fase 0
├── docs/fase-0/
│   ├── PESQUISA.md                  # Avaliação técnica das bibliotecas e métodos
│   ├── AUDITORIA-DE-DEPENDENCIAS.md # Auditoria separada de código, pesos e datasets
│   ├── ARQUITETURA.md               # Arquitetura da PoC e decisões técnicas
│   ├── CONTRATO-DE-DADOS.md         # Especificação versionada dos dados táticos
│   ├── BENCHMARKS.md                # Métricas medidas, metodologia e lacunas
│   └── RELATORIO-DE-VIABILIDADE.md  # Parecer final (GO / CONDITIONAL GO / NO-GO)
├── poc/
│   ├── vision/                      # Pipeline local de visão computacional (Python)
│   └── viewer/                      # Visualizador tático 3D sincronizado (R3F/Three.js)
└── data/                            # Não versionado (vídeos, pesos e saídas locais)
```

### Pré-requisitos Locais

- macOS (Apple Silicon) ou Linux/Windows com Python 3.11+ e Node.js 20+
- `ffmpeg` e `ffprobe` no `PATH`
- Vídeo MP4 de transmissão profissional (câmera tática principal elevada) em `data/raw/`

### Fluxo Rápido (PoC Fase 0)

Instruções detalhadas de execução e reprodução dos benchmarks estão documentadas em `poc/vision/README.md`, `poc/viewer/README.md` e `docs/fase-0/BENCHMARKS.md`.
