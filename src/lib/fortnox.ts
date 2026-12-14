import { createAdminClient } from '@/lib/supabase/admin';
import { decryptSecret, encryptSecret } from '@/lib/crypto';

export const FORTNOX_API = 'https://api.fortnox.se/3';

/**
 * The organization's Fortnox access token, refreshed first when it is about to expire.
 * Null when Fortnox is not connected or the refresh fails (the user then reconnects).
 */
export async function getFortnoxToken(orgId: string): Promise<string | null> {
  const admin = createAdminClient();
  const { data: integration } = await admin
    .from('integrations')
    .select('access_token, refresh_token, expires_at')
    .eq('organization_id', orgId)
    .eq('provider', 'fortnox')
    .single();

  if (!integration) return null;

  const expiresAt = new Date(integration.expires_at as string).getTime();
  if (Date.now() < expiresAt - 5 * 60 * 1000) {
    return decryptSecret(integration.access_token as string);
  }

  const credentials = Buffer.from(
    `${process.env.FORTNOX_CLIENT_ID}:${process.env.FORTNOX_CLIENT_SECRET}`
  ).toString('base64');

  const res = await fetch('https://apps.fortnox.se/oauth-v1/token', {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: decryptSecret(integration.refresh_token as string),
    }),
  });

  if (!res.ok) return null;

  const tokens = await res.json();
  await admin.from('integrations').update({
    access_token: encryptSecret(tokens.access_token),
    refresh_token: encryptSecret(tokens.refresh_token),
    expires_at: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
    updated_at: new Date().toISOString(),
  }).eq('organization_id', orgId).eq('provider', 'fortnox');

  return tokens.access_token as string;
}
