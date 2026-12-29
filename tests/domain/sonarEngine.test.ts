import { describe, expect, it } from 'vitest';
import type { SonarTargetDescriptor } from '../../src/domain/types';
import {
  createSonarEngineState,
  stepSonarState,
  triggerSonarPing,
} from '../../src/domain/sonarEngine';

describe('sonarEngine — Active Sonar Ping dispatch, cooldown, and concurrency', () => {
  it('initializes an empty immutable state with canonical defaults', () => {
    const state = createSonarEngineState();
    expect(state.pings).toEqual([]);
    expect(state.locks).toEqual([]);
    expect(state.lastPingAtMs).toBeNull();
    expect(state.maxConcurrentPings).toBe(3);
    expect(state.cooldownMs).toBe(350);
    expect(state.lockDurationMs).toBe(5000);
  });

  it('dispatches an Active Sonar Ping without mutating previous state and enforces the 350ms cooldown', () => {
    const initial = createSonarEngineState();

    const first = triggerSonarPing(initial, {
      originX: 0.42,
      originY: 0.65,
      depthMeters: 1650,
      nowMs: 1000,
    });

    expect(first.dispatched).toBe(true);
    expect(first.ping).not.toBeNull();
    expect(first.ping).toMatchObject({
      originX: 0.42,
      originY: 0.65,
      depthMeters: 1650,
      startedAtMs: 1000,
      progress: 0,
      radiusNormalized: 0,
    });
    expect(first.state.pings).toHaveLength(1);
    expect(first.state.lastPingAtMs).toBe(1000);
    // Input state remains unmutated
    expect(initial.pings).toHaveLength(0);
    expect(initial.lastPingAtMs).toBeNull();

    // Within 350ms cooldown -> rejected
    const tooSoon = triggerSonarPing(first.state, {
      originX: 0.5,
      originY: 0.5,
      depthMeters: 1650,
      nowMs: 1349,
    });
    expect(tooSoon.dispatched).toBe(false);
    expect(tooSoon.ping).toBeNull();
    expect(tooSoon.state).toBe(first.state);

    // At exactly 350ms -> accepted
    const afterCooldown = triggerSonarPing(first.state, {
      originX: 0.5,
      originY: 0.5,
      depthMeters: 1650,
      nowMs: 1350,
    });
    expect(afterCooldown.dispatched).toBe(true);
    expect(afterCooldown.state.pings).toHaveLength(2);
    expect(afterCooldown.state.lastPingAtMs).toBe(1350);
  });

  it('caps concurrent Active Sonar Pings at 3 until an earlier ping completes', () => {
    let state = createSonarEngineState();

    const p1 = triggerSonarPing(state, { originX: 0.2, originY: 0.2, depthMeters: 800, nowMs: 1000 });
    expect(p1.dispatched).toBe(true);
    state = p1.state;

    const p2 = triggerSonarPing(state, { originX: 0.5, originY: 0.5, depthMeters: 800, nowMs: 1400 });
    expect(p2.dispatched).toBe(true);
    state = p2.state;

    const p3 = triggerSonarPing(state, { originX: 0.8, originY: 0.8, depthMeters: 800, nowMs: 1800 });
    expect(p3.dispatched).toBe(true);
    state = p3.state;
    expect(state.pings).toHaveLength(3);

    // Cooldown passed (1800 -> 2200), but 3 pings are still active
    const p4Blocked = triggerSonarPing(state, { originX: 0.3, originY: 0.7, depthMeters: 800, nowMs: 2200 });
    expect(p4Blocked.dispatched).toBe(false);
    expect(p4Blocked.ping).toBeNull();
    expect(p4Blocked.state.pings).toHaveLength(3);

    // Once ping #1 has elapsed past its durationMs, a new ping is permitted
    const afterFirstExpires = p1.ping!.startedAtMs + p1.ping!.durationMs;
    const p4Allowed = triggerSonarPing(state, {
      originX: 0.3,
      originY: 0.7,
      depthMeters: 800,
      nowMs: Math.max(2200, afterFirstExpires),
    });
    expect(p4Allowed.dispatched).toBe(true);
    expect(p4Allowed.state.pings.length).toBeLessThanOrEqual(3);
  });
});

describe('sonarEngine — wavefront intersection, Telemetry Locks, and lifecycle', () => {
  const anglerfishTarget: SonarTargetDescriptor = {
    contactId: 'humpback-anglerfish',
    kind: 'specimen',
    name: 'Humpback Anglerfish',
    depthMeters: 1650,
    coordinates: "11°22.7'N 142°35.3'E",
    xNormalized: 0.7,
    yNormalized: 0.5,
    hitRadiusNormalized: 0.05,
    inViewport: true,
  };

  const offscreenTarget: SonarTargetDescriptor = {
    contactId: 'deep-tow-sonar-array',
    kind: 'artifact',
    name: 'Lost Deep-Tow Sonar Array',
    depthMeters: 2750,
    coordinates: "11°22.9'N 142°35.0'E",
    xNormalized: 0.35,
    yNormalized: 0.5,
    hitRadiusNormalized: 0.05,
    inViewport: false,
  };

  it('advances ping progress/radius and acquires a 5,000ms Telemetry Lock when wavefront strikes an in-viewport contact', () => {
    const dispatched = triggerSonarPing(createSonarEngineState(), {
      originX: 0.3,
      originY: 0.5,
      depthMeters: 1650,
      nowMs: 1000,
      durationMs: 1000,
      maxRadiusNormalized: 0.8,
    });

    // At 1200ms: progress = 0.2, radius = 0.16 -> distance to anglerfish is 0.40 (far edge 0.35), not yet struck
    const earlyStep = stepSonarState(dispatched.state, {
      nowMs: 1200,
      targets: [anglerfishTarget, offscreenTarget],
      loggedIds: new Set(['humpback-anglerfish']),
    });
    expect(earlyStep.state.pings[0].progress).toBeCloseTo(0.2, 5);
    expect(earlyStep.state.pings[0].radiusNormalized).toBeCloseTo(0.16, 5);
    expect(earlyStep.newlyLocked).toEqual([]);
    expect(earlyStep.state.locks).toEqual([]);

    // At 1500ms: progress = 0.5, radius = 0.40 -> strikes anglerfish (dist 0.40), ignores offscreenTarget
    const hitStep = stepSonarState(earlyStep.state, {
      nowMs: 1500,
      targets: [anglerfishTarget, offscreenTarget],
      loggedIds: new Set(['humpback-anglerfish']),
    });
    expect(hitStep.newlyLocked).toHaveLength(1);
    expect(hitStep.newlyLocked[0]).toMatchObject({
      contactId: 'humpback-anglerfish',
      kind: 'specimen',
      name: 'Humpback Anglerfish',
      depthMeters: 1650,
      coordinates: "11°22.7'N 142°35.3'E",
      xNormalized: 0.7,
      yNormalized: 0.5,
      lockedAtMs: 1500,
      expiresAtMs: 6500,
      isLogged: true,
    });
    expect(hitStep.state.locks).toHaveLength(1);
    expect(hitStep.state.locks[0].contactId).toBe('humpback-anglerfish');
  });

  it('expires finished pings while preserving active Telemetry Locks, then expires stale locks cleanly', () => {
    const dispatched = triggerSonarPing(createSonarEngineState(), {
      originX: 0.5,
      originY: 0.5,
      depthMeters: 1650,
      nowMs: 1000,
      durationMs: 1000,
      maxRadiusNormalized: 0.8,
    });

    // Step straight across the target (swept wavefront catches target at dist 0.20)
    const struck = stepSonarState(dispatched.state, {
      nowMs: 1600,
      targets: [anglerfishTarget],
      loggedIds: [],
    });
    expect(struck.newlyLocked).toHaveLength(1);
    expect(struck.newlyLocked[0].isLogged).toBe(false);
    expect(struck.state.pings).toHaveLength(1);

    // At 2000ms: ping has finished (started 1000 + duration 1000), lock remains active until 6600ms
    const pingExpired = stepSonarState(struck.state, {
      nowMs: 2000,
      targets: [anglerfishTarget],
      loggedIds: ['humpback-anglerfish'],
    });
    expect(pingExpired.state.pings).toHaveLength(0);
    expect(pingExpired.state.locks).toHaveLength(1);
    expect(pingExpired.state.locks[0].isLogged).toBe(true);

    // At 6600ms: lock expires
    const lockExpired = stepSonarState(pingExpired.state, {
      nowMs: 6600,
      targets: [anglerfishTarget],
      loggedIds: ['humpback-anglerfish'],
    });
    expect(lockExpired.state.locks).toHaveLength(0);
  });

  it('refreshes an active lock without emitting duplicate newlyLocked events, and does not lock out-of-range targets', () => {
    const farTarget: SonarTargetDescriptor = {
      ...anglerfishTarget,
      contactId: 'giant-squid',
      name: 'Giant Squid',
      xNormalized: 0.95,
      yNormalized: 0.95,
      hitRadiusNormalized: 0.04,
    };

    const dispatched = triggerSonarPing(createSonarEngineState(), {
      originX: 0.5,
      originY: 0.5,
      depthMeters: 1650,
      nowMs: 1000,
      durationMs: 1000,
      maxRadiusNormalized: 0.4,
    });

    const firstHit = stepSonarState(dispatched.state, {
      nowMs: 1500, // radius = 0.20, hits anglerfish at dist 0.20
      targets: [anglerfishTarget, farTarget],
      loggedIds: [],
    });
    expect(firstHit.newlyLocked).toHaveLength(1);
    expect(firstHit.state.locks[0].expiresAtMs).toBe(6500);

    // Next frame while wavefront still overlaps hitRadius: refreshes expiry, no duplicate newlyLocked
    const stillOverlapping = stepSonarState(firstHit.state, {
      nowMs: 1600, // radius = 0.24, still within [0.15, 0.25]
      targets: [anglerfishTarget, farTarget],
      loggedIds: [],
    });
    expect(stillOverlapping.newlyLocked).toEqual([]);
    expect(stillOverlapping.state.locks).toHaveLength(1);
    expect(stillOverlapping.state.locks[0].expiresAtMs).toBe(6600);

    // Full sweep ends at 2000ms: farTarget (dist ~0.636 > maxRadius 0.4 + 0.04) never locked
    const done = stepSonarState(stillOverlapping.state, {
      nowMs: 2000,
      targets: [anglerfishTarget, farTarget],
      loggedIds: [],
    });
    expect(done.state.locks.map((l) => l.contactId)).toEqual(['humpback-anglerfish']);
  });

  it('tracks live viewport coordinates on active locks and emits newlyLocked again after a lock expires', () => {
    const firstPing = triggerSonarPing(createSonarEngineState(), {
      originX: 0.7,
      originY: 0.5,
      depthMeters: 1650,
      nowMs: 1000,
      durationMs: 800,
      maxRadiusNormalized: 0.8,
    });

    const locked = stepSonarState(firstPing.state, {
      nowMs: 1050,
      targets: [anglerfishTarget],
      loggedIds: [],
    });
    expect(locked.newlyLocked).toHaveLength(1);

    // Target scrolls upward slightly while lock is still active
    const scrolledTarget: SonarTargetDescriptor = {
      ...anglerfishTarget,
      yNormalized: 0.42,
    };
    const tracked = stepSonarState(locked.state, {
      nowMs: 2500,
      targets: [scrolledTarget],
      loggedIds: [],
    });
    expect(tracked.state.locks[0].yNormalized).toBe(0.42);

    // After lock expires at 6050ms, a fresh ping re-acquires a brand-new Telemetry Lock
    const secondPing = triggerSonarPing(tracked.state, {
      originX: 0.7,
      originY: 0.42,
      depthMeters: 1650,
      nowMs: 7000,
      durationMs: 800,
      maxRadiusNormalized: 0.8,
    });
    const relocked = stepSonarState(secondPing.state, {
      nowMs: 7050,
      targets: [scrolledTarget],
      loggedIds: [],
    });
    expect(relocked.newlyLocked).toHaveLength(1);
    expect(relocked.newlyLocked[0].lockedAtMs).toBe(7050);
    expect(relocked.newlyLocked[0].expiresAtMs).toBe(12050);
  });

  it('uses isotropic ring distance scaled by sqrt(width * height) on 16:9 widescreen (1440x810) viewports', () => {
    const horizontalTarget: SonarTargetDescriptor = {
      ...anglerfishTarget,
      contactId: 'giant-squid',
      name: 'Giant Squid',
      xNormalized: 0.5,
      yNormalized: 0.5,
      hitRadiusNormalized: 0.02,
      inViewport: true,
    };

    const verticalTarget: SonarTargetDescriptor = {
      ...anglerfishTarget,
      contactId: 'vampire-squid',
      name: 'Vampire Squid',
      xNormalized: 0.2,
      yNormalized: 0.8,
      hitRadiusNormalized: 0.02,
      inViewport: true,
    };

    const dispatched = triggerSonarPing(createSonarEngineState(), {
      originX: 0.2,
      originY: 0.5,
      depthMeters: 1650,
      nowMs: 1000,
      durationMs: 1000,
      maxRadiusNormalized: 1.0,
    });

    // On 1440x810 (pingMetric = sqrt(1440 * 810) = 1080):
    // - verticalTarget at dy=0.30 -> 243 / 1080 = 0.225 (hits when radius >= 0.205)
    // - horizontalTarget at dx=0.30 -> 432 / 1080 = 0.400 (hits when radius >= 0.380)
    const stepVerticalHit = stepSonarState(dispatched.state, {
      nowMs: 1210, // radius = 0.21
      targets: [horizontalTarget, verticalTarget],
      loggedIds: [],
      viewportWidth: 1440,
      viewportHeight: 810,
    });
    expect(stepVerticalHit.newlyLocked.map((lock) => lock.contactId)).toEqual(['vampire-squid']);

    // At radius = 0.32 (past raw UV 0.30, before isotropic 0.38), horizontalTarget is still not struck
    const stepBeforeHorizontal = stepSonarState(stepVerticalHit.state, {
      nowMs: 1320,
      targets: [horizontalTarget, verticalTarget],
      loggedIds: [],
      viewportWidth: 1440,
      viewportHeight: 810,
    });
    expect(stepBeforeHorizontal.newlyLocked).toEqual([]);

    // At radius = 0.39 (isotropic >= 0.38), horizontalTarget locks
    const stepHorizontalHit = stepSonarState(stepBeforeHorizontal.state, {
      nowMs: 1390,
      targets: [horizontalTarget, verticalTarget],
      loggedIds: [],
      viewportWidth: 1440,
      viewportHeight: 810,
    });
    expect(stepHorizontalHit.newlyLocked.map((lock) => lock.contactId)).toEqual(['giant-squid']);
  });
});
