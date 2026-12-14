'use client';

import { create } from 'zustand';
import { createClient } from '@/lib/supabase/client';

// Which FleetOS products the active organization has: 'uthyrning' (rental) and/or 'verktyg'
// (tool tracking), plus the signed-in user's role. Used by the sidebar, the dashboard redirect
// and the notification bell.
//
// Read in its own query on purpose: if this code is deployed before the products column
// exists, the query fails and everything falls back to rental only, exactly as before.

export type Product = 'uthyrning' | 'verktyg';

interface ProductsState {
  loaded: boolean;
  orgId: string | null;
  role: string | null;
  superAdmin: boolean;
  products: Product[];
  load: () => Promise<void>;
}

const CACHE_KEY = 'fleetos-products';
let loading: Promise<void> | null = null;

function cached(): Pick<ProductsState, 'products' | 'role'> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { products?: Product[]; role?: string | null };
    return Array.isArray(v.products) ? { products: v.products, role: v.role ?? null } : null;
  } catch {
    return null;
  }
}

export const useProducts = create<ProductsState>()((set) => ({
  loaded: false,
  orgId: null,
  role: null,
  superAdmin: false,
  products: ['uthyrning'],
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
        if (orgId) {
          const { data: org, error } = await sb.from('organizations').select('products').eq('id', orgId).maybeSingle();
          const list = (org?.products as string[] | null | undefined) ?? null;
          if (!error && list?.length) products = list.filter((p): p is Product => p === 'uthyrning' || p === 'verktyg');
          if (!products.length) products = ['uthyrning'];
        }
        const role = (profile?.role as string | null) ?? null;
        set({ loaded: true, orgId, role, superAdmin: !!profile?.is_super_admin, products });
        try { window.localStorage.setItem(CACHE_KEY, JSON.stringify({ products, role })); } catch { /* private mode */ }
      })().catch((e) => {
        console.error('[products] load failed', e);
        set({ loaded: true });
      });
    }
    return loading;
  },
}));

export const hasProduct = (products: Product[], p: Product) => products.includes(p);
