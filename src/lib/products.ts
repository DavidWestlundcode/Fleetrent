'use client';

import { create } from 'zustand';
import { createClient } from '@/lib/supabase/client';

// Which FleetOS products the active organization has: 'uthyrning' (rental) and/or 'verktyg'
// (tool tracking), plus the signed-in user's role and the company logo. Used by the sidebar,
// the top bar, the dashboard redirect and the notification bell.
//
// Products and logo are read in their own queries on purpose: if this code is deployed before
// a column exists, that query fails and everything falls back to exactly what it was before
// (rental only, no logo).

export type Product = 'uthyrning' | 'verktyg';

interface ProductsState {
  loaded: boolean;
  orgId: string | null;
  role: string | null;
  superAdmin: boolean;
  products: Product[];
  /** The company logo, only when it is a file in FleetOS's own logo bucket. */
  logoUrl: string | null;
  load: () => Promise<void>;
  setLogo: (url: string | null) => void;
}

const CACHE_KEY = 'fleetos-products';
let loading: Promise<void> | null = null;

/** Only logos uploaded through /api/org-logo are shown, never an arbitrary address. */
export function safeLogoUrl(url: unknown): string | null {
  if (typeof url !== 'string' || !url) return null;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return null;
  return url.startsWith(`${base.replace(/\/$/, '')}/storage/v1/object/public/org-logos/`) ? url : null;
}

function cached(): Pick<ProductsState, 'products' | 'role' | 'logoUrl'> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { products?: Product[]; role?: string | null; logoUrl?: string | null };
    return Array.isArray(v.products) ? { products: v.products, role: v.role ?? null, logoUrl: safeLogoUrl(v.logoUrl) } : null;
  } catch {
    return null;
  }
}

function writeCache(v: { products: Product[]; role: string | null; logoUrl: string | null }) {
  try { window.localStorage.setItem(CACHE_KEY, JSON.stringify(v)); } catch { /* private mode */ }
}

/** Forget the cached products and logo, so the next company never shows the previous one's. */
export function clearProductsCache() {
  try { window.localStorage.removeItem(CACHE_KEY); } catch { /* private mode */ }
}

export const useProducts = create<ProductsState>()((set, get) => ({
  loaded: false,
  orgId: null,
  role: null,
  superAdmin: false,
  products: ['uthyrning'],
  logoUrl: null,
  load: () => {
    if (!loading) {
      const hint = cached();
      if (hint) set(hint);
      loading = (async () => {
        const sb = createClient();
        const { data: { user } } = await sb.auth.getUser();
        if (!user) { set({ loaded: true }); return; }
        const { data: profile } = await sb.from('profiles')
          .select('organization_id, role, is_super_admin').eq('id', user.id).single();
        const orgId = (profile?.organization_id as string | null) ?? null;
        let products: Product[] = ['uthyrning'];
        let logoUrl: string | null = null;
        if (orgId) {
          const [productsRes, logoRes] = await Promise.all([
            sb.from('organizations').select('products').eq('id', orgId).maybeSingle(),
            sb.from('organizations').select('logo_url').eq('id', orgId).maybeSingle(),
          ]);
          const list = (productsRes.data?.products as string[] | null | undefined) ?? null;
          if (!productsRes.error && list?.length) products = list.filter((p): p is Product => p === 'uthyrning' || p === 'verktyg');
          if (!products.length) products = ['uthyrning'];
          if (!logoRes.error) logoUrl = safeLogoUrl(logoRes.data?.logo_url);
        }
        const role = (profile?.role as string | null) ?? null;
        set({ loaded: true, orgId, role, superAdmin: !!profile?.is_super_admin, products, logoUrl });
        writeCache({ products, role, logoUrl });
      })().catch((e) => {
        console.error('[products] load failed', e);
        set({ loaded: true });
      });
    }
    return loading;
  },
  setLogo: (url) => {
    const logoUrl = safeLogoUrl(url);
    set({ logoUrl });
    const { products, role } = get();
    writeCache({ products, role, logoUrl });
  },
}));

export const hasProduct = (products: Product[], p: Product) => products.includes(p);
