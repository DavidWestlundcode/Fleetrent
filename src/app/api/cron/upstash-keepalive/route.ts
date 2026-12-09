import { NextResponse, type NextRequest } from 'next/server';
import { keepUpstashAlive } from '@/lib/rate-limit';

// Cron-triggered daily — Vercel sends Authorization: Bearer <CRON_SECRET>. Writes one key so
// Upstash never sees 14 idle days and archives the free database (see keepUpstashAlive).
export async function GET(request: NextRequest) {
  const auth = request.headers.get('authorization') ?? '';
  const secret = auth.startsWith('Bearer ') ? auth.slice(7) : auth;
  if (!process.env.CRON_SECRET || secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const result = await keepUpstashAlive();
  if (!result.ok) console.error('[upstash-keepalive]', result.detail);
  return NextResponse.json(result, { status: result.ok ? 200 : 503 });
}
