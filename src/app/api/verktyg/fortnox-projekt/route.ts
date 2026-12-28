import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { NextResponse } from 'next/server';
import { callerMay } from '@/lib/verktyg/roles-server';
import { LIMITS } from '@/lib/rate-limit';
import { logAuditEvent } from '@/lib/audit-log';
import { FORTNOX_API, getFortnoxToken } from '@/lib/fortnox';

// FleetOS Verktyg: fetches the projects in the organization's Fortnox and adds the ones
// the tool register doesn't have yet, matched on project number. So the project numbers
// technicians pick when they take out a tool are the same as in the accounting.
//
// It only adds and fills in missing names. It never deactivates or renames a project here:
// a project that is completed in Fortnox is reported, and förrådet decides.
// Writes go through the user's own client, so RLS (verktyg_far) still applies.

type FortnoxProject = {
  ProjectNumber?: string;
  Description?: string;
  Status?: string;
};

const MAX_PAGES = 10;

export async function POST() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Ej inloggad' }, { status: 401 });

    if (!await LIMITS.integration(user.id)) {
      return NextResponse.json({ error: 'För många förfrågningar. Försök igen om en minut.' }, { status: 429 });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('organization_id, role, is_super_admin')
      .eq('id', user.id)
      .single();
    const orgId = profile?.organization_id as string | undefined;
    if (!orgId) return NextResponse.json({ error: 'Ingen organisation' }, { status: 400 });
    if (!await callerMay(supabase, profile, 'projekt')) {
      return NextResponse.json({ error: 'Du har inte behörighet att lägga upp projekt.' }, { status: 403 });
    }

    const token = await getFortnoxToken(orgId);
    if (!token) return NextResponse.json({ error: 'Fortnox är inte anslutet. Anslut Fortnox först.' }, { status: 400 });

    const remote: FortnoxProject[] = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const res = await fetch(`${FORTNOX_API}/projects?limit=500&page=${page}`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        cache: 'no-store',
      });
      if (res.status === 401 || res.status === 403) {
        return NextResponse.json({
          error: 'Fortnox-kopplingen saknar behörighet till projekt. Koppla bort Fortnox och anslut igen.',
        }, { status: 400 });
      }
      if (!res.ok) {
        console.error('[fortnox-projekt] Fortnox svarade', res.status, (await res.text()).slice(0, 300));
        return NextResponse.json({ error: 'Kunde inte hämta projekt från Fortnox. Försök igen senare.' }, { status: 502 });
      }
      const body = await res.json() as { Projects?: FortnoxProject[]; MetaInformation?: { '@TotalPages'?: number } };
      remote.push(...(body.Projects ?? []));
      if (page >= (body.MetaInformation?.['@TotalPages'] ?? 1)) break;
    }

    const { data: existingRows, error: readErr } = await supabase
      .from('tool_projects')
      .select('id, code, name, active')
      .eq('organization_id', orgId);
    if (readErr) return NextResponse.json({ error: 'Kunde inte läsa projekten i FleetOS.' }, { status: 500 });

    const key = (code: string) => code.trim().toLowerCase();
    const existing = new Map((existingRows ?? []).map((r) => [key(r.code as string), r]));

    const toInsert: { organization_id: string; code: string; name: string; active: boolean }[] = [];
    const toName: { id: string; name: string }[] = [];
    let completedActive = 0;
    const seen = new Set<string>();

    for (const p of remote) {
      const code = (p.ProjectNumber ?? '').trim();
      if (!code || seen.has(key(code))) continue;
      seen.add(key(code));
      const name = (p.Description ?? '').trim().slice(0, 200);
      const completed = p.Status === 'COMPLETED';
      const mine = existing.get(key(code));
      if (!mine) {
        if (!completed) toInsert.push({ organization_id: orgId, code: code.slice(0, 40), name, active: true });
        continue;
      }
      if (!(mine.name as string)?.trim() && name) toName.push({ id: mine.id as string, name });
      if (completed && mine.active) completedActive++;
    }

    for (let i = 0; i < toInsert.length; i += 500) {
      const { error } = await supabase.from('tool_projects').insert(toInsert.slice(i, i + 500));
      if (error) {
        console.error('[fortnox-projekt] insert', error.message);
        return NextResponse.json({ error: 'Kunde inte spara projekten. Kontrollera att du har behörighet.' }, { status: 500 });
      }
    }
    for (const n of toName) {
      await supabase.from('tool_projects').update({ name: n.name }).eq('id', n.id).eq('organization_id', orgId);
    }

    logAuditEvent(createAdminClient(), {
      organizationId: orgId,
      actorUserId: user.id,
      action: 'verktyg.fortnox_projects_imported',
      targetTable: 'tool_projects',
      metadata: { added: toInsert.length, named: toName.length, fortnoxTotal: remote.length },
    });

    return NextResponse.json({
      fortnoxTotal: remote.length,
      added: toInsert.length,
      named: toName.length,
      completedActive,
    });
  } catch (e) {
    console.error('[fortnox-projekt]', e);
    return NextResponse.json({ error: 'Något gick fel. Försök igen.' }, { status: 500 });
  }
}
