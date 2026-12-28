import type { SupabaseClient } from '@supabase/supabase-js';
import { forradRules, may, type Permission } from './roles';

type Profile = { organization_id?: unknown; role?: unknown; is_super_admin?: unknown } | null | undefined;

/**
 * May the signed-in user do this in their company? Reads the company's choices for Förråd.
 * If the table is missing (the migration has not been run) the defaults apply; any other
 * failure says no, so a choice that was turned off is never ignored.
 */
export async function callerMay(supabase: SupabaseClient, profile: Profile, what: Permission): Promise<boolean> {
  const role = (profile?.role as string | null) ?? null;
  const superAdmin = !!profile?.is_super_admin;
  if (superAdmin || role === 'admin') return true;
  if (role !== 'forrad' || !profile?.organization_id) return false;
  const { data, error } = await supabase
    .from('tool_role_permissions').select('forrad').eq('organization_id', profile.organization_id as string).maybeSingle();
  if (error && error.code !== '42P01' && error.code !== 'PGRST205') {
    console.error('[verktyg] could not read tool_role_permissions:', error.message);
    return false;
  }
  return may(role, false, forradRules(data?.forrad), what);
}
