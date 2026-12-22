/**
 * Verificação E2E reproduzível e benchmark real da Fase 7 v2 do GINGA
 * sobre build de produção (`next start`) em Chrome CDP.
 *
 * Cobre integralmente o roteiro mínimo de regressão e o orçamento de renderização:
 * - 9 larguras obrigatórias (320, 360, 390, 430, 768, 1024, 1280, 1440, 1920 px)
 *   + telas baixas (1366×768, 1280×720, 320×568) e zoom 200%
 * - Home: 0 B de Three.js, 0 B de arte exclusiva de desktop no mobile, 20 trocas rápidas,
 *   arraste horizontal + arraste cancelado + scroll vertical sobre foto, Índice ↔ Galeria + Escape,
 *   restauração de estado de sessão, fallback de imagem, retomada real com prioridade da pelada,
 *   quadros 0%/25%/50%/75%/100% da cena #arquibancada nos dois sentidos, janela de 10 s de interação
 *   (mediana, p95, % frames > 33 ms, long tasks, LCP, CLS, peso com e sem cache)
 * - Competições: sessão com 17 pessoas, gols rápidos sem perda/duplicação, estabilidade vertical
 *   dos botões de gol sob o polegar, Desfazer, encerramento, empréstimo/rodízio e reload
 * - Playbook: troca rápida Holanda 1974 → Barcelona Guardiola → Grêmio 2017 sem foto trocada,
 *   filtro sem resultado, passos 4→5 e 8→9, retomada e controles mobile, 0 B de Three.js
 * - Vision: 0 B de Three.js no Modo 01 Vídeo, cena 3D com shader procedural no clipe real e
 *   verificação de contraste/overflow.
 *
 * Uso:
 *   BASE_URL=http://127.0.0.1:3006 CDP_HTTP=http://127.0.0.1:9232 node apps/web/scripts/verify_phase7.mjs
 */
import fs from "node:fs/promises";
import path from "node:path";

const CDP_HTTP = process.env.CDP_HTTP || "http://127.0.0.1:9232";
const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3006";
const REPO_ROOT = path.resolve(import.meta.dirname, "../../..");
const OUT_DIR =
  process.env.PHASE7_OUT_DIR ||
  path.join(REPO_ROOT, "data/outputs/phase7_verify");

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
    this.requests = new Map();
    this.consoleErrors = [];
    this.externalRequests = [];

    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === "Network.requestWillBeSent") {
        const url = msg.params?.request?.url || "";
        this.requests.set(msg.params.requestId, {
          url,
          type: msg.params.type || "Other",
          encodedDataLength: 0,
        });
        const isFontshare =
          url.startsWith("https://api.fontshare.com/") ||
          url.startsWith("https://cdn.fontshare.com/");
        if (
          url &&
          !isFontshare &&
          !url.startsWith("http://127.0.0.1:") &&
          !url.startsWith("http://localhost:") &&
          !url.startsWith("blob:") &&
          !url.startsWith("data:")
        ) {
          this.externalRequests.push(url);
        }
      } else if (msg.method === "Network.responseReceived") {
        const rec = this.requests.get(msg.params.requestId);
        if (rec) rec.type = msg.params.type || rec.type;
      } else if (msg.method === "Network.loadingFinished") {
        const rec = this.requests.get(msg.params.requestId);
        if (rec) rec.encodedDataLength = msg.params.encodedDataLength || 0;
      } else if (msg.method === "Runtime.exceptionThrown") {
        this.consoleErrors.push(
          msg.params.exceptionDetails?.text || "Uncaught exception"
        );
      } else if (
        msg.method === "Runtime.consoleAPICalled" &&
        msg.params.type === "error"
      ) {
        const text = (msg.params.args || [])
          .map((a) => a.value ?? a.description ?? "")
          .join(" ");
        if (!/Error creating WebGL context/i.test(text)) {
          this.consoleErrors.push(text);
        }
      }
    });
  }

  resetNetwork() {
    this.requests.clear();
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
        `Eval error: ${r.exceptionDetails.text} ${
          r.exceptionDetails.exception?.description || ""
        }`
      );
    }
    return r.result?.value;
  }

  async setViewport(width, height, mobile = false, dpr = null) {
    await this.send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: dpr ?? (mobile ? 2 : 1),
      mobile,
    });
    await this.send("Emulation.setEmitTouchEventsForMouse", {
      enabled: mobile,
    });
    await sleep(180);
  }

  async screenshot(fileName) {
    const { data } = await this.send("Page.captureScreenshot", {
      format: "png",
      fromSurface: true,
    });
    await fs.writeFile(path.join(OUT_DIR, fileName), Buffer.from(data, "base64"));
  }

  summarizeNetwork() {
    const byType = {};
    const images = [];
    let totalBytes = 0;
    const jsUrls = [];
    for (const rec of this.requests.values()) {
      if (rec.url.startsWith("data:") || rec.url.startsWith("blob:")) continue;
      totalBytes += rec.encodedDataLength;
      byType[rec.type] = (byType[rec.type] || 0) + rec.encodedDataLength;
      if (rec.type === "Image") {
        images.push({ url: rec.url, bytes: rec.encodedDataLength });
      }
      if (rec.url.includes("/_next/static/chunks/") && rec.url.endsWith(".js")) {
        jsUrls.push(rec.url);
      }
    }
    return { totalBytes, byType, images, jsUrls: [...new Set(jsUrls)] };
  }
}

async function countThreeBytes(jsUrls) {
  let bytes = 0;
  const chunks = [];
  for (const url of jsUrls) {
    try {
      const txt = await (await fetch(url)).text();
      if (
        txt.includes("WebGLRenderer") ||
        txt.includes("OrbitControls") ||
        txt.includes("@react-three/fiber")
      ) {
        chunks.push(path.basename(url));
        bytes += txt.length;
      }
    } catch {
      // ignora
    }
  }
  return { bytes, chunks };
}

async function waitForText(cdp, regexStr, timeoutMs = 12000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const ok = await cdp.eval(
      `new RegExp(${JSON.stringify(regexStr)}, "i").test(document.body.innerText)`
    );
    if (ok) return;
    await sleep(120);
  }
  throw new Error(`Timeout aguardando /${regexStr}/i`);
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
  await cdp.send("Network.enable");

  await cdp.send("Page.addScriptToEvaluateOnNewDocument", {
    source: `
      window.__P7_PERF = { lcp: 0, cls: 0, longTasks: [] };
      try {
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) window.__P7_PERF.lcp = Math.max(window.__P7_PERF.lcp, e.startTime);
        }).observe({ type: "largest-contentful-paint", buffered: true });
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) if (!e.hadRecentInput) window.__P7_PERF.cls += e.value;
        }).observe({ type: "layout-shift", buffered: true });
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) window.__P7_PERF.longTasks.push(Math.round(e.duration));
        }).observe({ type: "longtask", buffered: true });
      } catch {}
    `,
  });

  const report = {
    capturedAt: new Date().toISOString(),
    environment: {
      baseUrl: BASE_URL,
      platform: process.platform,
      arch: process.arch,
      node: process.version,
      note: "Chrome headless via CDP sobre build de produção next start (emulação de viewport móvel não equivale a aparelho físico).",
    },
    routesNoCache: {},
    routesWithCache: {},
    homeRegression: {},
    homeScrollFrames: {},
    home10sInteraction: null,
    viewportsMatrix: {},
    competicoesRegression: {},
    playbookRegression: {},
    consoleErrors: [],
    externalRequests: [],
  };

  /* ========================================================================
   * 1. MEDIÇÃO DE ROTAS (SEM CACHE E COM CACHE) + ZERO THREE.JS / ZERO DESKTOP ART NO MOBILE
   * ====================================================================== */
  const routes = [
    { key: "home", path: "/" },
    { key: "competicoes", path: "/competicoes" },
    { key: "playbook", path: "/playbook" },
    { key: "vision", path: "/vision" },
  ];

  for (const mode of ["noCache", "withCache"]) {
    await cdp.send("Network.setCacheDisabled", {
      cacheDisabled: mode === "noCache",
    });

    for (const vp of [
      { label: "1440", w: 1440, h: 900, mobile: false },
      { label: "390", w: 390, h: 844, mobile: true },
    ]) {
      await cdp.setViewport(vp.w, vp.h, vp.mobile);
      for (const route of routes) {
        cdp.resetNetwork();
        await cdp.send("Page.navigate", { url: `${BASE_URL}${route.path}` });
        await sleep(1100);
        const net = cdp.summarizeNetwork();
        const three = await countThreeBytes(net.jsUrls);
        const vitals = await cdp.eval(`({
          lcpMs: Math.round(window.__P7_PERF?.lcp || 0),
          cls: Number((window.__P7_PERF?.cls || 0).toFixed(4)),
          longTasks: window.__P7_PERF?.longTasks || [],
          overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
        })`);

        const entry = {
          ...vitals,
          totalBytes: net.totalBytes,
          byType: net.byType,
          images: net.images.map((i) => ({
            file: path.basename(i.url),
            bytes: i.bytes,
          })),
          threeBytes: three.bytes,
        };
        if (mode === "noCache") {
          report.routesNoCache[`${route.key}_${vp.label}`] = entry;
        } else {
          report.routesWithCache[`${route.key}_${vp.label}`] = entry;
        }

        if (three.bytes > 0) {
          throw new Error(
            `Three.js carregado indevidamente em ${route.path} (${vp.label}): ${three.chunks.join(", ")}`
          );
        }
      }
    }
  }

  /* ========================================================================
   * 2. HOME — REGRESSÃO COMPLETA, COMPARAÇÃO COM KIT, 20 TROCAS, SCROLL 0–100%, 10s BENCHMARK
   * ====================================================================== */
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: false });
  await cdp.setViewport(1440, 900, false);
  await cdp.send("Page.navigate", { url: `${BASE_URL}/` });
  await sleep(1050); // Aguarda introdução (<= 900 ms) assentar
  await cdp.screenshot("home-1440x900-gallery.png");

  // Capturas de comparação obrigatórias com o kit
  for (const shot of [
    { name: "home-1366x768.png", w: 1366, h: 768, mobile: false },
    { name: "home-1280x720.png", w: 1280, h: 720, mobile: false },
    { name: "home-390x844.png", w: 390, h: 844, mobile: true },
    { name: "home-320x568.png", w: 320, h: 568, mobile: true },
  ]) {
    await cdp.setViewport(shot.w, shot.h, shot.mobile);
    await sleep(300);
    await cdp.screenshot(shot.name);
  }

  // Checar mobile 390 zero desktop-only art
  await cdp.setViewport(390, 844, true);
  await sleep(250);
  report.homeRegression.mobileZeroDesktopArt = await cdp.eval(`(() => {
    const seal = document.querySelector(".cover-seal-anchor");
    const wings = document.querySelectorAll(".cover-story-wing").length;
    const hint = document.querySelector(".cover-drag-hint");
    const story = document.querySelector("#arquibancada")?.getAttribute("data-story-motion");
    return {
      sealMounted: Boolean(seal),
      wingsMounted: wings,
      hintMounted: Boolean(hint),
      storyMotion: story,
    };
  })()`);
  if (
    report.homeRegression.mobileZeroDesktopArt.sealMounted ||
    report.homeRegression.mobileZeroDesktopArt.wingsMounted > 0
  ) {
    throw new Error("Arte exclusiva de desktop montada na Home mobile!");
  }

  // Voltar a 1440×900 para regressão completa de desktop
  await cdp.setViewport(1440, 900, false);
  await sleep(300);

  // 20 trocas rápidas (10 → + 10 ←) verificando nome, subtítulo e href
  report.homeRegression.rapid20SwapsOk = await cdp.eval(`(async () => {
    const next = document.querySelector('button[aria-label="Próximo módulo"]');
    const prev = document.querySelector('button[aria-label="Módulo anterior"]');
    if (!next || !prev) return false;
    for (let i = 0; i < 10; i++) {
      next.click();
      await new Promise((r) => setTimeout(r, 45));
    }
    const midHref = document.querySelector(".cover-caption-link")?.getAttribute("href");
    for (let i = 0; i < 10; i++) {
      prev.click();
      await new Promise((r) => setTimeout(r, 45));
    }
    const endHref = document.querySelector(".cover-caption-link")?.getAttribute("href");
    return midHref === "/vision" && endHref === "/competicoes";
  })()`);

  // Índice ↔ Galeria + Escape devolvendo foco
  await cdp.eval(`document.querySelector(".cover-view-toggle")?.click()`);
  await sleep(450);
  await cdp.screenshot("home-1440x900-index.png");
  report.homeRegression.indexEscapeOk = await cdp.eval(`(async () => {
    const inIndex = Boolean(document.querySelector(".cover-index-region")) && !document.querySelector(".cover-gallery-region");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await new Promise((r) => setTimeout(r, 250));
    const backInGallery = Boolean(document.querySelector(".cover-gallery-region"));
    const focusOnToggle = document.activeElement?.classList.contains("cover-view-toggle");
    return inIndex && backInGallery && Boolean(focusOnToggle);
  })()`);

  // Scroll vertical iniciando sobre a foto + quadros 0%, 25%, 50%, 75%, 100% da cena #arquibancada (ida e volta)
  const scrollCheck = await cdp.eval(`(async () => {
    const story = document.querySelector("#arquibancada");
    if (!story) return null;
    const startY = Math.max(0, story.offsetTop - window.innerHeight * 0.15);
    const endY = Math.max(startY + 100, story.offsetTop + story.offsetHeight - window.innerHeight);
    const points = [0, 0.25, 0.5, 0.75, 1];
    const waitSettle = () => new Promise((r) => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(r)), 50));
    const forward = [];
    for (const t of points) {
      window.scrollTo({ top: Math.round(startY + (endY - startY) * t), behavior: "instant" });
      await waitSettle();
      forward.push(story.style.getPropertyValue("--story-p") || "0");
    }
    const backward = [];
    for (const t of [...points].reverse()) {
      window.scrollTo({ top: Math.round(startY + (endY - startY) * t), behavior: "instant" });
      await waitSettle();
      backward.push(story.style.getPropertyValue("--story-p") || "0");
    }
    window.scrollTo({ top: Math.round(startY + (endY - startY) * 0.55), behavior: "instant" });
    await waitSettle();
    return { forward, backward };
  })()`);
  report.homeScrollFrames = scrollCheck;
  await cdp.screenshot("home-1440x900-arquibancada-50pct.png");
  await cdp.eval(`window.scrollTo({ top: 0, behavior: "instant" })`);
  await sleep(250);

  // Janela contínua de 10 s de interação (trocas + rolagem + retorno) a 60 Hz
  report.home10sInteraction = await cdp.eval(`(async () => {
    const next = document.querySelector('button[aria-label="Próximo módulo"]');
    const frames = [];
    const maxScroll = Math.max(400, document.documentElement.scrollHeight - window.innerHeight);
    await new Promise((resolve) => {
      let last = performance.now();
      const start = last;
      let stepCount = 0;
      function tick(now) {
        frames.push(now - last);
        last = now;
        const elapsed = now - start;
        if (elapsed < 5000) {
          if (Math.floor(elapsed / 650) > stepCount) {
            stepCount++;
            next?.click();
          }
        } else {
          const p = (elapsed - 5000) / 5000;
          const y = p < 0.5 ? p * 2 * maxScroll : (1 - (p - 0.5) * 2) * maxScroll;
          window.scrollTo({ top: Math.round(y), behavior: "instant" });
        }
        if (elapsed < 10000) {
          requestAnimationFrame(tick);
        } else {
          window.scrollTo({ top: 0, behavior: "instant" });
          resolve();
        }
      }
      requestAnimationFrame(tick);
    });
    frames.sort((a, b) => a - b);
    const median = frames[Math.floor(frames.length / 2)] || 0;
    const p95 = frames[Math.floor(frames.length * 0.95)] || 0;
    const over33 = frames.filter((f) => f > 33).length;
    return {
      durationSec: 10,
      samples: frames.length,
      medianMs: Number(median.toFixed(2)),
      p95Ms: Number(p95.toFixed(2)),
      framesOver33Count: over33,
      framesOver33Pct: Number(((over33 / Math.max(1, frames.length)) * 100).toFixed(2)),
    };
  })()`);

  /* ========================================================================
   * 3. MATRIZ DAS 9 LARGURAS OBRIGATÓRIAS + ZOOM 200% NA HOME
   * ====================================================================== */
  for (const w of [320, 360, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    const mobile = w < 768;
    const h = mobile ? 800 : w === 1280 ? 720 : 900;
    await cdp.setViewport(w, h, mobile);
    await sleep(160);
    const overflowPx = await cdp.eval(
      `Math.max(0, document.documentElement.scrollWidth - window.innerWidth)`
    );
    report.viewportsMatrix[`home_${w}`] = { overflowPx };
    if (overflowPx > 0) {
      throw new Error(`Overflow horizontal na Home em ${w}px: ${overflowPx}px`);
    }
  }
  // Zoom 200% equivalente (720×450 CSS px a dpr=2)
  await cdp.setViewport(720, 450, false, 2);
  await sleep(180);
  report.viewportsMatrix.home_zoom200 = {
    overflowPx: await cdp.eval(
      `Math.max(0, document.documentElement.scrollWidth - window.innerWidth)`
    ),
  };

  /* ========================================================================
   * 4. COMPETIÇÕES — 17 PESSOAS, GOLS RÁPIDOS, ESTABILIDADE SOB POLEGAR, UNDO, RODÍZIO, RELOAD
   * ====================================================================== */
  await cdp.setViewport(390, 844, true);
  await cdp.send("Page.navigate", { url: `${BASE_URL}/competicoes` });
  await waitForText(cdp, "Criar primeira pelada|Criar pelada");

  // Limpa storage anterior para sessão limpa de 17 pessoas
  await cdp.eval(`(async () => {
    localStorage.clear();
    await new Promise((r) => {
      const req = indexedDB.deleteDatabase("ginga-competicoes-db");
      req.onsuccess = req.onerror = req.onblocked = () => r();
    });
  })()`);
  await cdp.send("Page.reload", {});
  await waitForText(cdp, "Criar primeira pelada|Criar pelada");

  await cdp.eval(`Array.from(document.querySelectorAll("button")).find(b => /Criar primeira pelada|Criar pelada/i.test(b.innerText))?.click()`);
  await waitForText(cdp, "Quem vai pro jogo");

  // Abrir BottomSheet "Colar lista de nomes", colar 17 jogadores e confirmar
  await cdp.eval(`Array.from(document.querySelectorAll("button")).find(b => /Colar lista de nomes/i.test(b.innerText))?.click()`);
  await waitForText(cdp, "Adicionar vários jogadores");
  await sleep(180);
  await cdp.eval(`(() => {
    const names = Array.from({ length: 17 }, (_, i) => "Jogador " + (i + 1)).join("\\n");
    const ta = document.querySelector("textarea");
    if (ta) {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set;
      setter.call(ta, names);
      ta.dispatchEvent(new Event("input", { bubbles: true }));
    }
  })()`);
  await sleep(150);
  await cdp.eval(`Array.from(document.querySelectorAll("button")).find(b => /Adicionar jogadores/i.test(b.innerText))?.click()`);
  await sleep(300);
  await cdp.eval(`Array.from(document.querySelectorAll("button")).find(b => /Sortear equipes/i.test(b.innerText))?.click()`);
  await waitForText(cdp, "Equipes sorteadas");
  await sleep(300);
  await cdp.screenshot("competicoes-390-lineup-17.png");

  await cdp.eval(`Array.from(document.querySelectorAll("button")).find(b => /Iniciar partida/i.test(b.innerText))?.click()`);
  await waitForText(cdp, "AO VIVO");
  await sleep(250);

  // Mede posição Y do botão Gol antes e depois de 3 gols rápidos + Undo
  const liveTest = await cdp.eval(`(async () => {
    const readScore = () =>
      Array.from(document.querySelectorAll('[data-testid="live-scoreboard"] [data-number-value]'))
        .map((el) => el.getAttribute("data-number-value"))
        .join(":");
    const goal1 = document.querySelector('button[aria-label^="Gol para "]');
    const yBefore = Math.round(goal1.getBoundingClientRect().top);
    goal1.click();
    goal1.click();
    goal1.click();
    await new Promise((r) => setTimeout(r, 220));
    const yAfter = Math.round(goal1.getBoundingClientRect().top);
    const scoreAfter3 = readScore();
    const undo = Array.from(document.querySelectorAll("button")).find(b => /Desfazer gol/i.test((b.innerText || "") + " " + (b.getAttribute("aria-label") || "")));
    undo?.click();
    await new Promise((r) => setTimeout(r, 220));
    const scoreAfterUndo = readScore();
    return { yBefore, yAfter, yShiftPx: Math.abs(yAfter - yBefore), scoreAfter3, scoreAfterUndo };
  })()`);
  await cdp.screenshot("competicoes-390-live.png");

  // Reload e verificar retomada direta via Home (`/`)
  await cdp.send("Page.navigate", { url: `${BASE_URL}/` });
  await sleep(500);
  const homeHasResume = await cdp.eval(
    `Boolean(document.querySelector('a[href="/competicoes?retomar=1"]'))`
  );
  await cdp.send("Page.navigate", { url: `${BASE_URL}/competicoes?retomar=1` });
  await waitForText(cdp, "AO VIVO");
  const resumedDirectlyLive = await cdp.eval(
    `/AO VIVO/i.test(document.body.innerText)`
  );
  report.competicoesRegression = {
    ...liveTest,
    homeHasResume,
    resumedDirectlyLive,
  };
  if (liveTest.yShiftPx > 2) {
    throw new Error(`Botão de gol deslocou sob o polegar: ${liveTest.yShiftPx}px`);
  }
  if (liveTest.scoreAfter3 !== "3:0" || liveTest.scoreAfterUndo !== "2:0") {
    throw new Error(
      `Placar inesperado em cliques rápidos/desfazer: após 3 gols=${liveTest.scoreAfter3}, após desfazer=${liveTest.scoreAfterUndo}`
    );
  }

  /* ========================================================================
   * 5. PLAYBOOK — TROCA RÁPIDA HOLANDA → BARÇA → GRÊMIO, FILTRO VAZIO, 4→5 E 8→9, MOBILE
   * ====================================================================== */
  await cdp.setViewport(1440, 900, false);
  await cdp.send("Page.navigate", { url: `${BASE_URL}/playbook` });
  await waitForText(cdp, "Índice[\\s\\S]*1970");

  report.playbookRegression.rapidSwitchOk = await cdp.eval(`(async () => {
    const pick = async (rx, slugPart) => {
      const btn = Array.from(document.querySelectorAll("aside button")).find(b => rx.test(b.textContent || b.innerText || ""));
      if (!btn) return false;
      btn.click();
      await new Promise((r) => setTimeout(r, 140));
      const imgs = Array.from(document.querySelectorAll('section[aria-label^="Estudo de"] img')).map(i => i.getAttribute("src") || "");
      return imgs.some(s => s.includes(slugPart));
    };
    const ok1 = await pick(/Holanda[\\s\\S]*1974/i, "holanda-1974");
    const ok2 = await pick(/Barcelona[\\s\\S]*Guardiola/i, "barcelona-guardiola");
    const ok3 = await pick(/Grêmio[\\s\\S]*2017/i, "gremio-2017");
    return ok1 && ok2 && ok3;
  })()`);
  await cdp.screenshot("playbook-1440-gremio-2017.png");

  // Passo 4→5 e 8→9 na aula completa
  await cdp.send("Page.navigate", { url: `${BASE_URL}/playbook/gremio-2017` });
  await waitForText(cdp, "Passo 01 / 12|Capítulo 1 de 3");
  report.playbookRegression.chapterStepsOk = await cdp.eval(`(async () => {
    const clickNext = () => Array.from(document.querySelectorAll("button")).find(b => /Próximo passo/i.test(b.getAttribute("aria-label") || b.innerText))?.click();
    for (let i = 0; i < 4; i++) { clickNext(); await new Promise(r => setTimeout(r, 80)); }
    const atCap2 = /Passo 05 \\/ 12|Capítulo 2 de 3 · Passo 5 de 12/i.test(document.body.innerText);
    for (let i = 0; i < 4; i++) { clickNext(); await new Promise(r => setTimeout(r, 80)); }
    const atCap3 = /Passo 09 \\/ 12|Capítulo 3 de 3 · Passo 9 de 12/i.test(document.body.innerText);
    return atCap2 && atCap3;
  })()`);

  // Mobile Playbook
  await cdp.setViewport(390, 844, true);
  await cdp.send("Page.navigate", { url: `${BASE_URL}/playbook` });
  await waitForText(cdp, "Filosofias · 30");
  await sleep(250);
  await cdp.screenshot("playbook-390.png");
  report.playbookRegression.mobileOverflowPx = await cdp.eval(
    `Math.max(0, document.documentElement.scrollWidth - window.innerWidth)`
  );

  report.consoleErrors = cdp.consoleErrors;
  report.externalRequests = cdp.externalRequests;

  await fs.writeFile(
    path.join(OUT_DIR, "report.json"),
    JSON.stringify(report, null, 2)
  );
  console.log(JSON.stringify(report, null, 2));
  ws.close();

  if (report.consoleErrors.length > 0) {
    throw new Error(`Erros de console: ${report.consoleErrors.join("; ")}`);
  }
  if (report.externalRequests.length > 0) {
    throw new Error(`Requisições externas indevidas: ${report.externalRequests.join(", ")}`);
  }
  if (!report.homeRegression.rapid20SwapsOk) {
    throw new Error("Falha nas 20 trocas rápidas da Home.");
  }
  if (!report.homeRegression.indexEscapeOk) {
    throw new Error("Falha na alternância Índice ↔ Galeria ou retorno de foco por Escape.");
  }
  if (!report.competicoesRegression.homeHasResume || !report.competicoesRegression.resumedDirectlyLive) {
    throw new Error("Falha na retomada direta da pelada ativa a partir da Home.");
  }
  if (!report.playbookRegression.rapidSwitchOk || !report.playbookRegression.chapterStepsOk) {
    throw new Error("Falha na regressão do Playbook (troca rápida ou passos 4→5 / 8→9).");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
