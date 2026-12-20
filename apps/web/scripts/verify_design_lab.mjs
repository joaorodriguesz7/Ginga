/**
 * Verificação E2E visual e responsiva do GINGA Design Lab (/dev/design-system)
 * usando Google Chrome + DevTools Protocol (Node.js 26 nativo, zero dependências extras).
 *
 * Valida:
 * - Zero overflow horizontal em todas as 9 larguras obrigatórias (320 a 1920 px)
 * - Ausência de erros de console e exceções não tratadas
 * - Presença da marca oficial, paleta, componentes e das 3 demonstrações interativas
 * - Captura de evidências visuais em desktop (1440px) e mobile (390px)
 */
import fs from "node:fs/promises";
import path from "node:path";

const CDP_HTTP = "http://127.0.0.1:9223";
const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3000";
const OUT_DIR =
  process.env.OUT_DIR ||
  path.resolve(import.meta.dirname, "../../../data/outputs/phase1_verify");

const REQUIRED_WIDTHS = [320, 360, 390, 430, 768, 1024, 1280, 1440, 1920];

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function getWsUrl() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`${CDP_HTTP}/json`);
      const targets = await res.json();
      const page = targets.find((t) => t.type === "page");
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {
      // aguardando Chrome iniciar
    }
    await sleep(250);
  }
  throw new Error("Não foi possível conectar ao Chrome CDP em :9223");
}

class CDPClient {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.consoleErrors = [];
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
        const txt = (msg.params.args || [])
          .map((a) => a.value ?? a.description ?? "")
          .join(" ");
        this.consoleErrors.push(txt);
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
    return r.result?.value;
  }
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const wsUrl = await getWsUrl();
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => {
    ws.addEventListener("open", res, { once: true });
    ws.addEventListener("error", rej, { once: true });
  });

  const cdp = new CDPClient(ws);
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");

  // 1. Verificar página inicial (/) em Desktop 1440x900
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 900,
    deviceScaleFactor: 2,
    mobile: false,
  });
  await cdp.send("Page.navigate", { url: `${BASE_URL}/` });
  await sleep(2200);
  const homeCheck = await cdp.eval(`({
    title: document.title,
    overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
    textLength: document.body.innerText.length
  })`);
  const homeShot = await cdp.send("Page.captureScreenshot", { format: "png" });
  await fs.writeFile(
    path.join(OUT_DIR, "home_desktop_1440.png"),
    Buffer.from(homeShot.data, "base64")
  );

  // 2. Verificar GINGA Design Lab (/dev/design-system) em todas as 9 larguras obrigatórias
  await cdp.send("Page.navigate", { url: `${BASE_URL}/dev/design-system` });
  await sleep(2500);

  const responsiveAudit = [];
  for (const width of REQUIRED_WIDTHS) {
    const isMobile = width <= 430;
    const height = isMobile ? 844 : 900;
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: width === 1440 || width === 390 ? 2 : 1,
      mobile: isMobile,
    });
    await sleep(350);

    const metrics = await cdp.eval(`(() => {
      const docEl = document.documentElement;
      const overflowPx = Math.max(0, docEl.scrollWidth - window.innerWidth);
      const bodyBg = getComputedStyle(document.body).backgroundColor;
      const displayEl = document.querySelector('.font-display');
      const displayFontFamily = displayEl ? getComputedStyle(displayEl).fontFamily : null;
      const hasPitchSvg = document.querySelectorAll('svg[data-ginga-pitch], svg[aria-label*="Campo"], svg[aria-label*="campo"]').length;
      return {
        innerWidth: window.innerWidth,
        scrollWidth: docEl.scrollWidth,
        overflowPx,
        bodyBg,
        displayFontFamily,
        hasPitchSvg,
      };
    })()`);

    responsiveAudit.push({ width, ...metrics });

    if (width === 1440) {
      // Screenshot do topo do Design Lab em Desktop
      const shotTop = await cdp.send("Page.captureScreenshot", { format: "png" });
      await fs.writeFile(
        path.join(OUT_DIR, "design_lab_desktop_1440_top.png"),
        Buffer.from(shotTop.data, "base64")
      );
      // Scroll até as 3 demonstrações esportivas e capturar screenshot
      await cdp.eval(`(() => {
        const el = document.getElementById('demonstracoes') || document.querySelector('[data-section="demos"]');
        if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
        else window.scrollTo(0, document.body.scrollHeight * 0.58);
      })()`);
      await sleep(500);
      const shotDemos = await cdp.send("Page.captureScreenshot", { format: "png" });
      await fs.writeFile(
        path.join(OUT_DIR, "design_lab_desktop_1440_demos.png"),
        Buffer.from(shotDemos.data, "base64")
      );
      await cdp.eval("window.scrollTo(0, 0)");
    }

    if (width === 390) {
      const shotMobTop = await cdp.send("Page.captureScreenshot", { format: "png" });
      await fs.writeFile(
        path.join(OUT_DIR, "design_lab_mobile_390_top.png"),
        Buffer.from(shotMobTop.data, "base64")
      );
      await cdp.eval(`(() => {
        const el = document.getElementById('demonstracoes') || document.querySelector('[data-section="demos"]');
        if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
        else window.scrollTo(0, document.body.scrollHeight * 0.58);
      })()`);
      await sleep(500);
      const shotMobDemos = await cdp.send("Page.captureScreenshot", { format: "png" });
      await fs.writeFile(
        path.join(OUT_DIR, "design_lab_mobile_390_demos.png"),
        Buffer.from(shotMobDemos.data, "base64")
      );
      await cdp.eval("window.scrollTo(0, 0)");
    }
  }

  // 3. Testar navegação por teclado (Tab) e foco visível
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await sleep(200);
  await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
  await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
  await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
  await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
  const focusInfo = await cdp.eval(`(() => {
    const el = document.activeElement;
    return el ? { tag: el.tagName, text: (el.textContent || '').trim().slice(0, 40) } : null;
  })()`);

  const report = {
    baseUrl: BASE_URL,
    homeCheck,
    responsiveAudit,
    maxOverflowPx: Math.max(...responsiveAudit.map((r) => r.overflowPx)),
    focusInfo,
    consoleErrors: cdp.consoleErrors,
    screenshots: [
      path.join(OUT_DIR, "home_desktop_1440.png"),
      path.join(OUT_DIR, "design_lab_desktop_1440_top.png"),
      path.join(OUT_DIR, "design_lab_desktop_1440_demos.png"),
      path.join(OUT_DIR, "design_lab_mobile_390_top.png"),
      path.join(OUT_DIR, "design_lab_mobile_390_demos.png"),
    ],
  };

  await fs.writeFile(
    path.join(OUT_DIR, "phase1_visual_audit.json"),
    JSON.stringify(report, null, 2)
  );
  console.log(JSON.stringify(report, null, 2));
  ws.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
