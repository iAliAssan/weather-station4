/**
 * In-memory sliding-window rate limiter.
 *
 * Suitable for a single-instance deployment (Vercel serverless note:
 * each instance keeps its own window — see docs/DEPLOYMENT.md).
 * For multi-instance deployments, swap this module for a Redis-backed
 * implementation without touching the call sites.
 */

interface WindowState {
  timestamps: number[];
}

const windows = new Map<string, WindowState>();

// Periodically purge empty windows to avoid unbounded growth.
let lastSweep = Date.now();
function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, state] of windows) {
    state.timestamps = state.timestamps.filter((t) => now - t < 60_000);
    if (state.timestamps.length === 0) windows.delete(key);
  }
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

/**
 * Check and consume one unit for `key` within a window of
 * `limit` requests per `windowMs`. When `dryRun` is true the
 * counter is only inspected, not incremented.
 */
export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
  dryRun = false
): RateLimitResult {
  const now = Date.now();
  sweep(now);
  const state = windows.get(key) ?? { timestamps: [] };
  state.timestamps = state.timestamps.filter((t) => now - t < windowMs);
  const used = state.timestamps.length;

  if (used >= limit) {
    const oldest = state.timestamps[0] ?? now;
    const retryAfterSec = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000)
    );
    windows.set(key, state);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  if (!dryRun) {
    state.timestamps.push(now);
    windows.set(key, state);
  }
  return { allowed: true, remaining: limit - used - 1, retryAfterSec: 0 };
}

/** Reset a limiter key (used in tests). */
export function resetRateLimits(): void {
  windows.clear();
}
