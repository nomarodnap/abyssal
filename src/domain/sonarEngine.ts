import type {
  ActiveSonarPing,
  SonarContactId,
  SonarEngineState,
  SonarTargetDescriptor,
  TelemetryLock,
} from './types';

export const DEFAULT_MAX_CONCURRENT_PINGS = 3;
export const DEFAULT_PING_COOLDOWN_MS = 350;
export const DEFAULT_LOCK_DURATION_MS = 5000;
export const DEFAULT_PING_DURATION_MS = 1600;
export const DEFAULT_PING_MAX_RADIUS_NORMALIZED = 1.0;
export const DEFAULT_TARGET_HIT_RADIUS_NORMALIZED = 0.06;

export interface SonarEngineOptions {
  readonly maxConcurrentPings?: number;
  readonly cooldownMs?: number;
  readonly lockDurationMs?: number;
}

export interface TriggerSonarPingInput {
  readonly originX: number;
  readonly originY: number;
  readonly depthMeters: number;
  readonly nowMs: number;
  readonly durationMs?: number;
  readonly maxRadiusNormalized?: number;
}

export interface TriggerSonarPingResult {
  readonly state: SonarEngineState;
  readonly dispatched: boolean;
  readonly ping: ActiveSonarPing | null;
}

export interface StepSonarStateInput {
  readonly nowMs: number;
  readonly targets: readonly SonarTargetDescriptor[];
  readonly loggedIds?: ReadonlySet<SonarContactId> | readonly SonarContactId[];
  readonly viewportWidth?: number;
  readonly viewportHeight?: number;
}

export interface StepSonarStateResult {
  readonly state: SonarEngineState;
  readonly newlyLocked: readonly TelemetryLock[];
}

let pingSequence = 0;

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function createSonarEngineState(options?: SonarEngineOptions): SonarEngineState {
  return {
    pings: [],
    locks: [],
    lastPingAtMs: null,
    maxConcurrentPings: options?.maxConcurrentPings ?? DEFAULT_MAX_CONCURRENT_PINGS,
    cooldownMs: options?.cooldownMs ?? DEFAULT_PING_COOLDOWN_MS,
    lockDurationMs: options?.lockDurationMs ?? DEFAULT_LOCK_DURATION_MS,
  };
}

export function triggerSonarPing(
  state: SonarEngineState,
  input: TriggerSonarPingInput,
): TriggerSonarPingResult {
  const { nowMs } = input;

  if (state.lastPingAtMs !== null && nowMs - state.lastPingAtMs < state.cooldownMs) {
    return { state, dispatched: false, ping: null };
  }

  const activePings = state.pings.filter(
    (existing) => existing.startedAtMs + existing.durationMs > nowMs,
  );

  if (activePings.length >= state.maxConcurrentPings) {
    return { state, dispatched: false, ping: null };
  }

  pingSequence += 1;
  const ping: ActiveSonarPing = {
    id: `sonar-ping-${nowMs}-${pingSequence}`,
    originX: clamp(input.originX, 0, 1),
    originY: clamp(input.originY, 0, 1),
    depthMeters: clamp(input.depthMeters, 0, 11000),
    startedAtMs: nowMs,
    durationMs: input.durationMs ?? DEFAULT_PING_DURATION_MS,
    progress: 0,
    radiusNormalized: 0,
    maxRadiusNormalized: input.maxRadiusNormalized ?? DEFAULT_PING_MAX_RADIUS_NORMALIZED,
  };

  return {
    state: {
      ...state,
      pings: [...activePings, ping],
      lastPingAtMs: nowMs,
    },
    dispatched: true,
    ping,
  };
}

function toLoggedSet(
  loggedIds?: ReadonlySet<SonarContactId> | readonly SonarContactId[],
): ReadonlySet<SonarContactId> {
  if (!loggedIds) return new Set<SonarContactId>();
  if (loggedIds instanceof Set) return loggedIds;
  return new Set<SonarContactId>(loggedIds);
}

export function stepSonarState(
  state: SonarEngineState,
  input: StepSonarStateInput,
): StepSonarStateResult {
  if (state.pings.length === 0 && state.locks.length === 0) {
    return { state, newlyLocked: [] };
  }

  const { nowMs, targets, viewportWidth, viewportHeight } = input;
  const loggedSet = toLoggedSet(input.loggedIds);
  const useIsotropicMetric =
    viewportWidth !== undefined &&
    viewportHeight !== undefined &&
    Number.isFinite(viewportWidth) &&
    Number.isFinite(viewportHeight) &&
    viewportWidth > 0 &&
    viewportHeight > 0;
  const pingMetric = useIsotropicMetric ? Math.sqrt(viewportWidth * viewportHeight) : 1;

  const visibleTargetsById = new Map<SonarContactId, SonarTargetDescriptor>();
  const visibleTargets: SonarTargetDescriptor[] = [];
  for (const target of targets) {
    if (target.inViewport) {
      visibleTargets.push(target);
      visibleTargetsById.set(target.contactId, target);
    }
  }

  // Retain unexpired locks, synchronizing logged badge state and live screen-space coordinates.
  const preExistingLockIds = new Set<SonarContactId>();
  const locksById = new Map<SonarContactId, TelemetryLock>();

  for (const existing of state.locks) {
    if (existing.expiresAtMs > nowMs) {
      preExistingLockIds.add(existing.contactId);
      const liveTarget = visibleTargetsById.get(existing.contactId);
      locksById.set(existing.contactId, {
        ...existing,
        xNormalized: liveTarget ? liveTarget.xNormalized : existing.xNormalized,
        yNormalized: liveTarget ? liveTarget.yNormalized : existing.yNormalized,
        isLogged: loggedSet.has(existing.contactId),
      });
    }
  }

  const nextPings: ActiveSonarPing[] = [];
  const newlyLockedIds = new Set<SonarContactId>();
  const newlyLocked: TelemetryLock[] = [];

  for (const ping of state.pings) {
    const pingEndMs = ping.startedAtMs + ping.durationMs;
    const elapsedMs = Math.max(0, nowMs - ping.startedAtMs);
    const rawProgress = ping.durationMs > 0 ? elapsedMs / ping.durationMs : 1;
    const nextProgress = clamp(rawProgress, 0, 1);
    const prevRadius = ping.radiusNormalized;
    const nextRadius = nextProgress * ping.maxRadiusNormalized;
    const hitTimeMs = Math.min(nowMs, pingEndMs);
    const hitExpiresAtMs = hitTimeMs + state.lockDurationMs;

    if (hitExpiresAtMs > nowMs) {
      for (const target of visibleTargets) {
        const dx = target.xNormalized - ping.originX;
        const dy = target.yNormalized - ping.originY;
        const distance = useIsotropicMetric
          ? Math.hypot(dx * viewportWidth, dy * viewportHeight) / pingMetric
          : Math.hypot(dx, dy);
        const hitRadius = target.hitRadiusNormalized ?? DEFAULT_TARGET_HIT_RADIUS_NORMALIZED;

        if (nextRadius >= distance - hitRadius && prevRadius <= distance + hitRadius) {
          const existingLock = locksById.get(target.contactId);
          const lockedAtMs = existingLock
            ? Math.max(existingLock.lockedAtMs, hitTimeMs)
            : hitTimeMs;
          const expiresAtMs = existingLock
            ? Math.max(existingLock.expiresAtMs, hitExpiresAtMs)
            : hitExpiresAtMs;

          const lock: TelemetryLock = {
            contactId: target.contactId,
            kind: target.kind,
            name: target.name,
            depthMeters: target.depthMeters,
            coordinates: target.coordinates,
            xNormalized: target.xNormalized,
            yNormalized: target.yNormalized,
            lockedAtMs,
            expiresAtMs,
            isLogged: loggedSet.has(target.contactId),
          };

          locksById.set(target.contactId, lock);

          if (!preExistingLockIds.has(target.contactId) && !newlyLockedIds.has(target.contactId)) {
            newlyLockedIds.add(target.contactId);
            newlyLocked.push(lock);
          }
        }
      }
    }

    if (rawProgress < 1) {
      nextPings.push({
        ...ping,
        progress: nextProgress,
        radiusNormalized: nextRadius,
      });
    }
  }

  return {
    state: {
      ...state,
      pings: nextPings,
      locks: Array.from(locksById.values()),
    },
    newlyLocked,
  };
}
