import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { NextResponse, type NextRequest } from 'next/server';
import { Resend } from 'resend';
import { rateLimit } from '@/lib/rate-limit';

// FleetOS Verktyg: emails the reorder notice for consumables that just reached
// their reorder level. The client calls this with the ids the withdrawal RPC
// flagged; the server re-checks every article itself, so a client can never
// make it send anything for articles that are not actually low.
//
// Each article is "claimed" with UPDATE … WHERE notified_at IS NULL, so two
// withdrawals at the same moment send one mail.
// A refill above the level resets notified_at (forbrukning_saldo).

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fmt(n: number) {
  return Number.isInteger(n) ? String(n) : n.toLocaleString('sv-SE', { maximumFractionDigits: 2 });
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Ej inloggad' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const ids = Array.isArray(body.ids) ? (body.ids as unknown[]).filter((v): v is string => typeof v === 'string' && UUID_RE.test(v)).slice(0, 50) : [];
    if (!ids.length) return NextResponse.json({ sent: 0 });

    const { data: profile } = await supabase.from('profiles').select('organization_id').eq('id', user.id).single();
    const orgId = profile?.organization_id as string | undefined;
    if (!orgId) return NextResponse.json({ error: 'Ingen organisation' }, { status: 400 });

    if (!await rateLimit(`verktyg-reorder:${orgId}`, 20, 60_000)) {
      return NextResponse.json({ error: 'För många förfrågningar' }, { status: 429 });
    }

    const admin = createAdminClient();
    const [{ data: settings }, { data: org }] = await Promise.all([
      admin.from('tool_settings').select('reorder_emails').eq('organization_id', orgId).maybeSingle(),
      admin.from('organizations').select('name').eq('id', orgId).single(),
    ]);
    const to = ((settings?.reorder_emails as string[] | undefined) ?? []).filter(Boolean).slice(0, 10);
    // Nobody to mail: leave the articles unclaimed. The bell and the overview still show them.
    if (!to.length) return NextResponse.json({ sent: 0, reason: 'no-recipients' });

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) return NextResponse.json({ sent: 0, reason: 'no-mailer' });

    // Re-check: only articles that really are at or under their level and not
    // yet notified. PostgREST can't compare two columns, so filter here…
    const { data: candidates, error } = await admin
      .from('consumables')
      .select('id, stock, reorder_level')
      .eq('organization_id', orgId)
      .in('id', ids)
      .is('notified_at', null)
      .is('archived_at', null)
      .gt('reorder_level', 0);
    if (error) throw error;
    const lowIds = (candidates ?? []).filter((c) => Number(c.stock) <= Number(c.reorder_level)).map((c) => c.id as string);
    if (!lowIds.length) return NextResponse.json({ sent: 0 });

    // …then claim them. Only the request that flips notified_at gets the rows back.
    const { data: claimed, error: claimErr } = await admin
      .from('consumables')
      .update({ notified_at: new Date().toISOString() })
      .in('id', lowIds)
      .is('notified_at', null)
      .select('id, name, article_number, unit, stock, reorder_level, supplier');
    if (claimErr) throw claimErr;
    const rows = claimed ?? [];
    if (!rows.length) return NextResponse.json({ sent: 0 });

    const orgName = (org?.name as string) || 'Verktygsregistret';
    const origin = request.nextUrl.origin;
    const lines = rows.map((c) => {
      const art = c.article_number ? ` (art.nr ${c.article_number})` : '';
      const sup = c.supplier ? `, leverantör ${c.supplier}` : '';
      return `• ${c.name}${art}: ${fmt(Number(c.stock))} ${c.unit || 'st'} kvar, gränsen är ${fmt(Number(c.reorder_level))}${sup}`;
    });

    const resend = new Resend(apiKey);
    const { error: mailErr } = await resend.emails.send({
      from: 'FleetOS Verktyg <notiser@fleetos.se>',
      to,
      subject: rows.length === 1
        ? `Dags att beställa: ${rows[0].name}`
        : `Dags att beställa ${rows.length} artiklar`,
      text: [
        `Hej!`,
        '',
        `Följande förbrukningsartiklar hos ${orgName} har nått sin beställningsgräns:`,
        '',
        ...lines,
        '',
        `Se lagret och fyll på här: ${origin}/verktyg/forbrukning`,
        '',
        'Du får mejlet en gång per artikel. När saldot fylls på över gränsen igen nollställs notisen.',
        'Ändra vem som får mejlet under Verktyg → Inställningar.',
      ].join('\n'),
    });

    if (mailErr) {
      console.error('[verktyg/bestallningsnotis] Failed to send:', mailErr);
      // Release the claim so the next withdrawal tries again.
      await admin.from('consumables').update({ notified_at: null }).in('id', rows.map((r) => r.id as string));
      return NextResponse.json({ sent: 0, error: 'Mejlet kunde inte skickas' }, { status: 502 });
    }
    return NextResponse.json({ sent: rows.length });
  } catch (err) {
    console.error('[verktyg/bestallningsnotis]', err);
    return NextResponse.json({ error: 'Något gick fel' }, { status: 500 });
  }
}
