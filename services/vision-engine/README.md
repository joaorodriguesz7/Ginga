# GINGA Vision Engine (`services/vision-engine`)

Serviço Python **local e opcional** para assistência de detecção de jogadores (RF-DETR Small), rastreamento por trecho delimitado (ByteTrack) e sugestão visual de uniformes (CIELAB) no **Modo 01 · Vídeo** do GINGA Vision.

> **Offline-first garantido**: o editor manual do GINGA Vision (`/vision`) funciona integralmente sem este serviço. O motor Python nunca é importado em `apps/web/`, nunca roda em funções serverless e nunca depende de `poc/` em tempo de execução.

---

## 1. Requisitos e Hardware de Referência

- **Hardware de referência**: Apple Silicon M1, **8 GiB de RAM unificada**, macOS (MPS com fallback automático para CPU).
- **Python**: `3.11+`
- **Orçamento**: R$ 0 (bibliotecas open source auditadas em [`LICENSES.md`](./LICENSES.md), sem APIs ou GPUs pagas).
- **Pesos locais (não versionados no Git)**:
  - Arquivo esperado: `data/models/rf-detr-small.pth` (Apache-2.0) ou caminho explícito em `GINGA_VISION_WEIGHTS_PATH`.
  - Se os pesos não existirem localmente, o serviço inicia em modo `degraded` (`weights_present: false`, `capabilities.detect_moment: false`) e **não** faz downloads ocultos nem quebra o editor manual.

---

## 2. Instalação Reproduzível (Ambiente Isolado)

A partir da raiz do repositório:

```bash
python3.11 -m venv services/vision-engine/.venv
source services/vision-engine/.venv/bin/activate
pip install --upgrade pip
pip install -r services/vision-engine/requirements.txt
pip install -e services/vision-engine --no-deps
```

*(Caso o arquivo `data/models/rf-detr-small.pth` ainda não esteja na máquina, posicione os pesos Apache-2.0 do RF-DETR Small em `data/models/rf-detr-small.pth` ou informe `GINGA_VISION_WEIGHTS_PATH=/caminho/para/rf-detr-small.pth`.)*

---

## 3. Como Iniciar o Motor Local

```bash
source services/vision-engine/.venv/bin/activate
python -m ginga_vision_engine.server --port 8765
```

Ao iniciar, o terminal exibe:

1. Endereço loopback fixo: `http://127.0.0.1:8765`
2. **Token efêmero da sessão** (gerado via `secrets.token_urlsafe` a cada execução)
3. Dispositivo detectado (`mps` ou `cpu`) e disponibilidade dos pesos locais

No navegador, abra `http://localhost:3000/vision`, abra seu vídeo local, acesse a aba **Assistência IA**, cole o **Token da sessão** e clique em **Conectar motor local**.

---

## 4. Segurança e Privacidade Local

- **Bind exclusivo em `127.0.0.1`**: o serviço recusa iniciar em `0.0.0.0` ou interfaces públicas.
- **Proteção contra DNS rebinding e abuso local**:
  - Validação estrita do cabeçalho `Host` (`127.0.0.1:<porta>` ou `localhost:<porta>`).
  - Allowlist exata de `Origin` (`http://localhost:3000`, `http://127.0.0.1:3000`, etc. — wildcard `*` é proibido).
  - Token efêmero obrigatório em `X-Ginga-Session-Token` (verificado com `hmac.compare_digest`).
- **Mídia e temporários**:
  - Nenhuma leitura de caminho arbitrário enviado pelo cliente.
  - Validação de assinatura (magic bytes), limite de bytes (`16 MiB` para quadro único; `256 MiB` para trecho), dimensões e duração máxima de trecho (`15 s`).
  - Diretórios temporários privados (`0o700`) são removidos no `finally`, inclusive em caso de cancelamento ou erro.
  - Nenhum log grava conteúdo de mídia, caminhos pessoais ou tokens.
- **Limites de memória (M1 8 GiB)**:
  - Carregamento preguiçoso do RF-DETR Small sob demanda.
  - Concorrência limitada a **1 job ativo por vez** (retorna HTTP `409` se ocupado).
  - Leitura incremental quadro a quadro com `cv2.VideoCapture` e limpeza de cache MPS após cada job.

---

## 5. Contratos (`v1.2.0`) e Integridade Tática

- Espelha estritamente `packages/contracts/src/vision-mode1.ts` com validação Pydantic v2 (`extra="forbid"`).
- **Separação 2D vs. Campo (m)**: sem calibração espacial validada, toda detecção retorna `position_pitch_m: null` e `position_source: "unavailable"`.
- **Quadro zero / momento único**: aceita `track_id: null` até confirmação pelo rastreador.
- **Cortes de câmera**: detector 4×4 HSV+MAD reinicia completamente o ByteTrack, zera identidades e cria novo `camera_shot_id`.
- **Ausências/oclusões**: registradas em `missing_observations`, sem inventar caixas nem estender rastros.

---

## 6. Testes Automatizados

```bash
source services/vision-engine/.venv/bin/activate
pytest services/vision-engine/tests -v
```

*(Para executar também o teste de integração real com os pesos `data/models/rf-detr-small.pth` e os clipes locais em `data/processed/`, basta que esses arquivos existam localmente — o teste é detectado automaticamente e ignorado com segurança quando não estiverem presentes.)*
