import { createClient } from '@/lib/supabase/server';
import { NextResponse, type NextRequest } from 'next/server';

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL('/login', request.url));

  const clientId = process.env.FORTNOX_CLIENT_ID;
  if (!clientId) {
    return NextResponse.redirect(new URL('/settings?tab=integrations&error=fortnox_not_configured', request.url));
  }

  // FleetOS Verktyg reads projects from Fortnox. Only ask for that permission when the
  // organization has the tool product, so rental-only connections stay exactly as before.
  const { data: profile } = await supabase.from('profiles').select('organization_id').eq('id', user.id).single();
  let products: string[] = ['uthyrning'];
  if (profile?.organization_id) {
    const { data: org } = await supabase.from('organizations').select('products').eq('id', profile.organization_id).maybeSingle();
    const list = org?.products as string[] | null | undefined;
    if (list?.length) products = list;
  }
  const scopes = products.includes('uthyrning') ? ['order', 'companyinformation', 'customer'] : ['companyinformation'];
  if (products.includes('verktyg')) scopes.push('project');

  const redirectUri = `${process.env.APP_URL ?? request.nextUrl.origin}/api/fortnox/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: scopes.join(' '),
    state: user.id,
    access_type: 'offline',
    response_type: 'code',
  });

  return NextResponse.redirect(`https://apps.fortnox.se/oauth-v1/auth?${params}`);
}
