/**
 * Fase 7.1. Use Node 22+ com o GINGA iniciado localmente.
 * BASE_URL=http://localhost:3000 node apps/web/scripts/verify_phase71.mjs
 * Abre Chrome em perfil temporário exclusivo, sem acessar dados do perfil pessoal.
 */
import { spawn } from "node:child_process";
import { access, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";

const base = new URL(process.env.BASE_URL || "http://localhost:3000");
assert(["127.0.0.1", "localhost", "[::1]"].includes(base.hostname), "Use o servidor local");
assert((await fetch(base, { redirect: "manual" })).ok, "Inicie o GINGA antes da inspeção");
const chrome = process.env.CHROME_PATH || (process.platform === "darwin"
  ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : "/usr/bin/chromium");
await access(chrome);
const output = join(process.cwd(), "data/outputs/phase71", Date.now().toString());
await mkdir(output, { recursive: true });
const profile = await mkdtemp(join(tmpdir(), "ginga-qa-"));
const browser = spawn(chrome, [
  "--headless=new", "--remote-debugging-pipe", "--no-first-run", "--no-default-browser-check",
  "--user-data-dir=" + profile, "about:blank",
], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });

let serial = 0, buffer = "";
const pending = new Map();
const errors = [];
const rows = [];
const reader = browser.stdio[4];
reader.setEncoding("utf8");
reader.on("data", (part) => {
  buffer += part;
  let end;
  while ((end = buffer.indexOf("\0")) >= 0) {
    const msg = JSON.parse(buffer.slice(0, end));
    buffer = buffer.slice(end + 1);
    if (msg.method === "Runtime.exceptionThrown") {
      errors.push(msg.params.exceptionDetails.exception?.description || "Erro de execução");
    }
    pending.get(msg.id)?.(msg);
  }
});
function call(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const id = ++serial;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error("Tempo esgotado em " + method));
    }, 30000);
    pending.set(id, ({ result, error }) => {
      clearTimeout(timer);
      pending.delete(id);
      if (error) reject(new Error(error.message));
      else resolve(result);
    });
    browser.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + "\0");
  });
}

try {
  const { targetId } = await call("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await call("Target.attachToTarget", { targetId, flatten: true });
  const send = (method, params) => call(method, params, sessionId);
  await send("Page.enable");
  await send("Runtime.enable");
  async function evaluate(expression) {
    const reply = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (reply.exceptionDetails) throw new Error(reply.exceptionDetails.exception?.description || expression);
    return reply.result.value;
  }
  async function until(expression) {
    for (let i = 0; i < 150; i++) {
      if (await evaluate(`Boolean(${expression})`)) return;
      await wait(100);
    }
    throw new Error("Tela incompleta. Verifique " + expression);
  }
  const toggle = 'document.querySelector(".ginga-theme")';
  const routes = [
    ["/", ".cover-nav"], ["/competicoes", ".ginga-pelada"],
    ["/vision", ".ginga-studio"], ["/playbook", ".ginga-lesson-title"],
  ];
  const canvas = { light: "rgb(244, 241, 232)", dark: "rgb(16, 17, 15)" };
  let dark = false;
  for (const [width, height] of [[1440, 900], [390, 844], [320, 568]]) {
    await send("Emulation.setDeviceMetricsOverride", {
      width, height, mobile: width < 768, deviceScaleFactor: 1,
    });
    for (const [route, selector] of routes) {
      await send("Page.navigate", { url: new URL(route, base).href });
      await until(`location.pathname === "${route}" && document.readyState === "complete" && document.querySelector("${selector}") && ${toggle}`);
      await evaluate("document.fonts.ready.then(() => true)");
      await wait(1000);
      for (let pass = 0; pass < 2; pass++) {
        if (pass) {
          await evaluate(toggle + ".click()");
          dark = !dark;
          await until(`${toggle}.getAttribute("aria-checked") === "${dark}"`);
          await wait(400);
        }
        const theme = dark ? "dark" : "light";
        const state = await evaluate(`(() => {
          const button = ${toggle};
          const box = button.getBoundingClientRect();
          const nav = Array.from(document.querySelectorAll(".cover-nav-link, .cover-brand-link, .cover-view-toggle, .ginga-theme")).map(el => el.getBoundingClientRect());
          const collision = nav.some((a,i) => nav.slice(i+1).some(b =>
            Math.min(a.right,b.right) - Math.max(a.left,b.left) > 1 &&
            Math.min(a.bottom,b.bottom) - Math.max(a.top,b.top) > 1));
          return {
            selected: button.getAttribute("aria-checked"),
            bg: getComputedStyle(document.body).backgroundColor,
            widthDelta: document.documentElement.scrollWidth - innerWidth,
            reachable: document.elementFromPoint(box.x + box.width/2,box.y + box.height/2)?.closest(".ginga-theme") === button,
            collision, title: document.querySelector("h1")?.textContent,
          };
        })()`);
        const file = (route.slice(1) || "inicio") + "-" + width + "-" + theme + ".png";
        const { data } = await send("Page.captureScreenshot", { format: "png" });
        await writeFile(join(output, file), Buffer.from(data, "base64"));
        rows.push({ file, ...state });
        if (state.bg !== canvas[theme] || state.selected !== String(dark) ||
            state.widthDelta > 1 || !state.reachable || state.collision) errors.push(file);
      }
    }
  }
  await send("Page.navigate", { url: new URL("/competicoes", base).href });
  await until('document.querySelector(".ginga-format [role=radio]")');
  await wait(750);
  await evaluate('document.querySelector(".ginga-format [role=radio]").click()');
  await until('document.querySelector(".ginga-format [role=radio]").getAttribute("aria-checked") === "true"');
  await evaluate('document.querySelector(".ginga-pelada-copy > button").click()');
  await until('document.body.textContent.includes("Formato 5+1 exige")');
  assert.equal(rows.length, 24);
  assert.deepEqual(errors, []);
} finally {
  await writeFile(join(output, "resultado.json"), JSON.stringify({ rows, errors }, null, 2));
  console.log("Capturas e resultados em", output);
  if (browser.exitCode === null && browser.signalCode === null) {
    const closed = once(browser, "close");
    browser.kill("SIGTERM");
    await closed;
  }
  await rm(profile, { recursive: true, force: true, maxRetries: 3 });
}
