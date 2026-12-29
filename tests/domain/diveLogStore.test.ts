import { describe, expect, it, vi } from 'vitest';
import {
  ARTIFACT_COUNT,
  SONAR_CONTACTS,
  SPECIMEN_COUNT,
  TOTAL_CONTACT_COUNT,
  getSonarContactById,
} from '../../src/domain/contactsCatalog';
import {
  DIVE_LOG_STORAGE_KEY,
  createDiveLogStore,
} from '../../src/domain/diveLogStore';
import { getOceanZoneForDepth } from '../../src/domain/depthScale';
import type { SonarContactId } from '../../src/domain/types';

describe('contactsCatalog — 12 curated Sonar Contacts (SPEC §3.6)', () => {
  it('contains exactly 8 Specimens and 4 Artifacts matching canonical depths, zones, and coordinates', () => {
    expect(SPECIMEN_COUNT).toBe(8);
    expect(ARTIFACT_COUNT).toBe(4);
    expect(TOTAL_CONTACT_COUNT).toBe(12);
    expect(SONAR_CONTACTS).toHaveLength(12);

    const specimens = SONAR_CONTACTS.filter((c) => c.kind === 'specimen');
    const artifacts = SONAR_CONTACTS.filter((c) => c.kind === 'artifact');
    expect(specimens).toHaveLength(8);
    expect(artifacts).toHaveLength(4);

    expect(
      SONAR_CONTACTS.map((c) => ({
        id: c.id,
        kind: c.kind,
        zoneId: c.zoneId,
        depthMeters: c.depthMeters,
      })),
    ).toEqual([
      { id: 'moon-jellyfish', kind: 'specimen', zoneId: 'sunlight', depthMeters: 85 },
      { id: 'comb-jelly', kind: 'specimen', zoneId: 'twilight', depthMeters: 420 },
      { id: 'bathythermograph-probe', kind: 'artifact', zoneId: 'twilight', depthMeters: 620 },
      { id: 'vampire-squid', kind: 'specimen', zoneId: 'twilight', depthMeters: 780 },
      { id: 'humpback-anglerfish', kind: 'specimen', zoneId: 'midnight', depthMeters: 1650 },
      { id: 'giant-squid', kind: 'specimen', zoneId: 'midnight', depthMeters: 2350 },
      { id: 'deep-tow-sonar-array', kind: 'artifact', zoneId: 'midnight', depthMeters: 2750 },
      { id: 'giant-siphonophore', kind: 'specimen', zoneId: 'midnight', depthMeters: 3200 },
      { id: 'atolla-alarm-jellyfish', kind: 'specimen', zoneId: 'abyssal', depthMeters: 4450 },
      { id: 'black-smoker-vent', kind: 'artifact', zoneId: 'abyssal', depthMeters: 5650 },
      { id: 'mariana-snailfish', kind: 'specimen', zoneId: 'hadal', depthMeters: 8150 },
      { id: 'trieste-1960-marker', kind: 'artifact', zoneId: 'hadal', depthMeters: 10916 },
    ]);

    // Every contact's depth belongs to its declared Ocean Zone and stays within HUD-safe horizontal bounds
    for (const contact of SONAR_CONTACTS) {
      expect(getOceanZoneForDepth(contact.depthMeters).id).toBe(contact.zoneId);
      expect(contact.horizontalPercent).toBeGreaterThanOrEqual(22);
      expect(contact.horizontalPercent).toBeLessThanOrEqual(78);
      expect(contact.fieldNote.length).toBeGreaterThan(40);

      if (contact.kind === 'specimen') {
        expect(contact.callouts.length).toBeGreaterThanOrEqual(3);
        expect(contact.callouts.length).toBeLessThanOrEqual(4);
        expect(contact.maxDriftPx).toBeGreaterThanOrEqual(20);
        expect(contact.maxDriftPx).toBeLessThanOrEqual(28);
        expect(contact.bioluminescentCueIntensity).toBeGreaterThan(0);
        expect(contact.bioluminescentCueIntensity).toBeLessThanOrEqual(1);
      } else {
        expect(contact.callouts.length).toBeGreaterThanOrEqual(2);
        expect(contact.callouts.length).toBeLessThanOrEqual(3);
      }
    }

    const blackSmoker = getSonarContactById('black-smoker-vent');
    expect(blackSmoker?.assetPath).toBe('/assets/hydrothermal-vent.png');
    expect(getSonarContactById('non-existent' as SonarContactId)).toBeUndefined();
  });
});

describe('diveLogStore — discovery recording & derived totals', () => {
  it('starts empty and tracks logged Specimens and Artifacts idempotently', () => {
    const store = createDiveLogStore(null);

    expect(store.getSnapshot()).toEqual({
      loggedIds: [],
      activeContactId: null,
      totalCount: 12,
      loggedCount: 0,
      loggedSpecimenCount: 0,
      totalSpecimenCount: 8,
      loggedArtifactCount: 0,
      totalArtifactCount: 4,
    });

    expect(store.isLogged('vampire-squid')).toBe(false);

    expect(store.markContactLogged('vampire-squid')).toBe(true);
    expect(store.markContactLogged('vampire-squid')).toBe(false);
    expect(store.markContactLogged('black-smoker-vent')).toBe(true);
    expect(store.markContactLogged('unknown-contact' as SonarContactId)).toBe(false);

    expect(store.isLogged('vampire-squid')).toBe(true);
    expect(store.isLogged('black-smoker-vent')).toBe(true);

    const snapshot = store.getSnapshot('vampire-squid');
    expect(snapshot).toEqual({
      loggedIds: ['vampire-squid', 'black-smoker-vent'],
      activeContactId: 'vampire-squid',
      totalCount: 12,
      loggedCount: 2,
      loggedSpecimenCount: 1,
      totalSpecimenCount: 8,
      loggedArtifactCount: 1,
      totalArtifactCount: 4,
    });
  });

  function createMemoryStorage(initial?: Record<string, string>): Storage {
    const data = new Map<string, string>(Object.entries(initial ?? {}));
    return {
      get length() {
        return data.size;
      },
      clear() {
        data.clear();
      },
      getItem(key: string) {
        return data.has(key) ? (data.get(key) ?? null) : null;
      },
      key(index: number) {
        return Array.from(data.keys())[index] ?? null;
      },
      removeItem(key: string) {
        data.delete(key);
      },
      setItem(key: string, value: string) {
        data.set(key, value);
      },
    };
  }

  it('persists logged Sonar Contacts under abyssal:dive-log:v1 and hydrates valid IDs across instances', () => {
    const storage = createMemoryStorage();
    const writer = createDiveLogStore(storage);

    writer.markContactLogged('moon-jellyfish');
    writer.markContactLogged('trieste-1960-marker');

    expect(storage.getItem(DIVE_LOG_STORAGE_KEY)).toBe(
      JSON.stringify(['moon-jellyfish', 'trieste-1960-marker']),
    );

    const reader = createDiveLogStore(storage);
    expect(reader.getSnapshot()).toMatchObject({
      loggedIds: ['moon-jellyfish', 'trieste-1960-marker'],
      loggedCount: 2,
      loggedSpecimenCount: 1,
      loggedArtifactCount: 1,
    });
  });

  it('filters unknown, duplicate, or non-string IDs from persisted payloads and recovers from corrupt JSON', () => {
    const noisyStorage = createMemoryStorage({
      [DIVE_LOG_STORAGE_KEY]: JSON.stringify([
        'giant-squid',
        'made-up-relic',
        'giant-squid',
        42,
        null,
        'deep-tow-sonar-array',
      ]),
    });

    const filteredStore = createDiveLogStore(noisyStorage);
    expect(filteredStore.getSnapshot().loggedIds).toEqual([
      'giant-squid',
      'deep-tow-sonar-array',
    ]);

    const corruptStorage = createMemoryStorage({
      [DIVE_LOG_STORAGE_KEY]: '{not valid json!!!',
    });
    const recoveredStore = createDiveLogStore(corruptStorage);
    expect(recoveredStore.getSnapshot().loggedCount).toBe(0);

    const wrongShapeStorage = createMemoryStorage({
      [DIVE_LOG_STORAGE_KEY]: JSON.stringify({ unexpected: true }),
    });
    expect(createDiveLogStore(wrongShapeStorage).getSnapshot().loggedCount).toBe(0);
  });

  it('operates gracefully in memory when storage throws on read, write, or remove', () => {
    const hostileStorage: Storage = {
      length: 0,
      clear() {
        throw new Error('QuotaExceededError');
      },
      getItem() {
        throw new Error('SecurityError');
      },
      key() {
        throw new Error('SecurityError');
      },
      removeItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('QuotaExceededError');
      },
    };

    const store = createDiveLogStore(hostileStorage);
    expect(store.getSnapshot().loggedCount).toBe(0);
    expect(() => store.markContactLogged('mariana-snailfish')).not.toThrow();
    expect(store.isLogged('mariana-snailfish')).toBe(true);
    expect(() => store.reset()).not.toThrow();
    expect(store.getSnapshot().loggedCount).toBe(0);
  });

  it('notifies subscribers on new discoveries and reset, clears storage on reset, and honors unsubscribe', () => {
    const storage = createMemoryStorage();
    const store = createDiveLogStore(storage);
    const listener = vi.fn();

    const unsubscribe = store.subscribe(listener);

    store.markContactLogged('comb-jelly');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenLastCalledWith(
      expect.objectContaining({
        loggedIds: ['comb-jelly'],
        loggedCount: 1,
        loggedSpecimenCount: 1,
        loggedArtifactCount: 0,
      }),
    );

    // Duplicate mark does not spam listeners
    store.markContactLogged('comb-jelly');
    expect(listener).toHaveBeenCalledTimes(1);

    // Reset clears both state and persisted storage key, notifying listeners
    store.reset();
    expect(storage.getItem(DIVE_LOG_STORAGE_KEY)).toBeNull();
    expect(store.getSnapshot().loggedCount).toBe(0);
    expect(listener).toHaveBeenCalledTimes(2);
    expect(listener).toHaveBeenLastCalledWith(
      expect.objectContaining({
        loggedIds: [],
        loggedCount: 0,
        loggedSpecimenCount: 0,
        loggedArtifactCount: 0,
      }),
    );

    // Unsubscribed listener no longer receives notifications
    unsubscribe();
    store.markContactLogged('atolla-alarm-jellyfish');
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('defaults to window.localStorage under abyssal:dive-log:v1 when no storage argument is supplied', () => {
    window.localStorage.removeItem(DIVE_LOG_STORAGE_KEY);
    const store = createDiveLogStore();

    store.markContactLogged('bathythermograph-probe');
    expect(window.localStorage.getItem(DIVE_LOG_STORAGE_KEY)).toBe(
      JSON.stringify(['bathythermograph-probe']),
    );

    const reloaded = createDiveLogStore();
    expect(reloaded.isLogged('bathythermograph-probe')).toBe(true);

    reloaded.reset();
    expect(window.localStorage.getItem(DIVE_LOG_STORAGE_KEY)).toBeNull();
  });
});
