import {
  VisionClipSessionSchema,
  type ClipFingerprint,
  type VisionClipSession,
} from "@ginga/contracts";
import { fingerprintsMatch, sanitizeClipDisplayName } from "@ginga/domain";
import { saveRecentActivity } from "@/lib/continuity";

const DB_NAME = "ginga-vision-mode1";
const DB_VERSION = 1;
const STORE_NAME = "sessions";

export type VisionStorageMode = "indexeddb" | "memory";

export interface VisionStorageStatus {
  mode: VisionStorageMode;
  warning: string | null;
}

const memorySessions = new Map<string, VisionClipSession>();
let storageMode: VisionStorageMode = "indexeddb";
let lastStorageWarning: string | null = null;

function openVisionDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB indisponível neste navegador."));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "clip_id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(req.error ?? new Error("Falha ao abrir IndexedDB do Vision."));
  });
}

function fallbackToMemory(reason: string): void {
  storageMode = "memory";
  lastStorageWarning = `Armazenamento local indisponível (${reason}). A sessão segue ativa apenas em memória nesta aba.`;
}

export function getVisionStorageStatus(): VisionStorageStatus {
  return { mode: storageMode, warning: lastStorageWarning };
}

export function resetVisionMemoryStoreForTests(): void {
  memorySessions.clear();
  storageMode = "indexeddb";
  lastStorageWarning = null;
}

/**
 * Lista todas as análises salvas localmente (metadados + momentos + anotações,
 * sem nunca armazenar o arquivo de vídeo, frames ou object URLs).
 */
export async function listVisionSessions(): Promise<VisionClipSession[]> {
  try {
    const db = await openVisionDb();
    const rawItems = await new Promise<unknown[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    storageMode = "indexeddb";
    lastStorageWarning = null;

    const valid: VisionClipSession[] = [];
    for (const item of rawItems) {
      const parsed = VisionClipSessionSchema.safeParse(item);
      if (parsed.success) {
        valid.push(parsed.data);
      }
    }
    return valid.sort((a, b) =>
      b.updated_at_utc.localeCompare(a.updated_at_utc)
    );
  } catch (err) {
    fallbackToMemory(err instanceof Error ? err.message : "erro de acesso");
    return Array.from(memorySessions.values()).sort((a, b) =>
      b.updated_at_utc.localeCompare(a.updated_at_utc)
    );
  }
}

export async function findVisionSessionByFingerprint(
  fingerprint: ClipFingerprint
): Promise<VisionClipSession | null> {
  const all = await listVisionSessions();
  return all.find((s) => fingerprintsMatch(s.fingerprint, fingerprint)) ?? null;
}

export async function saveVisionSession(
  rawSession: VisionClipSession
): Promise<{ saved: boolean; storage: VisionStorageStatus }> {
  const sanitized: VisionClipSession = {
    ...rawSession,
    display_name: sanitizeClipDisplayName(rawSession.display_name),
    updated_at_utc: new Date().toISOString(),
  };

  const parsed = VisionClipSessionSchema.safeParse(sanitized);
  if (!parsed.success) {
    throw new Error(
      `Sessão do Vision inválida para persistência: ${parsed.error.issues
        .map((i) => i.message)
        .join("; ")}`
    );
  }

  const validSession = parsed.data;
  memorySessions.set(validSession.clip_id, validSession);

  let persisted = false;
  try {
    const db = await openVisionDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(validSession);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    storageMode = "indexeddb";
    lastStorageWarning = null;
    persisted = true;
  } catch (err) {
    fallbackToMemory(err instanceof Error ? err.message : "quota ou permissão");
    persisted = false;
  }

  // Atualiza atividade recente sem expor caminhos pessoais nem URLs blob:
  saveRecentActivity({
    id: `vision:${validSession.clip_id}`,
    module: "vision",
    title: validSession.display_name,
    subtitle: `${validSession.moments.length} ${
      validSession.moments.length === 1 ? "momento salvo" : "momentos salvos"
    } · Reabra o clipe local`,
    updatedAtIso: validSession.updated_at_utc,
    href: "/vision",
    statusLabel: `${validSession.moments.length} mom.`,
  });

  return {
    saved: persisted,
    storage: getVisionStorageStatus(),
  };
}

export async function deleteVisionSession(clipId: string): Promise<void> {
  memorySessions.delete(clipId);
  try {
    const db = await openVisionDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(clipId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // já removido da memória
  }
}
