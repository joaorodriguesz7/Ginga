# Domínio do GINGA Competições (Fase 3)

Regras puras implementadas em [`packages/domain/src/competicoes/`](../packages/domain/src/competicoes/) e contratos validados em runtime em [`packages/contracts/src/competicoes.ts`](../packages/contracts/src/competicoes.ts), independentes de React, Next.js ou banco.

---

## 1. Formatos e Capacidade

- **`5+1`**: `N = 6` jogadores por equipe (5 de linha + 1 goleiro); mínimo para iniciar: `12` disponíveis.
- **`6+1`**: `N = 7` jogadores por equipe (6 de linha + 1 goleiro); mínimo para iniciar: `14` disponíveis.
- Quando disponíveis `< 2 × N`, o motor informa quantos atletas faltam e sugere alternância de formato quando aplicável (ex.: `6+1 → 5+1` com 12–13 atletas). Nunca cria jogadores fictícios.

## 2. Sorteio e Quantidades Irregulares

- Embaralhamento com **Fisher-Yates** distribuindo primeiro até 1 goleiro fixo por equipe.
- Limiar de sobras (`ceil(N / 2)`):
  - **Sobras `< ceil(N / 2)`** (ex.: 13–14 em `5+1`; **15–17 em `6+1`**): vão para a **fila de rodízio** (`waitingQueueIds`) e entram por substituição prioritária ao fim de cada partida.
  - **Sobras `>= ceil(N / 2)`** (ex.: **15–17 em `5+1`**; 18–20 em `6+1`): formam uma **equipe incompleta** na fila de times, completada via empréstimo temporário ao entrar em campo.
  - **Sobras `>= N`** (ex.: 18 em `5+1`; 21 em `6+1` ou mais): formam novas equipes completas.

## 3. Empréstimo Inteligente (`loanEngine.ts`)

- Nunca seleciona atletas da equipe adversária que permanecerá em campo nem altera a equipe de origem (`fromTeamId`).
- Critérios determinísticos de prioridade: (1) disponibilidade, (2) menor `playTimeMs`, (3) maior `waitTimeMs`, (4) menor `consecutiveMatches`, (5) menor `loansCount`, (6) aptidão à posição necessária (goleiro/linha), com desempate por `joinedAtMs` e `id`.
- Empréstimos registram `startedAtMs` e são resolvidos (`endedAtMs`) ao encerrar a partida antes de calcular a próxima escalação. O organizador pode substituir qualquer empréstimo manualmente.

## 4. Goleiros e Rodízio (`goalkeeperManager.ts` / `rotationEngine.ts`)

- **2 goleiros fixos**: mantidos nos dois gols enquanto jogadores de linha rotacionam.
- **1 ou 0 goleiros fixos**: prioriza voluntários (`canPlayGoalkeeper`) e depois menor `goalkeeperTimeMs`, sempre marcando `confirmedByOrganizer: false` até confirmação/troca manual.
- **`winner_stays`**: vencedor permanece; empate exige seleção rápida pelo organizador; reservas `< ceil(N/2)` entram substituindo quem mais jogou na equipe desafiante.
- **`balanced_rotation`**: prioriza equidade de tempo jogado e descanso distribuindo os `2 × N` atletas mais prioritários.

## 5. Cronômetro, Invariantes e Persistência

- Cronômetro baseado em timestamps (`startedAtMs`, `lastResumedAtMs`, `accumulatedMs`), resiliente a pausa, reload e suspensão de aba; limites de tempo/gols sinalizam aviso sem encerramento silencioso.
- `assertSessionInvariants` valida ausência de duplicidade, respeito à capacidade `N`, exclusão de indisponíveis, preservação de origem em empréstimos, idempotência no encerramento e conservação de todos os atletas.
- Persistência local em IndexedDB (`ginga-competicoes-db`) com fallback `localStorage`, validação Zod por registro, proteção de conflito entre abas (`revision` + `BroadcastChannel`) e integração com a continuidade da tela inicial.
