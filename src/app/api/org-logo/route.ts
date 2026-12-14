import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { LIMITS } from '@/lib/rate-limit';
import { logAuditEvent } from '@/lib/audit-log';

// The company logo shown in the top bar for everyone in the organization.
//   POST   multipart { file }  → upload a new logo and replace the old one
//   DELETE                     → remove the logo
// Admins of the active organization (and super admins) only. The file goes to the public
// bucket org-logos under {organization_id}/, through the service-role client, so the bucket
// needs no write policies. See supabase/org_logo_migration.sql.

const BUCKET = 'org-logos';
const MAX_BYTES = 2 * 1024 * 1024;

/** Reads the real image type from the first bytes instead of trusting the browser. */
function sniff(bytes: Uint8Array): { type: string; ext: string } | null {
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return { type: 'image/png', ext: 'png' };
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { type: 'image/jpeg', ext: 'jpg' };
  if (bytes.length > 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return { type: 'image/webp', ext: 'webp' };
  return null;
}

/** The storage path of a logo URL in our bucket, or null for anything else. */
function pathOf(url: string | null | undefined): string | null {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const i = url.indexOf(marker);
  return i === -1 ? null : decodeURIComponent(url.slice(i + marker.length).split('?')[0]);
}

async function caller() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: 'Ej inloggad' }, { status: 401 }) };
  if (!await LIMITS.userAdmin(user.id)) {
    return { error: NextResponse.json({ error: 'För många förfrågningar. Försök igen om en minut.' }, { status: 429 }) };
  }
  const { data: profile } = await supabase
    .from('profiles')
    .select('organization_id, role, is_super_admin')
    .eq('id', user.id)
    .single();
  const orgId = profile?.organization_id as string | undefined;
  if (!orgId) return { error: NextResponse.json({ error: 'Ingen organisation' }, { status: 400 }) };
  if (profile?.role !== 'admin' && !profile?.is_super_admin) {
    return { error: NextResponse.json({ error: 'Bara admins kan ändra företagets logga.' }, { status: 403 }) };
  }
  return { userId: user.id, orgId };
}

async function currentLogo(admin: ReturnType<typeof createAdminClient>, orgId: string) {
  const { data, error } = await admin.from('organizations').select('logo_url').eq('id', orgId).single();
  if (error) return { missingColumn: /logo_url/.test(error.message), url: null as string | null };
  return { missingColumn: false, url: (data?.logo_url as string | null) ?? null };
}

const notMigrated = () => NextResponse.json(
  { error: 'Databasen är inte uppdaterad för loggor än. Kör supabase/org_logo_migration.sql.' },
  { status: 503 },
);

export async function POST(request: NextRequest) {
  try {
    const who = await caller();
    if ('error' in who) return who.error;

    const form = await request.formData().catch(() => null);
    const file = form?.get('file');
    if (!(file instanceof File)) return NextResponse.json({ error: 'Ingen fil skickades.' }, { status: 400 });
    if (file.size > MAX_BYTES) return NextResponse.json({ error: 'Bilden är för stor (max 2 MB).' }, { status: 400 });

    const bytes = new Uint8Array(await file.arrayBuffer());
    const kind = sniff(bytes);
    if (!kind) return NextResponse.json({ error: 'Loggan måste vara en PNG, JPG eller WebP.' }, { status: 400 });

    const admin = createAdminClient();
    const before = await currentLogo(admin, who.orgId);
    if (before.missingColumn) return notMigrated();

    const path = `${who.orgId}/${crypto.randomUUID()}.${kind.ext}`;
    const { error: uploadError } = await admin.storage.from(BUCKET).upload(path, bytes, {
      contentType: kind.type,
      cacheControl: '31536000',
      upsert: false,
    });
    if (uploadError) {
      console.error('[org-logo] upload', uploadError.message);
      if (/bucket/i.test(uploadError.message)) return notMigrated();
      return NextResponse.json({ error: 'Kunde inte ladda upp loggan. Försök igen.' }, { status: 500 });
    }

    const url = admin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
    const { error: updateError } = await admin.from('organizations').update({ logo_url: url }).eq('id', who.orgId);
    if (updateError) {
      await admin.storage.from(BUCKET).remove([path]);
      return NextResponse.json({ error: 'Kunde inte spara loggan. Försök igen.' }, { status: 500 });
    }

    // Only ever delete a file inside this organization's own folder.
    const old = pathOf(before.url);
    if (old && old.startsWith(`${who.orgId}/`)) await admin.storage.from(BUCKET).remove([old]);

    logAuditEvent(admin, {
      organizationId: who.orgId,
      actorUserId: who.userId,
      action: 'organization.logo_updated',
      targetTable: 'organizations',
      targetId: who.orgId,
    });

    return NextResponse.json({ url });
  } catch (e) {
    console.error('[org-logo] POST', e);
    return NextResponse.json({ error: 'Något gick fel. Försök igen.' }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const who = await caller();
    if ('error' in who) return who.error;

    const admin = createAdminClient();
    const before = await currentLogo(admin, who.orgId);
    if (before.missingColumn) return notMigrated();

    const { error } = await admin.from('organizations').update({ logo_url: null }).eq('id', who.orgId);
    if (error) return NextResponse.json({ error: 'Kunde inte ta bort loggan. Försök igen.' }, { status: 500 });

    const old = pathOf(before.url);
    if (old && old.startsWith(`${who.orgId}/`)) await admin.storage.from(BUCKET).remove([old]);

    logAuditEvent(admin, {
      organizationId: who.orgId,
      actorUserId: who.userId,
      action: 'organization.logo_removed',
      targetTable: 'organizations',
      targetId: who.orgId,
    });

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[org-logo] DELETE', e);
    return NextResponse.json({ error: 'Något gick fel. Försök igen.' }, { status: 500 });
  }
}
