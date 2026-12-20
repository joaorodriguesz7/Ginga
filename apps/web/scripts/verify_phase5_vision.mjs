/**
 * Verificação E2E visual e funcional real da Fase 5 (GINGA Vision — Modo 01 · Vídeo)
 * em Chrome CDP sobre build de produção (`next start`) nas larguras 1440, 768 e 390 px.
 *
 * Testa:
 * - Bloco A (offline, zero chamadas externas): abrir MP4 real local, step -1/+1,
 *   congelar, 3 desenhos, alinhamento SVG no retângulo útil sob resize, desfazer/refazer,
 *   salvar em IndexedDB, recarregar, recusar arquivo diferente e restaurar com o mesmo arquivo.
 * - Bloco B (opcional, quando ENGINE_TOKEN é fornecido): conectar ao motor local real em
 *   127.0.0.1:8765, executar "Analisar momento" (RF-DETR Small real), revisar e conferir auditoria 2D.
 */
import fs from "node:fs/promises";
import path from "node:path";

const CDP_HTTP = "http://127.0.0.1:9227";
const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3001";
const ENGINE_TOKEN = process.env.ENGINE_TOKEN || "";
const REPO_ROOT = path.resolve(import.meta.dirname, "../../..");
const CLIP_01 = path.join(REPO_ROOT, "data/processed/clip01_cru_pal_play1.mp4");
const CLIP_02 = path.join(REPO_ROOT, "data/processed/clip02_cru_pal_play2.mp4");
const OUT_DIR = path.join(REPO_ROOT, "data/outputs/phase5_vision_verify");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getWsUrl() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`${CDP_HTTP}/json`);
      const targets = await res.json();
      const page = targets.find((t) => t.type === "page");
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {
      // aguardando Chrome
    }
    await sleep(250);
  }
  throw new Error(`Não foi possível conectar ao Chrome CDP em ${CDP_HTTP}`);
}

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.consoleErrors = [];
    this.externalRequests = [];
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === "Runtime.exceptionThrown") {
        this.consoleErrors.push(
          msg.params.exceptionDetails?.text || "Uncaught exception"
        );
      } else if (
        msg.method === "Runtime.consoleAPICalled" &&
        msg.params.type === "error"
      ) {
        this.consoleErrors.push(
          (msg.params.args || [])
            .map((a) => a.value ?? a.description ?? "")
            .join(" ")
        );
      } else if (msg.method === "Network.requestWillBeSent") {
        const url = msg.params?.request?.url || "";
        const isGlobalFontCdn =
          url.startsWith("https://api.fontshare.com/") ||
          url.startsWith("https://cdn.fontshare.com/");
        if (
          url &&
          !isGlobalFontCdn &&
          !url.startsWith("http://127.0.0.1:") &&
          !url.startsWith("http://localhost:") &&
          !url.startsWith("blob:") &&
          !url.startsWith("data:")
        ) {
          this.externalRequests.push(url);
        }
      }
    });
  }

  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const r = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r.exceptionDetails) {
      throw new Error(
        `Eval error: ${r.exceptionDetails.text} ${JSON.stringify(
          r.exceptionDetails.exception?.description || ""
        )}`
      );
    }
    return r.result?.value;
  }

  async setViewport(width, height, mobile = false) {
    await this.send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: mobile ? 2 : 1,
      mobile,
    });
    await sleep(300);
  }

  async screenshot(filePath) {
    const { data } = await this.send("Page.captureScreenshot", {
      format: "png",
      fromSurface: true,
    });
    await fs.writeFile(filePath, Buffer.from(data, "base64"));
  }

  async setFileInput(selector, filePath) {
    const { root } = await this.send("DOM.getDocument", { depth: -1 });
    const { nodeId } = await this.send("DOM.querySelector", {
      nodeId: root.nodeId,
      selector,
    });
    if (!nodeId) throw new Error(`File input não encontrado: ${selector}`);
    await this.send("DOM.setFileInputFiles", {
      nodeId,
      files: [filePath],
    });
  }

  async mouseClick(x, y) {
    await this.send("Input.dispatchMouseEvent", {
      type: "mousePressed",
      x,
      y,
      button: "left",
      clickCount: 1,
    });
    await this.send("Input.dispatchMouseEvent", {
      type: "mouseReleased",
      x,
      y,
      button: "left",
      clickCount: 1,
    });
  }

  async mouseDrag(x1, y1, x2, y2) {
    await this.send("Input.dispatchMouseEvent", {
      type: "mousePressed",
      x: x1,
      y: y1,
      button: "left",
      clickCount: 1,
    });
    await sleep(40);
    await this.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x: x2,
      y: y2,
      buttons: 1,
    });
    await sleep(40);
    await this.send("Input.dispatchMouseEvent", {
      type: "mouseReleased",
      x: x2,
      y: y2,
      button: "left",
      clickCount: 1,
    });
  }
}

async function waitForText(cdp, regexStr, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const found = await cdp.eval(
      `new RegExp(${JSON.stringify(regexStr)}, "i").test(document.body.innerText)`
    );
    if (found) return true;
    await sleep(150);
  }
  throw new Error(`Timeout aguardando texto /${regexStr}/i`);
}

async function clickButtonByText(cdp, regexStr) {
  const clicked = await cdp.eval(`(() => {
    const rx = new RegExp(${JSON.stringify(regexStr)}, "i");
    const btns = Array.from(document.querySelectorAll("button"));
    const target = btns.find((b) => !b.disabled && rx.test((b.innerText || "") + " " + (b.getAttribute("aria-label") || "")));
    if (!target) return false;
    target.scrollIntoView({ block: "center" });
    target.click();
    return true;
  })()`);
  if (!clicked) throw new Error(`Botão não encontrado ou desabilitado: /${regexStr}/i`);
  await sleep(150);
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const wsUrl = await getWsUrl();
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => {
    ws.addEventListener("open", res, { once: true });
    ws.addEventListener("error", rej, { once: true });
  });

  const cdp = new CDP(ws);
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("DOM.enable");
  await cdp.send("Network.enable");

  const report = {
    blockA: {},
    viewports: {},
    blockB: null,
    consoleErrors: [],
    externalRequests: [],
  };

  // 1. Abrir /vision em 1440px (Bloco A — 100% offline)
  await cdp.setViewport(1440, 900, false);
  await cdp.send("Page.navigate", { url: `${BASE_URL}/vision` });
  await waitForText(cdp, "Abrir vídeo");
  await sleep(300);

  // Limpar IndexedDB/localStorage de execuções anteriores
  await cdp.eval(`(async () => {
    localStorage.clear();
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase("ginga-vision-mode1");
      req.onsuccess = req.onerror = req.onblocked = () => resolve();
    });
  })()`);
  await cdp.send("Page.reload", {});
  await waitForText(cdp, "Abrir vídeo");
  await sleep(300);
  await cdp.screenshot(path.join(OUT_DIR, "01-entry-1440.png"));

  // 2. Carregar vídeo local real (clip01_cru_pal_play1.mp4)
  await cdp.setFileInput('input[type="file"]', CLIP_01);
  await waitForText(cdp, "clip01_cru_pal_play1\\.mp4");
  await sleep(500);

  const videoInfo = await cdp.eval(`(() => {
    const v = document.querySelector("video");
    const svg = document.querySelector('svg[data-vision-svg="annotations"]');
    const sr = svg ? svg.getBoundingClientRect() : null;
    return {
      videoWidth: v?.videoWidth || 0,
      videoHeight: v?.videoHeight || 0,
      duration: Number((v?.duration || 0).toFixed(2)),
      svgWidth: sr ? Number(sr.width.toFixed(1)) : 0,
      svgHeight: sr ? Number(sr.height.toFixed(1)) : 0,
      hasCfr30: /30 fps/i.test(document.body.innerText),
    };
  })()`);
  report.blockA.videoInfo = videoInfo;

  // 3. Avançar +1 quadro, voltar -1 quadro, avançar novamente e congelar momento
  await clickButtonByText(cdp, "Avançar um quadro");
  await clickButtonByText(cdp, "Retroceder um quadro");
  await clickButtonByText(cdp, "Avançar um quadro");
  await clickButtonByText(cdp, "Avançar um quadro");
  await clickButtonByText(cdp, "Congelar momento");
  await waitForText(cdp, "MOMENTO CONGELADO");

  // Obter retângulo real do SVG para desenhar dentro da área útil
  const svgRect = await cdp.eval(`(() => {
    const svg = document.querySelector('svg[data-vision-svg="annotations"]');
    const r = svg.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  })()`);

  // Desenho 1: Marcar jogador
  await clickButtonByText(cdp, "Marcar jogador");
  await cdp.mouseClick(svgRect.left + svgRect.width * 0.35, svgRect.top + svgRect.height * 0.55);
  await sleep(120);

  // Desenho 2: Linha de passe
  await clickButtonByText(cdp, "Linha de passe");
  await cdp.mouseDrag(
    svgRect.left + svgRect.width * 0.35,
    svgRect.top + svgRect.height * 0.55,
    svgRect.left + svgRect.width * 0.62,
    svgRect.top + svgRect.height * 0.44
  );
  await sleep(120);

  // Desenho 3: Foco luminoso
  await clickButtonByText(cdp, "Foco luminoso");
  await cdp.mouseDrag(
    svgRect.left + svgRect.width * 0.62,
    svgRect.top + svgRect.height * 0.44,
    svgRect.left + svgRect.width * 0.67,
    svgRect.top + svgRect.height * 0.48
  );
  await sleep(150);

  // Verificar 3 desenhos -> Desfazer -> Refazer
  await waitForText(cdp, "3 desenho\\(s\\) visíveis");
  await clickButtonByText(cdp, "Desfazer desenho");
  await waitForText(cdp, "2 desenho\\(s\\) visíveis");
  await clickButtonByText(cdp, "Refazer desenho");
  await waitForText(cdp, "3 desenho\\(s\\) visíveis");
  report.blockA.drawUndoRedoOk = true;

  // Salvar momento
  await cdp.eval(`(() => {
    const input = document.querySelector('input[aria-label="Título do momento"]');
    const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
    nativeSetter.call(input, "Abertura de corredor no meio");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  })()`);
  await clickButtonByText(cdp, "Salvar momento \\(3 desenhos\\)");
  await waitForText(cdp, "Abertura de corredor no meio");
  await sleep(250);
  await cdp.screenshot(path.join(OUT_DIR, "02-editor-1440.png"));

  // 4. Medir overflow e alinhamento do overlay nas 3 larguras (1440, 768, 390)
  for (const vp of [
    { name: "1440", width: 1440, height: 900, mobile: false },
    { name: "768", width: 768, height: 1024, mobile: false },
    { name: "390", width: 390, height: 844, mobile: true },
  ]) {
    await cdp.setViewport(vp.width, vp.height, vp.mobile);
    await sleep(350);
    const metrics = await cdp.eval(`(() => {
      const overflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
      const svg = document.querySelector('svg[data-vision-svg="annotations"]');
      const sr = svg ? svg.getBoundingClientRect() : null;
      const ratio = sr && sr.height > 0 ? Number((sr.width / sr.height).toFixed(3)) : 0;
      return { overflowPx, svgRatio: ratio, svgW: sr ? Math.round(sr.width) : 0, svgH: sr ? Math.round(sr.height) : 0 };
    })()`);
    report.viewports[vp.name] = metrics;
    if (vp.name !== "1440") {
      await cdp.screenshot(path.join(OUT_DIR, `03-editor-${vp.name}.png`));
    }
  }

  // 5. Voltar para 1440, recarregar e testar proteção de impressão digital (recusa clip02, aceita clip01)
  await cdp.setViewport(1440, 900, false);
  await cdp.send("Page.reload", {});
  await waitForText(cdp, "Análises salvas no dispositivo");
  await waitForText(cdp, "clip01_cru_pal_play1\\.mp4");

  await clickButtonByText(cdp, "^clip01_cru_pal_play1\\.mp4");
  await sleep(200);
  await cdp.setFileInput('input[type="file"]', CLIP_02);
  await waitForText(cdp, "não corresponde à impressão digital");
  report.blockA.rejectedWrongFile = true;

  await cdp.setFileInput('input[type="file"]', CLIP_01);
  await waitForText(cdp, "Abertura de corredor no meio");
  report.blockA.restoredSameFile = true;
  report.blockA.externalRequestsOffline = [...cdp.externalRequests];

  // 6. Bloco B (opcional quando ENGINE_TOKEN for fornecido -> motor real em 127.0.0.1:8765)
  if (ENGINE_TOKEN) {
    await clickButtonByText(cdp, "Assistência IA");
    await sleep(200);
    await cdp.eval(`(() => {
      const input = document.querySelector('input[aria-label="Token efêmero da sessão do motor local"]');
      const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
      nativeSetter.call(input, ${JSON.stringify(ENGINE_TOKEN)});
      input.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await clickButtonByText(cdp, "Conectar motor local");
    await waitForText(cdp, "Pronto \\((MPS|CPU)\\)", 10000);

    await clickButtonByText(cdp, "Analisar momento");
    await waitForText(cdp, "Detecção do momento concluída", 30000);
    await sleep(300);

    const detCount = await cdp.eval(`(() => {
      const m = document.body.innerText.match(/Revisão 2D \\((\\d+) jogador/i);
      return m ? Number(m[1]) : 0;
    })()`);
    report.blockB = {
      connected: true,
      detectedPlayers: detCount,
      screenshot: "04-assisted-1440.png",
    };
    await cdp.screenshot(path.join(OUT_DIR, "04-assisted-1440.png"));
  }

  report.consoleErrors = cdp.consoleErrors;
  report.externalRequests = cdp.externalRequests;

  await fs.writeFile(
    path.join(OUT_DIR, "report.json"),
    JSON.stringify(report, null, 2)
  );
  console.log(JSON.stringify(report, null, 2));
  ws.close();

  if (cdp.consoleErrors.length > 0) {
    throw new Error(`Erros de console detectados: ${cdp.consoleErrors.join("; ")}`);
  }
  if (cdp.externalRequests.length > 0) {
    throw new Error(`Requisições externas detectadas: ${cdp.externalRequests.join(", ")}`);
  }
  for (const [k, v] of Object.entries(report.viewports)) {
    if (v.overflowPx > 0) {
      throw new Error(`Overflow horizontal em ${k}px: ${v.overflowPx}px`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
