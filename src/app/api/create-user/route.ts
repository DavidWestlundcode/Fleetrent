import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { NextResponse, type NextRequest } from 'next/server';
import { LIMITS } from '@/lib/rate-limit';
import { logAuditEvent } from '@/lib/audit-log';

export async function POST(request: NextRequest) {
  try {
    const { email, password, fullName } = await request.json();
    if (!email || !password) return NextResponse.json({ error: 'E-post och lösenord krävs' }, { status: 400 });
    if (password.length < 8) return NextResponse.json({ error: 'Lösenordet måste vara minst 8 tecken' }, { status: 400 });

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Ej inloggad' }, { status: 401 });

    if (!await LIMITS.userAdmin(user.id)) {
      return NextResponse.json({ error: 'För många förfrågningar. Försök igen om en minut.' }, { status: 429 });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('organization_id, role')
      .eq('id', user.id)
      .single();

    if (!profile?.organization_id) return NextResponse.json({ error: 'Ingen organisation' }, { status: 400 });
    if (profile.role !== 'admin') return NextResponse.json({ error: 'Endast admins kan skapa användare' }, { status: 403 });

    const admin = createAdminClient();

    const { data: org } = await admin.from('organizations').select('max_users').eq('id', profile.organization_id).single();
    const maxUsers = (org?.max_users as number | null) ?? 5;
    // A company with only FleetOS Verktyg has no sales staff: new accounts start as
    // technicians, the least access there. Read on its own so a failure keeps 'saljare'.
    const { data: orgProducts } = await admin.from('organizations').select('products').eq('id', profile.organization_id).maybeSingle();
    const productList = orgProducts?.products as string[] | null | undefined;
    const newRole = productList?.length && !productList.includes('uthyrning') ? 'tekniker' : 'saljare';
    const { count: memberCount } = await admin
      .from('organization_members')
      .select('user_id', { count: 'exact', head: true })
      .eq('organization_id', profile.organization_id);
    if ((memberCount ?? 0) >= maxUsers) {
      return NextResponse.json({ error: `Ni har nått gränsen på ${maxUsers} användare för er plan. Kontakta oss för att utöka er plan.` }, { status: 403 });
    }

    // Create user with confirmed email — no invite mail needed
    const { data: newUser, error: createError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { organization_id: profile.organization_id, full_name: fullName || '' },
    });

    if (createError) {
      const msg = createError.message.includes('already registered')
        ? 'En användare med den e-postadressen finns redan'
        : createError.message;
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    // Create profile record
    await admin.from('profiles').upsert({
      id: newUser.user.id,
      organization_id: profile.organization_id,
      full_name: fullName || '',
      role: newRole,
    });

    // Defensive — the handle_new_user trigger already grants membership from
    // the metadata above, this just makes the route correct on its own too.
    const { error: memberErr } = await admin.from('organization_members')
      .upsert({ user_id: newUser.user.id, organization_id: profile.organization_id }, { onConflict: 'user_id,organization_id', ignoreDuplicates: true });
    if (memberErr) console.error('[create-user] Failed to insert organization_members row:', memberErr.message);

    logAuditEvent(admin, {
      organizationId: profile.organization_id,
      actorUserId: user.id,
      action: 'user.create',
      targetTable: 'profiles',
      targetId: newUser.user.id,
      metadata: { email, fullName: fullName || '' },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Okänt fel';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
