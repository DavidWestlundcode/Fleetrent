import type { NextRequest } from 'next/server';
import { Redis } from '@upstash/redis';

// Lazy-initialized — only created on first rateLimit() call, not at build time.
let _redis: Redis | null | undefined;

// Vercel stores a pasted value exactly as given, so a copy of Upstash's .env line can arrive wrapped
// in quotes or with stray whitespace. Accept that instead of silently falling back to memory.
function envValue(name: string): string | undefined {
  return process.env[name]?.trim().replace(/^(["'])(.*)\1$/, '$2').trim() || undefined;
}

function getRedis(): Redis | null {
  if (_redis !== undefined) return _redis;
  const url = envValue('UPSTASH_REDIS_REST_URL');
  const token = envValue('UPSTASH_REDIS_REST_TOKEN');
  if (url?.startsWith('https://') && token) {
    // Fail fast: a slow or unreachable Upstash must not hold up the request it guards. The
    // client's default is 5 retries with exponential backoff, about 4 s before it gives up.
    _redis = new Redis({
      url,
      token,
      retry: { retries: 1, backoff: () => 100 },
      signal: () => AbortSignal.timeout(1500),
    });
  } else {
    if (url || token) {
      console.warn('[rate-limit] UPSTASH_REDIS_REST_URL/TOKEN are set but unusable (both are needed and the URL must start with https://), limits stay in memory');
    }
    _redis = null;
  }
  return _redis;
}

// In-memory fallback (dev / missing env vars / Upstash unreachable)
const memStore = new Map<string, { count: number; resetAt: number }>();

export async function rateLimit(key: string, maxRequests: number, windowMs: number): Promise<boolean> {
  const redis = getRedis();
  if (redis) {
    try {
      const windowKey = `rl:${key}:${Math.floor(Date.now() / windowMs)}`;
      const count = await redis.incr(windowKey);
      if (count === 1) {
        await redis.pexpire(windowKey, windowMs);
      }
      return count <= maxRequests;
    } catch (err) {
      // Upstash down, archived or misconfigured: the limiter must never take a feature down
      // (Fortnox, Zigned, user admin…). Count in this instance's memory instead.
      console.error('[rate-limit] Upstash unreachable, using in-memory limit:', err instanceof Error ? err.message : err);
    }
  }

  // In-memory fallback
  const now = Date.now();
  const record = memStore.get(key);
  if (!record || now > record.resetAt) {
    memStore.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (record.count >= maxRequests) return false;
  record.count++;
  return true;
}

/**
 * Upstash archives a free database after 14 days without a single command, and the limiter only
 * touches it when a limited action runs (Fortnox, Zigned, AI…), which can be rare. A daily cron
 * (/api/cron/upstash-keepalive) calls this to write one key so the database stays active.
 */
export async function keepUpstashAlive(): Promise<{ ok: boolean; detail: string }> {
  const redis = getRedis();
  if (!redis) return { ok: false, detail: 'UPSTASH_REDIS_REST_URL/TOKEN missing or not an https:// URL' };
  try {
    await redis.set('fleetos:keepalive', new Date().toISOString());
    return { ok: true, detail: 'ok' };
  } catch (err) {
    return { ok: false, detail: err instanceof Error ? err.message : String(err) };
  }
}

export function getClientIp(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ??
    req.headers.get('x-real-ip') ??
    'unknown'
  );
}

// Pre-built limiters for common patterns
export const LIMITS = {
  // Expensive AI calls — 10 per minute per user
  ai: (userId: string) => rateLimit(`ai:${userId}`, 10, 60_000),
  // Lead/contact form — 5 per 10 min per IP
  lead: (ip: string) => rateLimit(`lead:${ip}`, 5, 600_000),
  // Fortnox/Zigned integration actions — 20 per minute per user
  integration: (userId: string) => rateLimit(`integration:${userId}`, 20, 60_000),
  // PDF generation — 5 per minute per user (CPU intensive)
  pdf: (userId: string) => rateLimit(`pdf:${userId}`, 5, 60_000),
  // User admin actions (create/invite user) — 10 per minute per user
  userAdmin: (userId: string) => rateLimit(`userAdmin:${userId}`, 10, 60_000),
  // Switch active organization — 15 per minute per user
  switchOrg: (userId: string) => rateLimit(`switchOrg:${userId}`, 15, 60_000),
  // Explaining a QR scan that found no machine — 30 per minute per user
  machineLookup: (userId: string) => rateLimit(`machineLookup:${userId}`, 30, 60_000),
  // Sync operations — 5 per 5 minutes per user
  sync: (userId: string) => rateLimit(`sync:${userId}`, 5, 300_000),
  // Generic authenticated mutation — 60 per minute per user
  mutation: (userId: string) => rateLimit(`mutation:${userId}`, 60, 60_000),
  // Webhook endpoints — 100 per minute per IP
  webhook: (ip: string) => rateLimit(`webhook:${ip}`, 100, 60_000),
  // Bug reports — 5 per 10 min per user
  bugReport: (userId: string) => rateLimit(`bugreport:${userId}`, 5, 600_000),
};
