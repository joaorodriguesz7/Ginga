"use client";

import {
  PeladaSessionSchema,
  type PeladaSession,
} from "@ginga/contracts";
import {
  clearRecentActivities,
  readRecentActivities,
  RECENT_ACTIVITIES_STORAGE_KEY,
  saveRecentActivity,
} from "@/lib/continuity";

const IDB_NAME = "ginga-competicoes-db";
const IDB_VERSION = 1;
const STORE_NAME = "sessions";
const LS_FALLBACK_KEY = "ginga.competicoes.sessions.v1";
const SYNC_CHANNEL = "ginga-competicoes-sync";

export interface LoadSessionsResult {
  sessions: PeladaSession[];
  corruptedCount: number;
  storageMode: "indexeddb" | "localstorage" | "memory";
}

export interface SaveSessionResult {
  ok: boolean;
  conflict: boolean;
  latestSession?: PeladaSession;
  storageMode: "indexeddb" | "localstorage" | "memory";
  error?: string;
}

export interface ReusablePlayerPreset {
  name: string;
  isFixedGoalkeeper: boolean;
  canPlayGoalkeeper: boolean;
}

const memoryFallbackStore = new Map<string, PeladaSession>();

function isIndexedDbAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.indexedDB !== "undefined" &&
    window.indexedDB !== null
  );
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Falha ao abrir IndexedDB"));
  });
}

function readLocalStorageRaw(): unknown[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LS_FALLBACK_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalStorageList(sessions: PeladaSession[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(sessions));
    return true;
  } catch {
    return false;
  }
}

const CLIENT_TAB_ID =
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `tab-${Date.now()}-${Math.random().toString(36).slice(2)}`;

function broadcastChange(sessionId: string, revision: number): void {
  if (typeof window === "undefined") return;
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel(SYNC_CHANNEL);
      ch.postMessage({
        type: "session_updated",
        sessionId,
        revision,
        senderId: CLIENT_TAB_ID,
      });
      ch.close();
    }
  } catch {
    // BroadcastChannel opcional
  }
}

export function subscribeCrossTabSync(onRemoteUpdate: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  let channel: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(SYNC_CHANNEL);
      channel.onmessage = (ev: MessageEvent) => {
        const data = ev.data as { senderId?: string } | null;
        if (data?.senderId === CLIENT_TAB_ID) return;
        onRemoteUpdate();
      };
    }
  } catch {
    channel = null;
  }
  const onStorage = (e: StorageEvent) => {
    if (e.key === LS_FALLBACK_KEY) onRemoteUpdate();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener("storage", onStorage);
    channel?.close();
  };
}

/**
 * Sincroniza a sessão ativa/recente de Competições com o sistema global de continuidade
 * da página inicial (`/`).
 */
function syncHomeContinuity(sessions: PeladaSession[]): void {
  const active = sessions.find((s) => s.status !== "finished");
  if (active) {
    const statusLabel =
      active.status === "live"
        ? "Ao vivo"
        : active.status === "between_matches"
          ? "Entre jogos"
          : active.format;
    saveRecentActivity({
      id: "competicoes-active-session",
      module: "competicoes",
      title: active.name,
      subtitle: `${active.format} · ${active.players.filter((p) => p.available).length} atletas · ${active.completedMatches.length} jogo(s)`,
      updatedAtIso: active.updatedAtIso,
      href: "/competicoes",
      statusLabel,
    });
    return;
  }

  // Remove entrada antiga de sessão ativa se todas foram finalizadas ou excluídas
  try {
    const rest = readRecentActivities().filter(
      (a) => a.id !== "competicoes-active-session"
    );
    if (rest.length === 0) {
      clearRecentActivities();
    } else if (typeof window !== "undefined") {
      window.localStorage.setItem(
        RECENT_ACTIVITIES_STORAGE_KEY,
        JSON.stringify(rest)
      );
    }
  } catch {
    // storage opcional
  }
}

function validateRecords(rawRecords: unknown[]): {
  sessions: PeladaSession[];
  corruptedCount: number;
} {
  const sessions: PeladaSession[] = [];
  let corruptedCount = 0;

  for (const item of rawRecords) {
    const parsed = PeladaSessionSchema.safeParse(item);
    if (parsed.success) {
      sessions.push(parsed.data);
    } else {
      corruptedCount++;
    }
  }

  sessions.sort((a, b) => Date.parse(b.updatedAtIso) - Date.parse(a.updatedAtIso));
  return { sessions, corruptedCount };
}

export async function loadPeladaSessions(): Promise<LoadSessionsResult> {
  if (isIndexedDbAvailable()) {
    try {
      const db = await openDb();
      const rawRecords = await new Promise<unknown[]>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => reject(req.error ?? new Error("Falha ao ler sessões"));
      });
      db.close();
      const { sessions, corruptedCount } = validateRecords(rawRecords);
      return { sessions, corruptedCount, storageMode: "indexeddb" };
    } catch {
      // fallback para localStorage
    }
  }

  const lsRaw = readLocalStorageRaw();
  if (lsRaw.length > 0 || typeof window !== "undefined") {
    const { sessions, corruptedCount } = validateRecords(lsRaw);
    if (sessions.length > 0 || corruptedCount > 0) {
      return { sessions, corruptedCount, storageMode: "localstorage" };
    }
    // Se não há nada salvo ainda, verifica se localStorage escreve
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        return { sessions: [], corruptedCount: 0, storageMode: "localstorage" };
      }
    } catch {
      // cai para memória
    }
  }

  const memSessions = Array.from(memoryFallbackStore.values()).sort(
    (a, b) => Date.parse(b.updatedAtIso) - Date.parse(a.updatedAtIso)
  );
  return { sessions: memSessions, corruptedCount: 0, storageMode: "memory" };
}

export async function savePeladaSession(
  session: PeladaSession
): Promise<SaveSessionResult> {
  const validated = PeladaSessionSchema.safeParse(session);
  if (!validated.success) {
    return {
      ok: false,
      conflict: false,
      storageMode: "memory",
      error: "Dados da sessão inválidos para gravação.",
    };
  }
  const cleanSession = validated.data;

  if (isIndexedDbAvailable()) {
    try {
      const db = await openDb();
      const existing = await new Promise<unknown>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(cleanSession.id);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });

      const parsedExisting = existing
        ? PeladaSessionSchema.safeParse(existing)
        : null;
      if (
        parsedExisting?.success &&
        parsedExisting.data.revision > cleanSession.revision
      ) {
        db.close();
        return {
          ok: false,
          conflict: true,
          latestSession: parsedExisting.data,
          storageMode: "indexeddb",
        };
      }

      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(cleanSession);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();

      broadcastChange(cleanSession.id, cleanSession.revision);
      const { sessions } = await loadPeladaSessions();
      syncHomeContinuity(sessions);
      return { ok: true, conflict: false, storageMode: "indexeddb" };
    } catch {
      // fallback para localStorage
    }
  }

  const { sessions: current } = validateRecords(readLocalStorageRaw());
  const existing = current.find((s) => s.id === cleanSession.id);
  if (existing && existing.revision > cleanSession.revision) {
    return {
      ok: false,
      conflict: true,
      latestSession: existing,
      storageMode: "localstorage",
    };
  }

  const nextList = [
    cleanSession,
    ...current.filter((s) => s.id !== cleanSession.id),
  ];
  if (writeLocalStorageList(nextList)) {
    broadcastChange(cleanSession.id, cleanSession.revision);
    syncHomeContinuity(nextList);
    return { ok: true, conflict: false, storageMode: "localstorage" };
  }

  memoryFallbackStore.set(cleanSession.id, cleanSession);
  return { ok: true, conflict: false, storageMode: "memory" };
}

export async function deletePeladaSession(sessionId: string): Promise<boolean> {
  let deleted = false;

  if (isIndexedDbAvailable()) {
    try {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).delete(sessionId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      deleted = true;
    } catch {
      // fallback abaixo
    }
  }

  const { sessions: current } = validateRecords(readLocalStorageRaw());
  const filtered = current.filter((s) => s.id !== sessionId);
  if (filtered.length !== current.length) {
    writeLocalStorageList(filtered);
    deleted = true;
  }

  if (memoryFallbackStore.delete(sessionId)) {
    deleted = true;
  }

  broadcastChange(sessionId, Date.now());
  const { sessions } = await loadPeladaSessions();
  syncHomeContinuity(sessions);
  return deleted;
}

export function extractReusablePlayers(
  sessions: readonly PeladaSession[]
): ReusablePlayerPreset[] {
  const seen = new Map<string, ReusablePlayerPreset>();
  for (const s of sessions) {
    for (const p of s.players) {
      const key = p.name.trim().toLowerCase();
      if (!seen.has(key)) {
        seen.set(key, {
          name: p.name.trim(),
          isFixedGoalkeeper: p.isFixedGoalkeeper,
          canPlayGoalkeeper: p.canPlayGoalkeeper,
        });
      }
    }
  }
  return Array.from(seen.values()).slice(0, 32);
}
