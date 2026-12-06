import { NextResponse, type NextRequest } from 'next/server';
import { Redis } from '@upstash/redis';
import { rateLimit, getClientIp } from '@/lib/rate-limit';
import { validateEventInput, type DemoEvent } from '@/lib/demo-verktyg/data';

// Shared state for the FleetOS Verktyg demo: only the events added while someone clicks around.
// The generated starting history lives in the client, so the list here stays small. It is
// kept in Redis so a phone that scans a label and the laptop showing the management view see
// the same thing. Without Redis (local dev) it falls back to this server process's memory.

const KEY = 'demo:verktyg:strandcon:events';
const MAX_EVENTS = 400;
const TTL_SECONDS = 60 * 60 * 24 * 60;

let _redis: Redis | null | undefined;
function getRedis(): Redis | null {
  if (_redis !== undefined) return _redis;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  _redis = url?.startsWith('https://') && token ? new Redis({ url, token }) : null;
  return _redis;
}

let memEvents: DemoEvent[] = [];

const noStore = { 'Cache-Control': 'no-store' };

function parse(raw: unknown): DemoEvent | null {
  try {
    const e = (typeof raw === 'string' ? JSON.parse(raw) : raw) as DemoEvent;
    return e && typeof e.id === 'string' && typeof e.ts === 'number' ? e : null;
  } catch {
    return null;
  }
}

export async function GET() {
  const redis = getRedis();
  if (!redis) return NextResponse.json({ events: memEvents, shared: false }, { headers: noStore });
  try {
    const raw = await redis.lrange(KEY, 0, -1);
    const events = raw.map(parse).filter((e): e is DemoEvent => e !== null);
    return NextResponse.json({ events, shared: true }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: 'Kunde inte läsa demodata' }, { status: 503, headers: noStore });
  }
}

export async function POST(request: NextRequest) {
  if (!(await rateLimit(`demo-verktyg:${getClientIp(request)}`, 40, 60_000))) {
    return NextResponse.json({ error: 'För många registreringar. Vänta en stund.' }, { status: 429 });
  }
  const input = validateEventInput(await request.json().catch(() => null));
  if (!input) return NextResponse.json({ error: 'Ogiltig registrering' }, { status: 400 });

  const event: DemoEvent = { ...input, id: crypto.randomUUID(), ts: Date.now(), live: true };
  const redis = getRedis();
  if (redis) {
    try {
      await redis.rpush(KEY, JSON.stringify(event));
      await redis.ltrim(KEY, -MAX_EVENTS, -1);
      await redis.expire(KEY, TTL_SECONDS);
    } catch {
      return NextResponse.json({ error: 'Kunde inte spara' }, { status: 503 });
    }
  } else {
    memEvents = [...memEvents, event].slice(-MAX_EVENTS);
  }
  return NextResponse.json({ event }, { headers: noStore });
}

/** Resets the demo to its starting history. */
export async function DELETE(request: NextRequest) {
  if (!(await rateLimit(`demo-verktyg-reset:${getClientIp(request)}`, 10, 60_000))) {
    return NextResponse.json({ error: 'För många försök' }, { status: 429 });
  }
  const redis = getRedis();
  if (redis) {
    try {
      await redis.del(KEY);
    } catch {
      return NextResponse.json({ error: 'Kunde inte återställa' }, { status: 503 });
    }
  } else {
    memEvents = [];
  }
  return NextResponse.json({ ok: true }, { headers: noStore });
}
