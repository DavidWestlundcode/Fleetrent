import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { NextResponse, type NextRequest } from 'next/server';
import { rateLimit } from '@/lib/rate-limit';
import { logAuditEvent } from '@/lib/audit-log';
import { FORRAD_DEFAULTS, PERMISSION_KEYS, forradRules, type Permission } from '@/lib/verktyg/roles';

// FleetOS Verktyg: what Förråd may do in the caller's own company.
//   PATCH { changes: { personal: false, … } } → change some choices
//   PATCH { reset: true }                     → back to the defaults
// Admins only. The table has no write policy, so this route is the only way to change it.

export async function PATCH(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Ej inloggad' }, { status: 401 });
    if (!await rateLimit(`verktyg-behorigheter:${user.id}`, 40, 60_000)) {
      return NextResponse.json({ error: 'För många ändringar på kort tid. Försök igen om en minut.' }, { status: 429 });
    }
    const { data: profile } = await supabase
      .from('profiles').select('organization_id, role, is_super_admin').eq('id', user.id).single();
    const orgId = profile?.organization_id as string | undefined;
    if (!orgId) return NextResponse.json({ error: 'Ingen organisation' }, { status: 400 });
    if (profile?.role !== 'admin' && !profile?.is_super_admin) {
      return NextResponse.json({ error: 'Bara admins kan ändra vad förrådet får göra.' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const changes = body.changes && typeof body.changes === 'object' ? (body.changes as Record<string, unknown>) : {};
    const keys = Object.keys(changes);
    if (!body.reset && !keys.length) return NextResponse.json({ error: 'Inget att ändra' }, { status: 400 });
    if (keys.some((k) => !PERMISSION_KEYS.includes(k as Permission) || typeof changes[k] !== 'boolean')) {
      return NextResponse.json({ error: 'Okänd behörighet' }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: row, error: readErr } = await admin
      .from('tool_role_permissions').select('forrad').eq('organization_id', orgId).maybeSingle();
    if (readErr) {
      if (readErr.code === '42P01' || readErr.code === 'PGRST205') {
        return NextResponse.json({ error: 'Databasen är inte uppdaterad än. Kör supabase/verktyg_forrad_behorigheter_migration.sql.' }, { status: 503 });
      }
      throw readErr;
    }

    const before = forradRules(row?.forrad);
    const after = body.reset ? { ...FORRAD_DEFAULTS } : { ...before, ...(changes as Partial<typeof before>) };
    // Only what differs from the defaults is stored, so a new default reaches everyone who never chose.
    const stored = Object.fromEntries(PERMISSION_KEYS.filter((k) => after[k] !== FORRAD_DEFAULTS[k]).map((k) => [k, after[k]]));
    const { error } = await admin.from('tool_role_permissions').upsert({
      organization_id: orgId, forrad: stored, updated_by: user.id, updated_at: new Date().toISOString(),
    });
    if (error) throw error;

    logAuditEvent(admin, {
      organizationId: orgId, actorUserId: user.id, action: 'verktyg.forrad_permissions',
      targetTable: 'tool_role_permissions', targetId: orgId, metadata: { before, after },
    });
    return NextResponse.json({ success: true, forrad: after });
  } catch (err) {
    console.error('[verktyg/behorigheter]', err);
    return NextResponse.json({ error: 'Kunde inte spara. Försök igen.' }, { status: 500 });
  }
}
