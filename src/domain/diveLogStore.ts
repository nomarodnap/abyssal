import {
  ARTIFACT_COUNT,
  SPECIMEN_COUNT,
  TOTAL_CONTACT_COUNT,
  getSonarContactById,
  isSonarContactId,
} from './contactsCatalog';
import type { DiveLogState, SonarContactId } from './types';

export const DIVE_LOG_STORAGE_KEY = 'abyssal:dive-log:v1';

export type DiveLogListener = (state: DiveLogState) => void;

export interface DiveLogStore {
  getSnapshot(activeContactId?: SonarContactId | null): DiveLogState;
  markContactLogged(id: SonarContactId): boolean;
  isLogged(id: SonarContactId): boolean;
  reset(): void;
  subscribe(listener: DiveLogListener): () => void;
}

function resolveStorage(explicitStorage?: Storage | null): Storage | null {
  if (explicitStorage !== undefined) {
    return explicitStorage;
  }
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      return globalThis.localStorage ?? null;
    }
  } catch {
    return null;
  }
  return null;
}

function hydrateLoggedIds(storage: Storage | null): Set<SonarContactId> {
  const result = new Set<SonarContactId>();
  if (!storage) return result;

  try {
    const raw = storage.getItem(DIVE_LOG_STORAGE_KEY);
    if (!raw) return result;

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return result;

    for (const entry of parsed) {
      if (isSonarContactId(entry)) {
        result.add(entry);
      }
    }
  } catch {
    return new Set<SonarContactId>();
  }

  return result;
}

function persistLoggedIds(storage: Storage | null, loggedIds: ReadonlySet<SonarContactId>): void {
  if (!storage) return;
  try {
    storage.setItem(DIVE_LOG_STORAGE_KEY, JSON.stringify(Array.from(loggedIds)));
  } catch {
    // Gracefully degrade to in-memory tracking when storage quota or permissions fail.
  }
}

function clearPersistedIds(storage: Storage | null): void {
  if (!storage) return;
  try {
    storage.removeItem(DIVE_LOG_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted browser modes.
  }
}

export function createDiveLogStore(storage?: Storage | null): DiveLogStore {
  const resolvedStorage = resolveStorage(storage);
  const loggedIds = hydrateLoggedIds(resolvedStorage);
  const listeners = new Set<DiveLogListener>();

  function buildSnapshot(activeContactId: SonarContactId | null = null): DiveLogState {
    const ids = Array.from(loggedIds);
    let loggedSpecimenCount = 0;
    let loggedArtifactCount = 0;

    for (const id of ids) {
      const contact = getSonarContactById(id);
      if (contact?.kind === 'specimen') {
        loggedSpecimenCount += 1;
      } else if (contact?.kind === 'artifact') {
        loggedArtifactCount += 1;
      }
    }

    return {
      loggedIds: ids,
      activeContactId,
      totalCount: TOTAL_CONTACT_COUNT,
      loggedCount: ids.length,
      loggedSpecimenCount,
      totalSpecimenCount: SPECIMEN_COUNT,
      loggedArtifactCount,
      totalArtifactCount: ARTIFACT_COUNT,
    };
  }

  function notify(): void {
    const snapshot = buildSnapshot();
    for (const listener of Array.from(listeners)) {
      listener(snapshot);
    }
  }

  return {
    getSnapshot(activeContactId: SonarContactId | null = null): DiveLogState {
      return buildSnapshot(activeContactId);
    },
    markContactLogged(id: SonarContactId): boolean {
      if (!isSonarContactId(id) || loggedIds.has(id)) {
        return false;
      }
      loggedIds.add(id);
      persistLoggedIds(resolvedStorage, loggedIds);
      notify();
      return true;
    },
    isLogged(id: SonarContactId): boolean {
      return loggedIds.has(id);
    },
    reset(): void {
      loggedIds.clear();
      clearPersistedIds(resolvedStorage);
      notify();
    },
    subscribe(listener: DiveLogListener): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
