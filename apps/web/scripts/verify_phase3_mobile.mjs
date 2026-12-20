/**
 * Verificação E2E real do GINGA Competições (Fase 3) em Chrome Mobile (390×844)
 * sobre build de produção: cria pelada 5+1 com 17 jogadores, sorteia, inicia partida,
 * marca gol, testa reload (recuperação IndexedDB + cronômetro), encerra e valida empréstimo.
 */
import fs from "node:fs/promises";
import path from "node:path";

const CDP_HTTP = "http://127.0.0.1:9225";
const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3001";
const OUT_DIR = path.resolve(
  import.meta.dirname,
  "../../../data/outputs/phase3_verify"
);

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
  throw new Error("Não foi possível conectar ao Chrome CDP em :9225");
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

  async clickButtonByText(pattern) {
    const ok = await this.eval(`(() => {
      const re = new RegExp(${JSON.stringify(pattern)}, "i");
      const btn = Array.from(document.querySelectorAll('button')).find(
        b => !b.disabled && (re.test(b.textContent || '') || re.test(b.getAttribute('aria-label') || ''))
      );
      if (!btn) return false;
      btn.click();
      return true;
    })()`);
    if (!ok) throw new Error(`Botão não encontrado: ${pattern}`);
    await sleep(450);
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
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true,
  });

  await cdp.send("Page.navigate", { url: `${BASE_URL}/competicoes` });
  await sleep(1400);
  await cdp.shot("competicoes_hub_mobile_390.png");

  // 1. Criar pelada -> escolher 5+1 -> colar 17 atletas
  await cdp.clickButtonByText("Criar primeira pelada|Criar pelada");
  await cdp.clickButtonByText("5\\+1");
  await cdp.clickButtonByText("Colar lista de nomes");

  await cdp.eval(`(() => {
    const ta = document.querySelector('textarea');
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    const names = Array.from({ length: 17 }, (_, i) => 'Atleta ' + (i + 1)).join('\\n');
    setter.call(ta, names);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await sleep(250);
  await cdp.clickButtonByText("^Adicionar jogadores$");
  await sleep(400);
  await cdp.shot("competicoes_setup_mobile_390.png");

  // 2. Sortear equipes -> capturar tela de equipes
  await cdp.clickButtonByText("Sortear equipes");
  await sleep(450);
  await cdp.shot("competicoes_teams_mobile_390.png");

  // 3. Iniciar partida -> marcar gol -> capturar placar ao vivo
  await cdp.clickButtonByText("Iniciar partida");
  await sleep(600);
  await cdp.clickButtonByText("Gol para Time Azul");
  await sleep(500);
  await cdp.shot("competicoes_live_mobile_390.png");

  // 4. Recarregar página no meio da partida ao vivo e confirmar recuperação do IndexedDB
  await cdp.send("Page.reload");
  await sleep(1400);
  const recoveredLive = await cdp.eval(`document.body.innerText.includes('Retomar pelada')`);
  if (!recoveredLive) throw new Error("Sessão ativa não apareceu para retomar após reload!");
  await cdp.clickButtonByText("Retomar pelada");
  await sleep(500);
  const liveScoreRecovered = await cdp.eval(`document.body.innerText.includes('JOGO #1')`);

  // 5. Encerrar partida -> verificar sugestão de empréstimo para 17/5+1
  await cdp.clickButtonByText("Encerrar partida");
  await cdp.clickButtonByText("Confirmar encerramento");
  await sleep(500);
  await cdp.shot("competicoes_between_mobile_390.png");
  const hasLoan = await cdp.eval(`/empréstimos sugeridos/i.test(document.body.innerText)`);

  const overflowPx = await cdp.eval(
    `Math.max(0, document.documentElement.scrollWidth - window.innerWidth)`
  );

  // Verificar integração com continuidade na Home (/)
  await cdp.send("Page.navigate", { url: `${BASE_URL}/` });
  await sleep(1200);
  const homeHasContinuity = await cdp.eval(
    `/retomar de onde você parou/i.test(document.body.innerText)`
  );

  const report = {
    viewport: "390x844",
    overflowPx,
    recoveredAfterReload: Boolean(recoveredLive && liveScoreRecovered),
    loanSuggestedFor17In5v5: Boolean(hasLoan),
    homeContinuitySynced: Boolean(homeHasContinuity),
    consoleErrors: cdp.consoleErrors,
  };
  await fs.writeFile(
    path.join(OUT_DIR, "phase3_mobile_audit.json"),
    JSON.stringify(report, null, 2)
  );
  console.log(JSON.stringify(report, null, 2));
  ws.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
