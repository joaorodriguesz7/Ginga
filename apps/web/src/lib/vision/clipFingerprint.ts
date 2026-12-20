import type { ClipFingerprint } from "@ginga/contracts";

const SAMPLE_CHUNK_BYTES = 256 * 1024; // 256 KiB início + 256 KiB fim

/**
 * Lê um Blob como ArrayBuffer com fallback via FileReader (para compatibilidade
 * com ambientes sem `Blob.prototype.arrayBuffer`, como navegadores antigos ou jsdom).
 */
export function readBlobAsArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === "function") {
    return blob.arrayBuffer();
  }
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new Error("Falha ao ler bytes do arquivo local."));
      }
    };
    reader.onerror = () =>
      reject(reader.error ?? new Error("Falha ao ler arquivo local."));
    reader.readAsArrayBuffer(blob);
  });
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Fallback determinístico de 128 bits (32 hex) para ambientes sem `crypto.subtle`
 * (ex.: jsdom ou contexto HTTP não-seguro). Em navegadores reais usa SHA-256 nativo.
 */
function fallbackHashHex(data: Uint8Array): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  let h3 = 0x85ebca6b;
  let h4 = 0xc2b2ae35;
  for (let i = 0; i < data.length; i++) {
    const b = data[i]!;
    h1 = Math.imul(h1 ^ b, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (b + i), 0x85ebca6b) >>> 0;
    h3 = Math.imul(h3 ^ (b * 31), 0xc2b2ae35) >>> 0;
    h4 = Math.imul(h4 ^ ((b << 3) ^ i), 0x27d4eb2f) >>> 0;
  }
  return [h1, h2, h3, h4]
    .map((v) => v.toString(16).padStart(8, "0"))
    .join("");
}

/**
 * Calcula impressão digital local leve do conteúdo de um arquivo de vídeo
 * (início + fim + tamanho exato em bytes), sem carregar o arquivo inteiro em RAM
 * nem armazenar caminhos pessoais do sistema.
 */
export async function computeLocalClipFingerprint(params: {
  file: File;
  durationMs: number;
  width: number;
  height: number;
}): Promise<ClipFingerprint> {
  const { file, durationMs, width, height } = params;
  const headSlice = file.slice(0, Math.min(file.size, SAMPLE_CHUNK_BYTES));
  const tailStart = Math.max(0, file.size - SAMPLE_CHUNK_BYTES);
  const tailSlice = file.slice(tailStart, file.size);

  const [headBuf, tailBuf] = await Promise.all([
    readBlobAsArrayBuffer(headSlice),
    readBlobAsArrayBuffer(tailSlice),
  ]);

  const head = new Uint8Array(headBuf);
  const tail = new Uint8Array(tailBuf);
  const sizeBytes = new Uint8Array(8);
  const view = new DataView(sizeBytes.buffer);
  view.setUint32(0, Math.floor(file.size / 0x100000000), false);
  view.setUint32(4, file.size >>> 0, false);

  const combined = new Uint8Array(head.length + tail.length + sizeBytes.length);
  combined.set(head, 0);
  combined.set(tail, head.length);
  combined.set(sizeBytes, head.length + tail.length);

  let hashHex: string;
  if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.subtle) {
    const digest = await globalThis.crypto.subtle.digest("SHA-256", combined);
    hashHex = bytesToHex(new Uint8Array(digest));
  } else {
    hashHex = fallbackHashHex(combined);
  }

  return {
    sha256_prefix_hex: hashHex,
    size_bytes: file.size,
    duration_ms: Math.max(0, Math.round(durationMs)),
    width: Math.max(1, Math.round(width)),
    height: Math.max(1, Math.round(height)),
    mime_type: file.type || "video/mp4",
  };
}
