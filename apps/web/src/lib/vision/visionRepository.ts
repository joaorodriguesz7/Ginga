import {
  MomentSpatialRevisionSchema,
  VisionClipSessionSchema,
  VisionSimulationRecordSchema,
  type ClipFingerprint,
  type MomentSpatialRevision,
  type VisionClipSession,
  type VisionSimulationRecord,
} from "@ginga/contracts";
import { fingerprintsMatch, sanitizeClipDisplayName } from "@ginga/domain";
import { saveRecentActivity } from "@/lib/continuity";

const DB_NAME = "ginga-vision-mode1";
const DB_VERSION = 2; // Migração aditiva v1 -> v2 preservando `sessions` integralmente
const SESSIONS_STORE = "sessions";
const SPATIAL_REVISIONS_STORE = "spatial_revisions";
const SIMULATIONS_STORE = "simulations";

export type VisionStorageMode = "indexeddb" | "memory";

export interface VisionStorageStatus {
  mode: VisionStorageMode;
  warning: string | null;
}

const memorySessions = new Map<string, VisionClipSession>();
const memoryRevisions = new Map<string, MomentSpatialRevision>();
const memorySimulations = new Map<string, VisionSimulationRecord>();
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
      // v1: sessões de vídeo/momentos/anotações (preservado sem perda)
      if (!db.objectStoreNames.contains(SESSIONS_STORE)) {
        db.createObjectStore(SESSIONS_STORE, { keyPath: "clip_id" });
      }
      // v2: calibrações e revisões espaciais separadas por revisão
      if (!db.objectStoreNames.contains(SPATIAL_REVISIONS_STORE)) {
        const revStore = db.createObjectStore(SPATIAL_REVISIONS_STORE, {
          keyPath: "revision_id",
        });
        revStore.createIndex("by_clip", "scope.clip_id", { unique: false });
        revStore.createIndex("by_moment", "scope.moment_id", { unique: false });
      }
      // v2: cenários simulados independentes vinculados à revisão base
      if (!db.objectStoreNames.contains(SIMULATIONS_STORE)) {
        const simStore = db.createObjectStore(SIMULATIONS_STORE, {
          keyPath: "simulation_id",
        });
        simStore.createIndex("by_clip", "base_clip_id", { unique: false });
        simStore.createIndex("by_moment", "base_moment_id", { unique: false });
        simStore.createIndex("by_revision", "base_revision_id", { unique: false });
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
  memoryRevisions.clear();
  memorySimulations.clear();
  storageMode = "indexeddb";
  lastStorageWarning = null;
}

/* ============================================================================
 * SESSÕES DE CLIPE E MOMENTOS (FASE 5 — PRESERVADAS NA MIGRAÇÃO v1 -> v2)
 * ========================================================================== */

export async function listVisionSessions(): Promise<VisionClipSession[]> {
  try {
    const db = await openVisionDb();
    const rawItems = await new Promise<unknown[]>((resolve, reject) => {
      const tx = db.transaction(SESSIONS_STORE, "readonly");
      const req = tx.objectStore(SESSIONS_STORE).getAll();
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
      const tx = db.transaction(SESSIONS_STORE, "readwrite");
      tx.objectStore(SESSIONS_STORE).put(validSession);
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
  for (const [id, rev] of memoryRevisions.entries()) {
    if (rev.scope.clip_id === clipId) memoryRevisions.delete(id);
  }
  for (const [id, sim] of memorySimulations.entries()) {
    if (sim.base_clip_id === clipId) memorySimulations.delete(id);
  }

  try {
    const db = await openVisionDb();
    const stores = [SESSIONS_STORE, SPATIAL_REVISIONS_STORE, SIMULATIONS_STORE];
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(stores, "readwrite");
      tx.objectStore(SESSIONS_STORE).delete(clipId);

      const revStore = tx.objectStore(SPATIAL_REVISIONS_STORE);
      const revReq = revStore.getAll();
      revReq.onsuccess = () => {
        for (const item of revReq.result ?? []) {
          if (item?.scope?.clip_id === clipId && item?.revision_id) {
            revStore.delete(item.revision_id);
          }
        }
      };

      const simStore = tx.objectStore(SIMULATIONS_STORE);
      const simReq = simStore.getAll();
      simReq.onsuccess = () => {
        for (const item of simReq.result ?? []) {
          if (item?.base_clip_id === clipId && item?.simulation_id) {
            simStore.delete(item.simulation_id);
          }
        }
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // já removido da memória
  }
}

/* ============================================================================
 * REVISÕES ESPACIAIS E CALIBRAÇÕES (FASE 6 — STORE SEPARADO `spatial_revisions`)
 * ========================================================================== */

export async function listSpatialRevisionsForClip(
  clipId: string
): Promise<MomentSpatialRevision[]> {
  try {
    const db = await openVisionDb();
    const rawItems = await new Promise<unknown[]>((resolve, reject) => {
      const tx = db.transaction(SPATIAL_REVISIONS_STORE, "readonly");
      const req = tx.objectStore(SPATIAL_REVISIONS_STORE).getAll();
      req.onsuccess = () => resolve(req.result ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    storageMode = "indexeddb";
    lastStorageWarning = null;

    const valid: MomentSpatialRevision[] = [];
    for (const item of rawItems) {
      const parsed = MomentSpatialRevisionSchema.safeParse(item);
      if (parsed.success && parsed.data.scope.clip_id === clipId) {
        valid.push(parsed.data);
      }
    }
    return valid.sort((a, b) =>
      b.updated_at_utc.localeCompare(a.updated_at_utc)
    );
  } catch (err) {
    fallbackToMemory(err instanceof Error ? err.message : "erro de acesso");
    return Array.from(memoryRevisions.values())
      .filter((r) => r.scope.clip_id === clipId)
      .sort((a, b) => b.updated_at_utc.localeCompare(a.updated_at_utc));
  }
}

export async function saveSpatialRevision(
  rawRevision: MomentSpatialRevision
): Promise<{ saved: boolean; storage: VisionStorageStatus }> {
  const candidate: MomentSpatialRevision = {
    ...rawRevision,
    updated_at_utc: new Date().toISOString(),
  };

  const parsed = MomentSpatialRevisionSchema.safeParse(candidate);
  if (!parsed.success) {
    throw new Error(
      `Revisão espacial inválida para persistência: ${parsed.error.issues
        .map((i) => i.message)
        .join("; ")}`
    );
  }

  const validRevision = parsed.data;
  memoryRevisions.set(validRevision.revision_id, validRevision);

  let persisted = false;
  try {
    const db = await openVisionDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SPATIAL_REVISIONS_STORE, "readwrite");
      tx.objectStore(SPATIAL_REVISIONS_STORE).put(validRevision);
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

  return { saved: persisted, storage: getVisionStorageStatus() };
}

export async function deleteSpatialRevision(revisionId: string): Promise<void> {
  memoryRevisions.delete(revisionId);
  try {
    const db = await openVisionDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SPATIAL_REVISIONS_STORE, "readwrite");
      tx.objectStore(SPATIAL_REVISIONS_STORE).delete(revisionId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // já removido da memória
  }
}

/* ============================================================================
 * CENÁRIOS SIMULADOS INDEPENDENTES (FASE 6 — STORE SEPARADO `simulations`)
 * ========================================================================== */

export async function listSimulationsForClip(
  clipId: string
): Promise<VisionSimulationRecord[]> {
  try {
    const db = await openVisionDb();
    const rawItems = await new Promise<unknown[]>((resolve, reject) => {
      const tx = db.transaction(SIMULATIONS_STORE, "readonly");
      const req = tx.objectStore(SIMULATIONS_STORE).getAll();
      req.onsuccess = () => resolve(req.result ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    storageMode = "indexeddb";
    lastStorageWarning = null;

    const valid: VisionSimulationRecord[] = [];
    for (const item of rawItems) {
      const parsed = VisionSimulationRecordSchema.safeParse(item);
      if (parsed.success && parsed.data.base_clip_id === clipId) {
        valid.push(parsed.data);
      }
    }
    return valid.sort((a, b) =>
      b.updated_at_utc.localeCompare(a.updated_at_utc)
    );
  } catch (err) {
    fallbackToMemory(err instanceof Error ? err.message : "erro de acesso");
    return Array.from(memorySimulations.values())
      .filter((s) => s.base_clip_id === clipId)
      .sort((a, b) => b.updated_at_utc.localeCompare(a.updated_at_utc));
  }
}

export async function saveSimulationRecord(
  rawRecord: VisionSimulationRecord
): Promise<{ saved: boolean; storage: VisionStorageStatus }> {
  const candidate: VisionSimulationRecord = {
    ...rawRecord,
    updated_at_utc: new Date().toISOString(),
  };

  const parsed = VisionSimulationRecordSchema.safeParse(candidate);
  if (!parsed.success) {
    throw new Error(
      `Cenário simulado inválido para persistência: ${parsed.error.issues
        .map((i) => i.message)
        .join("; ")}`
    );
  }

  const validSim = parsed.data;
  memorySimulations.set(validSim.simulation_id, validSim);

  let persisted = false;
  try {
    const db = await openVisionDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SIMULATIONS_STORE, "readwrite");
      tx.objectStore(SIMULATIONS_STORE).put(validSim);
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

  return { saved: persisted, storage: getVisionStorageStatus() };
}

export async function deleteSimulationRecord(
  simulationId: string
): Promise<void> {
  memorySimulations.delete(simulationId);
  try {
    const db = await openVisionDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SIMULATIONS_STORE, "readwrite");
      tx.objectStore(SIMULATIONS_STORE).delete(simulationId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // já removido da memória
  }
}
