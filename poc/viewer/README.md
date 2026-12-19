# GINGA Vision — Visualizador Tático 3D (PoC Fase 0)

Aplicação web isolada (React + TypeScript + Three.js + React Three Fiber + Drei) para validar a reconstrução tática tridimensional sincronizada a partir dos contratos JSON reais gerados em `poc/vision`.

## Executar localmente

1. Instale as dependências:
   ```bash
   cd poc/viewer
   npm install
   ```
2. Copie ou crie links simbólicos dos artefatos locais processados (ignorados pelo Git) em `poc/viewer/public/data/` e `poc/viewer/public/video/`, ou carregue os arquivos diretamente pelos botões **Carregar JSON** e **Carregar MP4** na barra superior.
3. Inicie o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```
4. Build de verificação de tipos e bundle:
   ```bash
   npm run build
   ```
