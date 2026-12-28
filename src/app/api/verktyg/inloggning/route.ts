import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { NextResponse, type NextRequest } from 'next/server';
import { Resend } from 'resend';
import type { SupabaseClient } from '@supabase/supabase-js';
import { LIMITS } from '@/lib/rate-limit';
import { logAuditEvent } from '@/lib/audit-log';
import { NON_ADMIN_ROLES } from '@/lib/verktyg/roles';
import { callerMay } from '@/lib/verktyg/roles-server';

// FleetOS Verktyg: logins for the people in the tool register.
//   POST  { personId, email, role }  → create (or grant) an account and link it to the person
//   POST  { personId, resend: true } → email a new "choose your password" link
//   PATCH { userId, role }           → change a linked account's role
// Admins, and Förråd where the company has chosen that. Förråd can never touch an admin's
// login, make anyone admin, or let in an account that already exists in FleetOS.
// The person row is linked with the service-role client so the
// link can't point at an account outside the organization.

const ROLES = ['tekniker', 'forrad', 'admin'] as const;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Caller = { userId: string; email: string; name: string; orgId: string; isAdmin: boolean };

/** May this caller handle that account's login? Read from the account itself, never from the request. */
async function mayHandle(admin: SupabaseClient, caller: Caller, userId: string): Promise<boolean> {
  if (caller.isAdmin) return true;
  const { data } = await admin.from('profiles').select('role, is_super_admin').eq('id', userId).maybeSingle();
  return !!data && !data.is_super_admin && NON_ADMIN_ROLES.includes(data.role as string);
}
const onlyAdmin = () => NextResponse.json({ error: 'Bara en admin kan ändra den här inloggningen.' }, { status: 403 });

async function authorize(): Promise<Caller | NextResponse> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Ej inloggad' }, { status: 401 });
  if (!await LIMITS.userAdmin(user.id)) {
    return NextResponse.json({ error: 'För många förfrågningar. Försök igen om en minut.' }, { status: 429 });
  }
  const { data: profile } = await supabase
    .from('profiles')
    .select('organization_id, role, full_name, is_super_admin')
    .eq('id', user.id)
    .single();
  if (!profile?.organization_id) return NextResponse.json({ error: 'Ingen organisation' }, { status: 400 });
  if (!await callerMay(supabase, profile, 'inloggningar')) {
    return NextResponse.json({ error: 'Du har inte behörighet att hantera inloggningar' }, { status: 403 });
  }
  return {
    userId: user.id,
    email: user.email ?? '',
    name: (profile.full_name as string) || user.email || 'En kollega',
    orgId: profile.organization_id as string,
    isAdmin: profile.role === 'admin' || !!profile.is_super_admin,
  };
}

async function sendPasswordLink(admin: SupabaseClient, opts: { email: string; origin: string; orgName: string; inviter: string; personName: string; isNew: boolean }) {
  const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
    type: 'recovery',
    email: opts.email,
    options: { redirectTo: `${opts.origin}/auth/reset-password` },
  });
  if (linkErr) throw linkErr;
  const hashedToken = linkData?.properties?.hashed_token;
  if (!hashedToken) throw new Error('Kunde inte skapa länken');
  const link = `${opts.origin}/auth/confirm?token_hash=${encodeURIComponent(hashedToken)}&type=recovery`;

  let emailSent = false;
  const apiKey = process.env.RESEND_API_KEY;
  if (apiKey) {
    const resend = new Resend(apiKey);
    const hello = opts.personName ? `Hej ${opts.personName.split(' ')[0]}!` : 'Hej!';
    const { error } = await resend.emails.send({
      from: 'FleetOS <inbjudan@fleetos.se>',
      to: opts.email,
      subject: opts.isNew
        ? `Ditt konto i ${opts.orgName}s verktygsregister`
        : `Ny inloggningslänk till ${opts.orgName}s verktygsregister`,
      text: [
        hello,
        '',
        opts.isNew
          ? `${opts.inviter} har lagt upp ett konto åt dig i ${opts.orgName}s verktygsregister på FleetOS.`
          : `${opts.inviter} har skickat en ny inloggningslänk till dig.`,
        'Med kontot scannar du QR-koden på verktygen för att ta ut, lämna tillbaka och lämna över dem.',
        '',
        'Klicka på länken och välj ett lösenord:',
        link,
        '',
        `Sedan loggar du in på ${opts.origin}/mobil med din e-post (${opts.email}) och lösenordet.`,
        'Spara gärna sidan på hemskärmen på telefonen.',
        '',
        'Fungerar inte länken längre? Be förrådet skicka en ny.',
      ].join('\n'),
    });
    if (error) console.error('[verktyg/inloggning] Failed to send email:', error);
    else emailSent = true;
  }
  return { link, emailSent };
}

async function findUserByEmail(admin: SupabaseClient, email: string) {
  const target = email.toLowerCase();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const hit = data.users.find((u) => (u.email ?? '').toLowerCase() === target);
    if (hit) return hit;
    if (data.users.length < 1000) return null;
  }
  return null;
}

export async function POST(request: NextRequest) {
  try {
    const caller = await authorize();
    if (caller instanceof NextResponse) return caller;
    const body = await request.json().catch(() => ({}));
    const personId = typeof body.personId === 'string' ? body.personId : '';
    if (!personId) return NextResponse.json({ error: 'Välj en person' }, { status: 400 });

    const admin = createAdminClient();
    const origin = request.nextUrl.origin;
    const { data: person } = await admin
      .from('tool_people')
      .select('id, name, email, user_id, active')
      .eq('id', personId)
      .eq('organization_id', caller.orgId)
      .maybeSingle();
    if (!person) return NextResponse.json({ error: 'Personen hittades inte' }, { status: 404 });
    const { data: org } = await admin.from('organizations').select('name, max_users').eq('id', caller.orgId).single();
    const orgName = (org?.name as string) || 'företagets';

    // ── Resend a password link to an already linked account ──
    if (body.resend) {
      if (!person.user_id) return NextResponse.json({ error: 'Personen har ingen inloggning än' }, { status: 400 });
      if (!await mayHandle(admin, caller, person.user_id as string)) return onlyAdmin();
      const { data: u } = await admin.auth.admin.getUserById(person.user_id as string);
      const email = u?.user?.email;
      if (!email) return NextResponse.json({ error: 'Kontot saknar e-post' }, { status: 400 });
      const sent = await sendPasswordLink(admin, { email, origin, orgName, inviter: caller.name, personName: person.name as string, isNew: false });
      logAuditEvent(admin, {
        organizationId: caller.orgId, actorUserId: caller.userId, action: 'verktyg.login_resend',
        targetTable: 'tool_people', targetId: personId, metadata: { email },
      });
      return NextResponse.json({ success: true, ...sent });
    }

    // ── Create or grant a login ──
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const role = ROLES.includes(body.role) ? (body.role as (typeof ROLES)[number]) : 'tekniker';
    if (!caller.isAdmin && !NON_ADMIN_ROLES.includes(role)) return NextResponse.json({ error: 'Bara en admin kan göra någon till admin.' }, { status: 403 });
    if (!EMAIL_RE.test(email)) return NextResponse.json({ error: 'Skriv en giltig e-postadress' }, { status: 400 });
    if (!person.active) return NextResponse.json({ error: 'Personen är inaktiverad' }, { status: 400 });
    if (person.user_id) return NextResponse.json({ error: 'Personen har redan en inloggning' }, { status: 400 });

    const maxUsers = (org?.max_users as number | null) ?? 5;
    const existing = await findUserByEmail(admin, email);
    if (existing && !caller.isAdmin) {
      return NextResponse.json({ error: 'E-postadressen har redan ett konto i FleetOS. Be en admin koppla det.' }, { status: 403 });
    }

    // Every account that joins an organization with the tool register gets a person of its own
    // (a database trigger on organization_members). So the account is linked to this person
    // first and joins the organization after, or the trigger would add a second person for it.
    let userId: string;
    let grantedExisting = false;
    let join: 'existing' | 'new' | null = null;
    if (existing) {
      const { data: membership } = await admin
        .from('organization_members').select('user_id')
        .eq('user_id', existing.id).eq('organization_id', caller.orgId).maybeSingle();
      if (!membership) {
        const { count } = await admin.from('organization_members')
          .select('user_id', { count: 'exact', head: true }).eq('organization_id', caller.orgId);
        if ((count ?? 0) >= maxUsers) {
          return NextResponse.json({ error: `Ni har nått gränsen på ${maxUsers} användare. Kontakta oss för att utöka.` }, { status: 403 });
        }
        // Existing account: grant access to this organization only (below). Their own
        // profile (active org, role, name) is left exactly as it is.
        join = 'existing';
      }
      userId = existing.id;
      grantedExisting = true;
    } else {
      const { count } = await admin.from('organization_members')
        .select('user_id', { count: 'exact', head: true }).eq('organization_id', caller.orgId);
      if ((count ?? 0) >= maxUsers) {
        return NextResponse.json({ error: `Ni har nått gränsen på ${maxUsers} användare. Kontakta oss för att utöka.` }, { status: 403 });
      }
      // No organization in the metadata, so the signup trigger doesn't add the membership
      // before the account is linked to this person. The profile gets it right away.
      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: { role, full_name: person.name },
      });
      if (createErr || !created?.user) throw createErr ?? new Error('Kunde inte skapa kontot');
      userId = created.user.id;
      const { error: profErr } = await admin.from('profiles').upsert({
        id: userId, organization_id: caller.orgId, full_name: person.name, role,
      });
      if (profErr) throw new Error(`Kunde inte spara rollen: ${profErr.message}`);
      join = 'new';
    }

    const { data: linked, error: linkErr } = await admin
      .from('tool_people')
      .update({ user_id: userId, email: (person.email as string) || email })
      .eq('id', personId)
      .eq('organization_id', caller.orgId)
      .select('*')
      .single();
    if (linkErr) {
      if (linkErr.code === '23505') {
        const { data: other } = await admin.from('tool_people').select('name')
          .eq('organization_id', caller.orgId).eq('user_id', userId).maybeSingle();
        return NextResponse.json({
          error: other?.name
            ? `Kontot finns redan under Personal som ${other.name}.`
            : 'Det kontot är redan kopplat till en annan person.',
        }, { status: 409 });
      }
      throw linkErr;
    }

    if (join) {
      const { error: memberErr } = await admin.from('organization_members').upsert(
        { user_id: userId, organization_id: caller.orgId },
        { onConflict: 'user_id,organization_id', ignoreDuplicates: true },
      );
      if (memberErr) {
        if (join === 'existing') throw new Error(`Kunde inte ge åtkomst: ${memberErr.message}`);
        console.error('[verktyg/inloggning] organization_members:', memberErr.message);
      }
    }

    const sent = grantedExisting
      ? { link: null, emailSent: false }
      : await sendPasswordLink(admin, { email, origin, orgName, inviter: caller.name, personName: person.name as string, isNew: true });

    logAuditEvent(admin, {
      organizationId: caller.orgId,
      actorUserId: caller.userId,
      action: grantedExisting ? 'verktyg.login_link_existing' : 'verktyg.login_create',
      targetTable: 'tool_people',
      targetId: personId,
      metadata: { email, role: grantedExisting ? null : role, userId },
    });

    let accountRole: string = role;
    if (grantedExisting) {
      const { data: p } = await admin.from('profiles').select('role').eq('id', userId).maybeSingle();
      accountRole = (p?.role as string) ?? '';
    }
    return NextResponse.json({ success: true, grantedExisting, person: linked, userId, role: accountRole, ...sent });
  } catch (err) {
    console.error('[verktyg/inloggning]', err);
    const msg = err instanceof Error ? err.message : 'Okänt fel';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const caller = await authorize();
    if (caller instanceof NextResponse) return caller;
    const body = await request.json().catch(() => ({}));
    const userId = typeof body.userId === 'string' ? body.userId : '';
    if (!userId) return NextResponse.json({ error: 'userId krävs' }, { status: 400 });
    if (!ROLES.includes(body.role)) return NextResponse.json({ error: 'Ogiltig roll' }, { status: 400 });
    if (!caller.isAdmin && !NON_ADMIN_ROLES.includes(body.role)) return NextResponse.json({ error: 'Bara en admin kan göra någon till admin.' }, { status: 403 });
    if (userId === caller.userId) return NextResponse.json({ error: 'Du kan inte ändra din egen roll' }, { status: 400 });

    const admin = createAdminClient();
    const { data: membership } = await admin
      .from('organization_members').select('user_id')
      .eq('user_id', userId).eq('organization_id', caller.orgId).maybeSingle();
    if (!membership) return NextResponse.json({ error: 'Kontot finns inte i er organisation' }, { status: 404 });
    if (!await mayHandle(admin, caller, userId)) return onlyAdmin();

    // The role is per account, not per organization. Only change it for
    // accounts that belong to this organization alone, so a FleetOS user from
    // another company never gets their role changed from here.
    const { count } = await admin.from('organization_members')
      .select('organization_id', { count: 'exact', head: true }).eq('user_id', userId);
    if ((count ?? 0) > 1) {
      return NextResponse.json({ error: 'Kontot används även i ett annat företag. Kontakta FleetOS för att ändra rollen.' }, { status: 409 });
    }

    const { data: before } = await admin.from('profiles').select('role').eq('id', userId).maybeSingle();
    const { error } = await admin.from('profiles').update({ role: body.role }).eq('id', userId);
    if (error) throw error;
    logAuditEvent(admin, {
      organizationId: caller.orgId, actorUserId: caller.userId, action: 'verktyg.role_change',
      targetTable: 'profiles', targetId: userId, metadata: { before: before?.role ?? null, after: body.role },
    });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[verktyg/inloggning PATCH]', err);
    const msg = err instanceof Error ? err.message : 'Okänt fel';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
