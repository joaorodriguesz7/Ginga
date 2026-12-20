/**
 * Verificação visual e funcional real da Fase 4.1 (GINGA Playbook Histórico) em Chrome CDP
 * sobre build de produção (`next start`) nas larguras 390, 768 e 1440 px.
 */
import fs from "node:fs/promises";
import path from "node:path";

const CDP_HTTP = "http://127.0.0.1:9226";
const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3001";
const OUT_DIR = path.resolve(
  import.meta.dirname,
  "../../../data/outputs/phase4_1_verify"
);

const REF_SLUGS = ["holanda-1974", "gremio-2017", "barcelona-guardiola"];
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
          (msg.params.args || [])
            .map((a) => a.value ?? a.description ?? "")
            .join(" ")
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

  const invalidSlugStatus = (
    await fetch(`${BASE_URL}/playbook/slug-inexistente`)
  ).status;

  // 1. Catálogo /playbook em 1440×900 (navegação direta com ?modelo=holanda-1974)
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 900,
    deviceScaleFactor: 2,
    mobile: false,
  });
  await cdp.send("Page.navigate", {
    url: `${BASE_URL}/playbook?modelo=holanda-1974`,
  });
  await sleep(1400);
  await cdp.shot("catalog_holanda_1440x900.png");

  const catalogChecks1440 = await cdp.eval(`(() => {
    const board = document.querySelector('svg[data-playbook-board="2d"]');
    const playBtn = Array.from(document.querySelectorAll('button')).find(
      (b) => /^Reproduzir$/i.test(b.textContent?.trim() || '')
    );
    const boardRect = board?.getBoundingClientRect();
    const playRect = playBtn?.getBoundingClientRect();
    const h1Text = document.querySelector('h1')?.textContent?.trim() || '';
    const overflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
    return {
      selectedHeading: h1Text,
      boardTop: boardRect ? Math.round(boardRect.top) : -1,
      boardBottom: boardRect ? Math.round(boardRect.bottom) : -1,
      playBottom: playRect ? Math.round(playRect.bottom) : -1,
      aboveFoldOk: Boolean(boardRect && playRect && boardRect.top >= 0 && playRect.bottom <= 900),
      overflowPx,
    };
  })()`);

  // Alternância de camadas (Linhas / Zonas)
  const layerToggleOk = await cdp.eval(`(async () => {
    const board = document.querySelector('svg[data-playbook-board="2d"]');
    const btnLines = Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Linhas');
    const btnZones = Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Zonas');
    if (!board || !btnLines || !btnZones) return false;
    btnLines.click();
    btnZones.click();
    await new Promise((r) => setTimeout(r, 80));
    const offOk = board.getAttribute('data-lines-visible') === 'false' && board.getAttribute('data-zones-visible') === 'false';
    btnLines.click();
    btnZones.click();
    await new Promise((r) => setTimeout(r, 80));
    const onOk = board.getAttribute('data-lines-visible') === 'true' && board.getAttribute('data-zones-visible') === 'true';
    return offOk && onOk;
  })()`);

  // Simular falha de foto em holanda-1974 e verificar fallback tipográfico limpo
  const photoFallbackOk = await cdp.eval(`(() => {
    const img = document.querySelector('figure img');
    if (!img) return false;
    img.dispatchEvent(new Event('error'));
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve(Boolean(document.querySelector('[data-photo-fallback="typographic"]')));
      }, 120);
    });
  })()`);

  // 2. Testar /playbook em 768×1024 (tablet) e 390×844 (mobile: Filosofias · 30 + foco + Escape + retorno de foco)
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 768,
    height: 1024,
    deviceScaleFactor: 2,
    mobile: false,
  });
  await cdp.send("Page.navigate", {
    url: `${BASE_URL}/playbook?modelo=gremio-2017`,
  });
  await sleep(1100);
  await cdp.shot("catalog_gremio_768.png");
  const catalogOverflow768 = await cdp.eval(
    `Math.max(0, document.documentElement.scrollWidth - window.innerWidth)`
  );

  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true,
  });
  await sleep(300);
  await cdp.shot("catalog_gremio_390.png");
  const catalogOverflow390 = await cdp.eval(
    `Math.max(0, document.documentElement.scrollWidth - window.innerWidth)`
  );

  // Abrir seletor mobile "Filosofias · 30", checar foco no input, pressionar Escape e checar retorno de foco
  const mobileDrawerFocusOk = await cdp.eval(`(async () => {
    const trigger = Array.from(document.querySelectorAll('button')).find((b) =>
      /Filosofias · 30/i.test(b.textContent || '')
    );
    if (!trigger) return false;
    trigger.click();
    await new Promise((r) => setTimeout(r, 120));
    const searchInput = document.querySelector('[role="dialog"] input[type="search"]');
    const focusedInput = Boolean(searchInput && document.activeElement === searchInput);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await new Promise((r) => setTimeout(r, 120));
    const dialogClosed = !document.querySelector('[role="dialog"]');
    const focusReturned = document.activeElement === trigger;
    return focusedInput && dialogClosed && focusReturned;
  })()`);

  // 3. Auditar as 3 aulas em 12 passos (holanda-1974, gremio-2017, barcelona-guardiola) em 390, 768 e 1440 px
  const lessonChecks = [];
  for (const slug of REF_SLUGS) {
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 900,
      deviceScaleFactor: 2,
      mobile: false,
    });
    await cdp.send("Page.navigate", { url: `${BASE_URL}/playbook/${slug}` });
    await sleep(1200);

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
      lessonChecks.push({ slug, width: vp.width, overflowPx, hasBoard });

      if (vp.width === 1440 && slug === "barcelona-guardiola") {
        await cdp.shot("lesson_barcelona_12steps_1440.png");
      }
      if (vp.width === 390 && slug === "gremio-2017") {
        await cdp.shot("lesson_gremio_12steps_390.png");
      }
    }
  }

  // Testar voltar ao índice a partir da aula (barcelona-guardiola)
  const backLinkOk = await cdp.eval(`(() => {
    const link = Array.from(document.querySelectorAll('a')).find((a) =>
      /Voltar ao índice/i.test(a.textContent || '')
    );
    return Boolean(link && link.getAttribute('href')?.includes('/playbook?'));
  })()`);

  // Testar movimento reduzido
  await cdp.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  await sleep(300);
  const reducedMotionDetected = await cdp.eval(
    `/movimento reduzido/i.test(document.body.innerText) && /próximo estado/i.test(document.body.innerText)`
  );

  const report = {
    invalidSlugStatus,
    catalogChecks1440,
    catalogOverflow768,
    catalogOverflow390,
    layerToggleOk: Boolean(layerToggleOk),
    photoFallbackOk: Boolean(photoFallbackOk),
    mobileDrawerFocusOk: Boolean(mobileDrawerFocusOk),
    backLinkOk: Boolean(backLinkOk),
    reducedMotionDetected: Boolean(reducedMotionDetected),
    maxOverflowPx: Math.max(
      catalogChecks1440.overflowPx,
      catalogOverflow768,
      catalogOverflow390,
      ...lessonChecks.map((c) => c.overflowPx)
    ),
    allBoardsRendered: lessonChecks.every((c) => c.hasBoard),
    lessonChecks,
    consoleErrors: cdp.consoleErrors,
  };

  await fs.writeFile(
    path.join(OUT_DIR, "phase4_1_visual_audit.json"),
    JSON.stringify(report, null, 2)
  );
  console.log(JSON.stringify(report, null, 2));
  ws.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
