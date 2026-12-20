/**
 * Gera uma assinatura leve de identidade visual (16 hex) do quadro congelado
 * a partir de uma miniatura 16×9 em memória, para validar correspondência
 * quando `frame_index` não estiver confirmado (tempo aproximado/VFR).
 * Nunca persiste bytes de imagem ou frames no IndexedDB.
 */
export function computeFrameVisualIdentityHash(
  video: HTMLVideoElement | null
): string | null {
  if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) {
    return null;
  }
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 16;
    canvas.height = 9;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, 16, 9);
    const data = ctx.getImageData(0, 0, 16, 9).data;

    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < data.length; i += 4) {
      // Luminância quantizada em passos de 8 para tolerar microvariações de decodificador
      const lum = Math.round(
        (0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!) / 8
      );
      h1 = Math.imul(h1 ^ lum, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ (lum + i), 0x85ebca6b) >>> 0;
    }
    return `${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
  } catch {
    return null;
  }
}

/**
 * Captura um quadro congelado em memória (Object URL efêmera ou ImageBitmap/Canvas)
 * exclusivamente em RAM para calibrar pontos no Modo 02 sem jamais persistir no banco.
 * Retorna `null` em ambientes sem suporte a canvas (ex.: jsdom).
 */
export async function captureFrozenFrameInMemory(
  video: HTMLVideoElement | null
): Promise<{ objectUrl: string; width: number; height: number } | null> {
  if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) {
    return null;
  }
  try {
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.92);
    });
    if (!blob) return null;
    return {
      objectUrl: URL.createObjectURL(blob),
      width: canvas.width,
      height: canvas.height,
    };
  } catch {
    return null;
  }
}
