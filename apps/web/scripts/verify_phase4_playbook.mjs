/**
 * Verificação visual e funcional real da Fase 4 (GINGA Playbook) em Chrome CDP
 * sobre build de produção (next start) nas larguras 390, 768 e 1440 px.
 */
import fs from "node:fs/promises";
import path from "node:path";

const CDP_HTTP = "http://127.0.0.1:9226";
const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3001";
const OUT_DIR = path.resolve(
  import.meta.dirname,
  "../../../data/outputs/phase4_verify"
);

const REF_SLUGS = ["barcelona-guardiola", "milan-sacchi", "corinthians-2015"];
const WIDTHS = [
  { width: 390, height: 844, mobile: true },
  { width: 768, height: 1024, mobile: false },
  { width: 1440, height: 900, mobile: false },
];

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
  throw new Error("Não foi possível conectar ao Chrome CDP em :9226");
}

class CDP {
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
        this.consoleErrors.push(
          (msg.params.args || []).map((a) => a.value ?? a.description ?? "").join(" ")
        );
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

  async shot(filename) {
    const res = await this.send("Page.captureScreenshot", { format: "png" });
    await fs.writeFile(
      path.join(OUT_DIR, filename),
      Buffer.from(res.data, "base64")
    );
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

  const cdp = new CDP(ws);
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");

  const invalidSlugStatus = (await fetch(`${BASE_URL}/playbook/slug-inexistente`)).status;

  // 1. Catálogo /playbook em 1440px e 390px
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 900,
    deviceScaleFactor: 2,
    mobile: false,
  });
  await cdp.send("Page.navigate", { url: `${BASE_URL}/playbook` });
  await sleep(1400);
  await cdp.shot("playbook_catalog_1440.png");
  const catalogCountOk = await cdp.eval(`/30 aulas encontradas/i.test(document.body.innerText)`);

  // 2. Auditar as 3 cenas de referência em 390, 768 e 1440 px
  const checks = [];
  for (const slug of REF_SLUGS) {
    await cdp.send("Page.navigate", { url: `${BASE_URL}/playbook/${slug}` });
    await sleep(1200);

    // Avançar para Etapa 3 (para ver a jogada em ação no campo no screenshot!)
    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.trim() === 'Etapa 3');
      if (btn) btn.click();
    })()`);
    await sleep(300);

    for (const vp of WIDTHS) {
      await cdp.send("Emulation.setDeviceMetricsOverride", {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: 2,
        mobile: vp.mobile,
      });
      await sleep(250);
      const overflowPx = await cdp.eval(
        `Math.max(0, document.documentElement.scrollWidth - window.innerWidth)`
      );
      const hasBoard = await cdp.eval(
        `Boolean(document.querySelector('svg[data-playbook-board="2d"]'))`
      );
      checks.push({ slug, width: vp.width, overflowPx, hasBoard });

      if (vp.width === 1440) {
        await cdp.shot(`lesson_${slug}_1440.png`);
      }
      if (slug === "barcelona-guardiola" && vp.width === 390) {
        await cdp.shot(`lesson_${slug}_390.png`);
      }
      if (slug === "milan-sacchi" && vp.width === 768) {
        await cdp.shot(`lesson_${slug}_768.png`);
      }
    }
  }

  // 3. Testar emulação de prefers-reduced-motion e teclado em corinthians-2015
  await cdp.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  await sleep(350);
  const reducedMotionDetected = await cdp.eval(
    `/movimento reduzido/i.test(document.body.innerText) && /próximo estado/i.test(document.body.innerText)`
  );
  // Testar foco via teclado no range da linha do tempo
  const keyboardScrubOk = await cdp.eval(`(() => {
    const slider = document.querySelector('input[type="range"]');
    if (!slider) return false;
    slider.focus();
    return document.activeElement === slider;
  })()`);

  const report = {
    invalidSlugStatus,
    catalogCountOk: Boolean(catalogCountOk),
    maxOverflowPx: Math.max(...checks.map((c) => c.overflowPx)),
    allBoardsRendered: checks.every((c) => c.hasBoard),
    reducedMotionDetected: Boolean(reducedMotionDetected),
    keyboardScrubOk: Boolean(keyboardScrubOk),
    checks,
    consoleErrors: cdp.consoleErrors,
  };
  await fs.writeFile(
    path.join(OUT_DIR, "phase4_visual_audit.json"),
    JSON.stringify(report, null, 2)
  );
  console.log(JSON.stringify(report, null, 2));
  ws.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
