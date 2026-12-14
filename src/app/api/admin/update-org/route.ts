import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { logAuditEvent } from '@/lib/audit-log';

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Ej inloggad' }, { status: 401 });

  const admin = createAdminClient();
  const { data: profile } = await admin.from('profiles').select('is_super_admin, organization_id').eq('id', user.id).single();
  if (!profile?.is_super_admin) return NextResponse.json({ error: 'Ej behörig' }, { status: 403 });

  const { orgId, plan, max_users, max_machines, products } = await req.json();
  if (!orgId) return NextResponse.json({ error: 'orgId saknas' }, { status: 400 });

  // products (FleetOS Verktyg) is only sent once the column exists; left untouched otherwise.
  const update: Record<string, unknown> = { plan, max_users, max_machines };
  if (products !== undefined) {
    const valid = Array.isArray(products) && products.length > 0 && products.every((p) => p === 'uthyrning' || p === 'verktyg');
    if (!valid) return NextResponse.json({ error: 'Ogiltiga produkter' }, { status: 400 });
    update.products = Array.from(new Set(products as string[]));
  }

  const { data: before } = await admin.from('organizations').select('plan, max_users, max_machines').eq('id', orgId).single();

  const { error } = await admin
    .from('organizations')
    .update(update)
    .eq('id', orgId);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  logAuditEvent(admin, {
    organizationId: orgId,
    actorUserId: user.id,
    actorOrganizationId: profile.organization_id,
    action: 'admin.update_org',
    targetTable: 'organizations',
    targetId: orgId,
    metadata: { before, after: update },
  });

  return NextResponse.json({ ok: true });
}
