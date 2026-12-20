/**
 * Auditoria E2E visual, responsiva e de navegação da Fase 2 do GINGA
 * sobre build de produção (next start) usando Chrome DevTools Protocol.
 */
import fs from "node:fs/promises";
import path from "node:path";

const CDP_HTTP = "http://127.0.0.1:9224";
const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3001";
const OUT_DIR =
  process.env.OUT_DIR ||
  path.resolve(import.meta.dirname, "../../../data/outputs/phase2_verify");

const VIEWPORTS = [
  { width: 320, height: 568, mobile: true },
  { width: 360, height: 800, mobile: true },
  { width: 390, height: 844, mobile: true },
  { width: 430, height: 932, mobile: true },
  { width: 768, height: 1024, mobile: false },
  { width: 1024, height: 768, mobile: false },
  { width: 1280, height: 800, mobile: false },
  { width: 1440, height: 900, mobile: false },
  { width: 1920, height: 1080, mobile: false },
];

const ROUTES = ["/", "/competicoes", "/vision", "/playbook"];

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
  throw new Error("Não foi possível conectar ao Chrome CDP em :9224");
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

  const routeResults = {};

  for (const route of ROUTES) {
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 900,
      deviceScaleFactor: 2,
      mobile: false,
    });
    await cdp.send("Page.navigate", { url: `${BASE_URL}${route}` });
    await sleep(1600);

    const vpChecks = [];
    for (const vp of VIEWPORTS) {
      await cdp.send("Emulation.setDeviceMetricsOverride", {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: vp.width === 1440 || vp.width === 390 || vp.width === 768 ? 2 : 1,
        mobile: vp.mobile,
      });
      await sleep(220);

      const m = await cdp.eval(`(() => {
        const overflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
        const activeNav = Array.from(document.querySelectorAll('a[aria-current="page"]')).map(a => a.getAttribute('href'));
        const h1 = document.querySelector('h1');
        const h1Font = h1 ? getComputedStyle(h1).fontFamily : null;
        return {
          title: document.title,
          innerWidth: window.innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          overflowPx,
          activeNav,
          h1Font,
        };
      })()`);
      vpChecks.push({ targetWidth: vp.width, targetHeight: vp.height, ...m });

      if (route === "/" && vp.width === 1440) {
        await cdp.shot("home_desktop_1440.png");
        await cdp.eval("window.scrollTo(0, 760)");
        await sleep(450);
        await cdp.shot("home_desktop_1440_pillars.png");
        await cdp.eval("window.scrollTo(0, 0)");
      }
      if (route === "/" && vp.width === 768) {
        await cdp.shot("home_tablet_768.png");
      }
      if (route === "/" && vp.width === 390) {
        await cdp.shot("home_mobile_390.png");
      }
      if (route === "/competicoes" && vp.width === 390) {
        await cdp.shot("competicoes_mobile_390.png");
      }
      if (route === "/competicoes" && vp.width === 1440) {
        await cdp.shot("competicoes_desktop_1440.png");
      }
      if (route === "/vision" && vp.width === 1440) {
        await cdp.shot("vision_desktop_1440.png");
      }
      if (route === "/playbook" && vp.width === 1440) {
        await cdp.shot("playbook_desktop_1440.png");
      }
    }
    routeResults[route] = {
      maxOverflowPx: Math.max(...vpChecks.map((x) => x.overflowPx)),
      checks: vpChecks,
    };
  }

  // Testar página 404 com identidade GINGA
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 900,
    deviceScaleFactor: 2,
    mobile: false,
  });
  await cdp.send("Page.navigate", { url: `${BASE_URL}/rota-inexistente` });
  await sleep(1000);
  await cdp.shot("not_found_desktop_1440.png");

  // Checar HTTP 404 real em /dev/design-system e /rota-inexistente
  const devLabStatus = (await fetch(`${BASE_URL}/dev/design-system`)).status;
  const notFoundStatus = (await fetch(`${BASE_URL}/rota-inexistente`)).status;

  const summary = {
    baseUrl: BASE_URL,
    devLabStatus,
    notFoundStatus,
    maxOverflowGlobalPx: Math.max(
      ...Object.values(routeResults).map((r) => r.maxOverflowPx)
    ),
    routesSummary: Object.fromEntries(
      Object.entries(routeResults).map(([r, v]) => [
        r,
        {
          title: v.checks[0]?.title,
          maxOverflowPx: v.maxOverflowPx,
          activeNavDesktop: v.checks.find((c) => c.targetWidth === 1440)?.activeNav,
          h1Font: v.checks[0]?.h1Font,
        },
      ])
    ),
    consoleErrors: cdp.consoleErrors,
  };

  await fs.writeFile(
    path.join(OUT_DIR, "phase2_visual_audit.json"),
    JSON.stringify({ summary, routeResults }, null, 2)
  );
  console.log(JSON.stringify(summary, null, 2));
  ws.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
