import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createDiveLogStore,
  getSonarContactById,
  type DiveLogState,
  type DiveLogStore,
  type SonarContact,
  type SonarContactId,
} from '../domain';

export interface UseDiveLogResult {
  readonly logState: DiveLogState;
  readonly loggedIds: ReadonlySet<SonarContactId>;
  readonly activeContact: SonarContact | null;
  readonly openContact: (id: SonarContactId) => void;
  readonly closeContact: () => void;
  readonly resetDiveLog: () => void;
}

export function useDiveLog(storage?: Storage | null): UseDiveLogResult {
  const storeRef = useRef<DiveLogStore | null>(null);
  if (storeRef.current === null) {
    storeRef.current = createDiveLogStore(storage);
  }
  const store = storeRef.current;

  const [baseSnapshot, setBaseSnapshot] = useState<DiveLogState>(() => store.getSnapshot(null));
  const [activeContactId, setActiveContactId] = useState<SonarContactId | null>(null);

  useEffect(() => {
    setBaseSnapshot(store.getSnapshot(null));
    return store.subscribe((nextSnapshot) => {
      setBaseSnapshot(nextSnapshot);
    });
  }, [store]);

  const openContact = useCallback(
    (id: SonarContactId) => {
      store.markContactLogged(id);
      setActiveContactId(id);
    },
    [store],
  );

  const closeContact = useCallback(() => {
    setActiveContactId(null);
  }, []);

  const resetDiveLog = useCallback(() => {
    store.reset();
    setActiveContactId(null);
  }, [store]);

  const logState = useMemo<DiveLogState>(
    () => ({
      ...baseSnapshot,
      activeContactId,
    }),
    [baseSnapshot, activeContactId],
  );

  const loggedIds = useMemo<ReadonlySet<SonarContactId>>(
    () => new Set<SonarContactId>(baseSnapshot.loggedIds),
    [baseSnapshot.loggedIds],
  );

  const activeContact = useMemo<SonarContact | null>(
    () => (activeContactId ? (getSonarContactById(activeContactId) ?? null) : null),
    [activeContactId],
  );

  return {
    logState,
    loggedIds,
    activeContact,
    openContact,
    closeContact,
    resetDiveLog,
  };
}
