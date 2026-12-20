/**
 * Verificação E2E real do visualizador tático 3D usando Chrome + CDP (Node.js 26 nativo).
 * Mede FPS WebGL real, erro de sincronização vídeo<->3D (ms), ausência de erros de console
 * e captura screenshots em estado válido (clip01) e após corte de câmera (clip03).
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const CDP_HTTP = 'http://127.0.0.1:9222';
const VIEWER_URL = process.env.VIEWER_URL || 'http://127.0.0.1:4173';
const OUT_DIR = process.env.OUT_DIR || path.resolve('../../data/outputs/viewer_verify');

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function getWsUrl() {
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(`${CDP_HTTP}/json`);
      const targets = await res.json();
      const page = targets.find((t) => t.type === 'page');
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {
      // aguardando Chrome iniciar
    }
    await sleep(300);
  }
  throw new Error('Não foi possível conectar ao Chrome DevTools Protocol em :9222');
}

class CDPClient {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.consoleErrors = [];
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        this.consoleErrors.push(msg.params.exceptionDetails?.text || 'Uncaught exception');
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        const txt = (msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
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
    const r = await this.send('Runtime.evaluate', {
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
    ws.addEventListener('open', res, { once: true });
    ws.addEventListener('error', rej, { once: true });
  });

  const cdp = new CDPClient(ws);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });

  await cdp.send('Page.navigate', { url: VIEWER_URL });
  await sleep(3000);

  // Avançar para o frame 60 (meio-campo com 15 jogadores e trajetórias) e medir telemetria
  await cdp.eval(`(() => {
    const slider = document.querySelector('input[type="range"]');
    if (slider) {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(slider, '60');
      slider.dispatchEvent(new Event('input', { bubbles: true }));
      slider.dispatchEvent(new Event('change', { bubbles: true }));
    }
  })()`);
  await sleep(1200);

  // Iniciar reprodução sincronizada e coletar amostras de FPS e erro de sincronização por 3 segundos
  await cdp.eval(`(() => {
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes('Reproduzir'));
    if (btn) btn.click();
  })()`);

  const fpsSamples = [];
  const syncSamples = [];
  for (let i = 0; i < 6; i++) {
    await sleep(500);
    const hud = await cdp.eval(`(() => {
      const pills = Array.from(document.querySelectorAll('.hud-pill')).map(el => el.textContent || '');
      const vid = document.querySelector('video');
      return {
        pills,
        videoCurrentTime: vid ? vid.currentTime : null,
        videoPaused: vid ? vid.paused : null,
        videoReadyState: vid ? vid.readyState : null,
      };
    })()`);
    for (const p of hud.pills || []) {
      const mFps = p.match(/FPS 3D:\s*(\d+)/);
      if (mFps) fpsSamples.push(Number(mFps[1]));
      const mSync = p.match(/SYNC Δ:\s*([\d.]+)\s*ms/);
      if (mSync) syncSamples.push(Number(mSync[1]));
    }
  }

  // Pausar em um frame da grande área (f=240) e capturar screenshot do Clipe 01
  await cdp.eval(`(() => {
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes('Pausar'));
    if (btn) btn.click();
    const slider = document.querySelector('input[type="range"]');
    if (slider) {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(slider, '240');
      slider.dispatchEvent(new Event('input', { bubbles: true }));
      slider.dispatchEvent(new Event('change', { bubbles: true }));
    }
  })()`);
  await sleep(1000);

  const shot1 = await cdp.send('Page.captureScreenshot', { format: 'png' });
  await fs.writeFile(path.join(OUT_DIR, 'viewer_clip01_f240.png'), Buffer.from(shot1.data, 'base64'));

  // Alternar para Clipe 03 (com corte real) e pular para frame 340 (pós-corte) para verificar banner UNAVAILABLE
  await cdp.eval(`(() => {
    const sel = document.querySelector('select');
    if (sel) {
      sel.value = 'clip03_with_cut';
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
  })()`);
  await sleep(1500);
  await cdp.eval(`(() => {
    const slider = document.querySelector('input[type="range"]');
    if (slider) {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(slider, '340');
      slider.dispatchEvent(new Event('input', { bubbles: true }));
      slider.dispatchEvent(new Event('change', { bubbles: true }));
    }
  })()`);
  await sleep(1000);

  const cutBanner = await cdp.eval(`document.querySelector('.status-banner')?.textContent || null`);
  const shot2 = await cdp.send('Page.captureScreenshot', { format: 'png' });
  await fs.writeFile(path.join(OUT_DIR, 'viewer_clip03_cut_f340.png'), Buffer.from(shot2.data, 'base64'));

  const avgFps = fpsSamples.length ? fpsSamples.reduce((a, b) => a + b, 0) / fpsSamples.length : 0;
  const maxSyncMs = syncSamples.length ? Math.max(...syncSamples) : 0;
  const meanSyncMs = syncSamples.length ? syncSamples.reduce((a, b) => a + b, 0) / syncSamples.length : 0;

  const summary = {
    url: VIEWER_URL,
    fps_samples: fpsSamples,
    fps_mean: Math.round(avgFps * 10) / 10,
    fps_max: fpsSamples.length ? Math.max(...fpsSamples) : 0,
    sync_error_ms_samples: syncSamples,
    sync_error_ms_mean: Math.round(meanSyncMs * 10) / 10,
    sync_error_ms_max: Math.round(maxSyncMs * 10) / 10,
    clip03_post_cut_banner: cutBanner,
    console_errors: cdp.consoleErrors,
    screenshots: [
      path.join(OUT_DIR, 'viewer_clip01_f240.png'),
      path.join(OUT_DIR, 'viewer_clip03_cut_f340.png'),
    ],
  };

  await fs.writeFile(path.join(OUT_DIR, 'viewer_metrics.json'), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary, null, 2));
  ws.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
