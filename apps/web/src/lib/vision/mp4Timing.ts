import type { FrameTimingPrecision } from "@ginga/contracts";
import { readBlobAsArrayBuffer } from "./clipFingerprint";

export interface Mp4TimingProbeResult {
  isConstantFrameRate: boolean;
  confirmedFps: number | null;
  sampleCount: number | null;
  precision: FrameTimingPrecision;
  note: string;
}

const CONTAINER_BOXES = new Set(["moov", "trak", "mdia", "minf", "stbl"]);
const MAX_PROBE_BYTES = 4 * 1024 * 1024; // Lê no máximo 4 MiB de metadados (nunca bufferiza frames!)

function readAscii4(view: DataView, offset: number): string {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3)
  );
}

interface TrackProbe {
  handler: string | null;
  timescale: number | null;
  sttsEntries: Array<{ count: number; delta: number }>;
}

function parseMp4Boxes(
  view: DataView,
  start: number,
  end: number,
  tracks: TrackProbe[],
  currentTrack: TrackProbe | null
): void {
  let offset = start;
  while (offset + 8 <= end) {
    let size = view.getUint32(offset, false);
    const type = readAscii4(view, offset + 4);
    let headerSize = 8;

    if (size === 1) {
      if (offset + 16 > end) break;
      const hi = view.getUint32(offset + 8, false);
      const lo = view.getUint32(offset + 12, false);
      size = hi * 0x100000000 + lo;
      headerSize = 16;
    } else if (size === 0) {
      size = end - offset;
    }

    if (size < headerSize || offset + size > end) {
      break;
    }

    const payloadStart = offset + headerSize;
    const payloadEnd = offset + size;

    if (type === "trak") {
      const nextTrack: TrackProbe = {
        handler: null,
        timescale: null,
        sttsEntries: [],
      };
      tracks.push(nextTrack);
      parseMp4Boxes(view, payloadStart, payloadEnd, tracks, nextTrack);
    } else if (CONTAINER_BOXES.has(type)) {
      parseMp4Boxes(view, payloadStart, payloadEnd, tracks, currentTrack);
    } else if (type === "hdlr" && currentTrack && payloadStart + 12 <= payloadEnd) {
      currentTrack.handler = readAscii4(view, payloadStart + 8);
    } else if (type === "mdhd" && currentTrack && payloadStart + 20 <= payloadEnd) {
      const version = view.getUint8(payloadStart);
      if (version === 0 && payloadStart + 16 <= payloadEnd) {
        currentTrack.timescale = view.getUint32(payloadStart + 12, false);
      } else if (version === 1 && payloadStart + 24 <= payloadEnd) {
        currentTrack.timescale = view.getUint32(payloadStart + 20, false);
      }
    } else if (type === "stts" && currentTrack && payloadStart + 8 <= payloadEnd) {
      const entryCount = view.getUint32(payloadStart + 4, false);
      const safeEntries = Math.min(entryCount, 64);
      let cursor = payloadStart + 8;
      for (let i = 0; i < safeEntries && cursor + 8 <= payloadEnd; i++) {
        const count = view.getUint32(cursor, false);
        const delta = view.getUint32(cursor + 4, false);
        currentTrack.sttsEntries.push({ count, delta });
        cursor += 8;
      }
    }

    offset += size;
  }
}

/**
 * Inspeciona localmente a tabela `stts`/`mdhd` de um MP4 (lendo apenas cabeçalho/rodapé)
 * para confirmar se o vídeo possui FPS constante (CFR) sem carregar frames em memória.
 * Quando o FPS é variável (VFR) ou não é possível confirmar, sinaliza precisão aproximada
 * e nunca inventa `frame_index` a partir de FPS fixo.
 */
export async function probeMp4FrameTiming(
  file: File
): Promise<Mp4TimingProbeResult> {
  const fallback: Mp4TimingProbeResult = {
    isConstantFrameRate: false,
    confirmedFps: null,
    sampleCount: null,
    precision: "approximate",
    note: "Índice de quadros não confirmado (VFR ou formato não indexado): precisão temporal aproximada.",
  };

  if (!file || file.size < 32) return fallback;

  const trySlice = async (start: number, end: number): Promise<TrackProbe[]> => {
    const buf = await readBlobAsArrayBuffer(file.slice(start, end));
    const view = new DataView(buf);
    const tracks: TrackProbe[] = [];
    parseMp4Boxes(view, 0, view.byteLength, tracks, null);
    return tracks;
  };

  try {
    let tracks = await trySlice(0, Math.min(file.size, MAX_PROBE_BYTES));
    let videoTrack = tracks.find((t) => t.handler === "vide" && t.timescale);

    // Alguns MP4s (sem faststart) armazenam o átomo `moov` no final do arquivo
    if (!videoTrack && file.size > MAX_PROBE_BYTES) {
      const tailStart = Math.max(0, file.size - MAX_PROBE_BYTES);
      const tailBuf = await readBlobAsArrayBuffer(
        file.slice(tailStart, file.size)
      );
      const tailBytes = new Uint8Array(tailBuf);
      // Localiza assinatura 'moov' na cauda
      for (let i = 4; i < tailBytes.length - 4; i++) {
        if (
          tailBytes[i] === 0x6d &&
          tailBytes[i + 1] === 0x6f &&
          tailBytes[i + 2] === 0x6f &&
          tailBytes[i + 3] === 0x76
        ) {
          const view = new DataView(tailBuf);
          tracks = [];
          parseMp4Boxes(view, i - 4, tailBytes.length, tracks, null);
          videoTrack = tracks.find((t) => t.handler === "vide" && t.timescale);
          if (videoTrack) break;
        }
      }
    }

    if (
      !videoTrack ||
      !videoTrack.timescale ||
      videoTrack.sttsEntries.length === 0
    ) {
      return fallback;
    }

    const totalSamples = videoTrack.sttsEntries.reduce(
      (acc, e) => acc + e.count,
      0
    );
    const nonZeroDeltas = videoTrack.sttsEntries.filter((e) => e.delta > 0);
    if (nonZeroDeltas.length === 0) return fallback;

    // Se houver apenas um delta constante (ou último quadro residual <= 1 amostra), é CFR confirmado
    const primary = nonZeroDeltas[0]!;
    const isCfr =
      nonZeroDeltas.length === 1 ||
      (nonZeroDeltas.length === 2 &&
        nonZeroDeltas[1]!.count <= 2 &&
        primary.count > 10);

    if (!isCfr) {
      return {
        isConstantFrameRate: false,
        confirmedFps: null,
        sampleCount: totalSamples,
        precision: "approximate",
        note: "Taxa de quadros variável (VFR) detectada no MP4: índice de quadro não é inferido por FPS fixo.",
      };
    }

    const fps = videoTrack.timescale / primary.delta;
    if (!Number.isFinite(fps) || fps < 5 || fps > 240) {
      return fallback;
    }

    return {
      isConstantFrameRate: true,
      confirmedFps: Number(fps.toFixed(3)),
      sampleCount: totalSamples,
      precision: "mp4_index",
      note: `MP4 CFR confirmado (${fps.toFixed(2)} fps · ${totalSamples} quadros).`,
    };
  } catch {
    return fallback;
  }
}

/**
 * Calcula `frame_index` SOMENTE quando confirmado pelo índice MP4 CFR.
 * Em VFR ou fonte não confirmada, retorna sempre `null` (nunca inventa índice!).
 */
export function resolveConfirmedFrameIndex(
  timestampMs: number,
  probe: Mp4TimingProbeResult
): number | null {
  if (!probe.isConstantFrameRate || !probe.confirmedFps) {
    return null;
  }
  const idx = Math.round((Math.max(0, timestampMs) / 1000) * probe.confirmedFps);
  if (probe.sampleCount !== null && probe.sampleCount > 0) {
    return Math.min(probe.sampleCount - 1, Math.max(0, idx));
  }
  return Math.max(0, idx);
}

/**
 * Incremento de passo por quadro (s). Usa o passo real confirmado quando CFR;
 * em VFR/desconhecido usa passo aproximado de 1/30 s com aviso explícito na UI.
 */
export function getFrameStepSeconds(probe: Mp4TimingProbeResult): number {
  if (probe.isConstantFrameRate && probe.confirmedFps) {
    return 1 / probe.confirmedFps;
  }
  return 1 / 30;
}
