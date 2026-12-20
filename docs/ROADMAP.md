# Roadmap Oficial — GINGA

Sequência oficial de fases do projeto. Cada fase entrega resultados mensuráveis e verificáveis sem antecipar a implementação completa das fases subsequentes.

| Fase | Status | Escopo Principal |
| :--- | :---: | :--- |
| **FASE 0** | **Concluída** (`CONDITIONAL GO`) | Prova de viabilidade técnica do GINGA Vision (auditoria de ambiente, RF-DETR vs YOLOX, ByteTrack, CIELAB, calibração espacial, contrato v1.0.0, visualizador 3D PoC e benchmarks). Preservada em `poc/` e `docs/fase-0/`. |
| **FASE 1** | **Concluída** (`APROVADA`) | Fundação arquitetural modular (Next.js App Router, TypeScript strict, `@ginga/contracts`, `@ginga/domain`), identidade visual oficial (*Deep Carbon & Telemetry Blue*, logotipo *03 — Tactical Field*), Design System (tokens + 24 primitivos + 10 esportivos), Motion System, políticas de integridade do Vision reformulado e GINGA Design Lab (`/dev/design-system`). |
| **FASE 2** | **Concluída** (`APROVADA`) | Interface principal, navegação global responsiva (header desktop/tablet + barra inferior mobile), `TacticalHero` interativo, acesso assimétrico aos três pilares, páginas de entrada (`/competicoes`, `/vision`, `/playbook`), continuidade local, estados globais (`404`/`error`/`loading`) e auditoria visual nas 9 larguras. |
| **FASE 3** | **Concluída** (`APROVADA`) | **GINGA Competições** completo e operacional, mobile-first (criação rápida, 5+1 / 6+1, 15/16/17 jogadores, empréstimo inteligente, goleiros, rodízio justo, cronômetro por timestamp, placar ao vivo, persistência IndexedDB, histórico e 360 partidas simuladas). |
| **FASE 4** | **Concluída** (`APROVADA`) | **GINGA Playbook** completo: biblioteca de 30 modelos históricos (20 mundiais + 10 Brasileirão, 1970–2026), 30 cenas táticas autorais, motor 2D determinístico (`105×68 m`), prancheta interativa (`/playbook` e `/playbook/[slug]`) e continuidade local versionada. |
| **FASE 5** | **Concluída** (`APROVADA`) | **GINGA Vision — Modo 01 (Vídeo)**: editor audiovisual 100% offline (10 ferramentas manuais sobre retângulo útil, momentos em IndexedDB com impressão digital SHA-256) + motor Python local opcional (`services/vision-engine/`, `127.0.0.1`, RF-DETR Small MPS/CPU, ByteTrack, CIELAB, revisão 2D auditada). |
| **FASE 6** | **Concluída** (`APROVADA`) | **GINGA Vision — Modos 02 e 03**: calibração manual local por momento (DLT+SVD, controle independente, reprojeção de linhas), Campo 3D sob demanda (Three.js/R3F com fallback 2D, 0 bytes no Modo Vídeo) e Simulação independente com sequência editável, comparação sob mesma câmera e persistência separada IndexedDB v2. |
| **FASE 7** | Planejada | Integrações transversais, **Creative Engineering Nível 3** (transições vídeo↔campo, shaders de gramado, câmeras cinematográficas, iluminação/sombras adaptativas) e refinamento visual final. |
| **FASE 8** | Planejada | Auditoria geral (segurança, performance Lighthouse, acessibilidade WCAG, testes finais), documentação de entrega e deploy controlado. |
