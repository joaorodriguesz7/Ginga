# AGENTS.md — GINGA

> *"Da várzea à prancheta: inteligência para quem vive o jogo."*

## 1. Identidade e Escopo Aprovado

**GINGA** é uma plataforma brasileira de tecnologia esportiva dedicada ao futebol, pessoal, não comercial e com **orçamento recorrente de R$ 0**.

Três pilares independentes e complementares:
- **GINGA Competições**: organização mobile-first de peladas amadoras (5+1, 6+1, grupos de 15/16/17, reservas, empréstimos, rodízio e placar rápido à beira do campo).
- **GINGA Playbook**: biblioteca de 30 modelos históricos (20 mundiais e 10 campanhas do Brasileirão, 1970–2026) com animações **exclusivamente 2D**.
- **GINGA Vision**: central interativa de análise tática de partidas **profissionais** (futebol amador fora de escopo), operando em **três modos integrados**:
  1. **Modo 01 — Vídeo**: análise sobre vídeo local (30–60 s) com ferramentas manuais sempre operacionais + detecção assistida opcional.
  2. **Modo 02 — Campo 3D**: reconstrução tática assistida de **momentos específicos** com calibração independente e validada pelo usuário (substituindo definitivamente a reconstrução automática contínua da proposta inicial).
  3. **Modo 03 — Simulação**: criação de cenários hipotéticos independentes que nunca alteram os dados originais.

## 2. Arquitetura e Fronteiras

- `apps/web/`: aplicação principal (Next.js App Router, React 19, TypeScript strict, Tailwind CSS v4, Motion, Lucide, Design System e GINGA Design Lab em `/dev/design-system` apenas em dev).
- `packages/contracts/`: contratos tipados e validados em runtime com Zod (Vision `v1.0.0`/`v1.1.0`, Competições e Playbook).
- `packages/domain/`: domínio puro independente de frameworks (políticas de integridade do Vision, motor de Competições e motor 2D + 30 cenas do Playbook).
- `services/vision-engine/`: fronteira reservada para o motor Python local (nunca importado em `apps/web` nem executado em serverless).
- `poc/` e `docs/fase-0/`: prova de conceito e evidências históricas da Fase 0 (`CONDITIONAL GO`) — **preservar integralmente**.

Os módulos Competições, Playbook e Vision não devem depender das implementações internas uns dos outros.

## 3. Regras Invioláveis de Engenharia e Integridade

1. **Orçamento R$ 0 e privacidade local**: nenhuma API paga, nenhuma GPU paga em nuvem, vídeos do usuário permanecem locais e nunca são enviados automaticamente a terceiros ou gravados em banco.
2. **Integridade do GINGA Vision (10 regras)**:
   - Nunca inventar posições `observed` para jogadores fora do enquadramento nem converter ausências (`missing_observations`) em coordenadas válidas.
   - Trocas de câmera invalidam a calibração incompatível (*fail-closed*); cada calibração pertence a seu clipe, plano e momento.
   - Medições em metros exigem geometria e escala validadas; posições `estimated` permanecem explicitamente identificadas.
   - Correções manuais preservam histórico e procedência original; cenários simulados nunca alteram dados originais e são sempre marcados como simulação.
   - Falhas do motor de IA nunca inutilizam o editor manual.
3. **Hardware de referência**: Apple M1, **8 GiB de RAM unificada**, Metal/MPS, macOS. Não carregar Three.js/WebGL globalmente.
4. **Higiene de código e repositório**: TypeScript `strict` sem `any` injustificado; nunca versionar vídeos, pesos de modelos, datasets, `.env` ou credenciais.
5. **Idioma e Git**:
   - **Português brasileiro** para interfaces, documentação, relatórios e **todos os commits** (Conventional Commits).
   - **Inglês técnico** para identificadores de código, contratos e chaves técnicas.
   - Nunca realizar `git push`, deploy ou operações destrutivas sem autorização explícita.

## 4. Comandos de Validação

```bash
npm run dev            # Inicia Next.js local em http://localhost:3000 (Design Lab em /dev/design-system)
npm run typecheck      # Verifica TypeScript strict em contracts, domain e web
npm run lint           # Executa ESLint em apps/web
npm test               # Executa suíte Vitest (regras do Vision + componentes UI)
npm run build          # Gera build de produção Next.js (Design Lab bloqueado -> 404)
npm run test:phase0    # Valida testes Python preservados da Fase 0 (pytest)
```

## 5. Documentação de Referência

- Produto e roadmap: `docs/PROJECT_OVERVIEW.md`, `docs/ROADMAP.md`, `docs/PROGRESS.md`, `docs/DECISIONS.md`
- Arquitetura e Vision: `docs/ARCHITECTURE.md`, `docs/VISION_ARCHITECTURE.md`, `docs/fase-0/RELATORIO-DE-VIABILIDADE.md`
- Experiência visual: `docs/DESIGN_BLUEPRINT.md`, `docs/DESIGN_SYSTEM.md`, `docs/MOTION_SYSTEM.md`
