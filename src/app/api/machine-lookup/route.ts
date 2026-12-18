import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { LIMITS } from '@/lib/rate-limit';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Org = { id: string; name: string };

// Explains a QR scan that found no machine. The QR page only searches the machines of the
// caller's ACTIVE organization (that's all the store loads), so "not found" can mean the label
// belongs to another org the caller is a member of, or that the machine was deleted. Only the
// active org and orgs the caller's own membership rows prove they belong to are ever named: a
// machine in a foreign org answers "missing", exactly like a deleted one, so this can't be used
// to probe whether an id exists elsewhere.
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Ej inloggad' }, { status: 401 });

    if (!await LIMITS.machineLookup(user.id)) {
      return NextResponse.json({ error: 'För många förfrågningar. Försök igen om en minut.' }, { status: 429 });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('organization_id')
      .eq('id', user.id)
      .single();
    const activeOrgId = (profile?.organization_id as string | null) ?? null;

    // organizations' RLS lets the caller read exactly their active org — no service role needed.
    let activeOrg: Org | null = null;
    if (activeOrgId) {
      const { data } = await supabase.from('organizations').select('id, name').eq('id', activeOrgId).maybeSingle();
      activeOrg = (data as Org | null) ?? null;
    }

    const id = request.nextUrl.searchParams.get('id') ?? '';
    if (!UUID_RE.test(id)) {
      return NextResponse.json({ status: 'invalid', activeOrg });
    }

    // machines' RLS only shows the active org, so finding which org owns the id takes the
    // service role. Nothing about the row is returned unless the membership check below passes.
    const admin = createAdminClient();
    const { data: machine, error: machineErr } = await admin
      .from('machines')
      .select('organization_id')
      .eq('id', id)
      .maybeSingle();
    if (machineErr) throw machineErr;

    if (!machine) return NextResponse.json({ status: 'missing', activeOrg });

    const ownerOrgId = machine.organization_id as string;

    // In the active org after all: the page's data was loaded before the machine existed, or
    // the load failed. A reload fixes it.
    if (ownerOrgId === activeOrgId) {
      return NextResponse.json({ status: 'in_active_org', activeOrg });
    }

    // Runs under real RLS ("user_id = auth.uid() OR ..."), on the caller's own client.
    const { data: membership } = await supabase
      .from('organization_members')
      .select('organization_id')
      .eq('user_id', user.id)
      .eq('organization_id', ownerOrgId)
      .maybeSingle();
    if (!membership) return NextResponse.json({ status: 'missing', activeOrg });

    const { data: ownerOrg } = await admin
      .from('organizations')
      .select('id, name')
      .eq('id', ownerOrgId)
      .single();
    if (!ownerOrg) return NextResponse.json({ status: 'missing', activeOrg });

    return NextResponse.json({ status: 'other_org', activeOrg, machineOrg: ownerOrg as Org });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Okänt fel';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
