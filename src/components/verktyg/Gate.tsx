'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { DatabaseZap, PackageX, TriangleAlert } from 'lucide-react';
import { useVerktyg } from '@/lib/verktyg/store';

/** Loads the tool register and shows a clear message instead of the page when it can't be used. */
export function VerktygGate({ children, mobile = false }: { children: React.ReactNode; mobile?: boolean }) {
  const status = useVerktyg((s) => s.status);
  const errorMessage = useVerktyg((s) => s.errorMessage);
  const init = useVerktyg((s) => s.init);

  useEffect(() => { void init(); }, [init]);

  if (status === 'ready') return <>{children}</>;

  const wrap = (node: React.ReactNode) => (
    <div className={`flex-1 flex items-center justify-center p-6 ${mobile ? 'min-h-dvh bg-slate-50' : ''}`}>
      <div className="max-w-sm text-center">{node}</div>
    </div>
  );

  if (status === 'idle' || status === 'loading') {
    return wrap(<div className="mx-auto w-7 h-7 rounded-full border-[3px] border-slate-200 border-t-blue-600 animate-spin" aria-label="Laddar" />);
  }
  if (status === 'not-migrated') {
    return wrap(
      <>
        <DatabaseZap className="w-10 h-10 text-amber-500 mx-auto" aria-hidden />
        <p className="mt-3 text-[15px] font-semibold text-slate-900">Databasen är inte uppdaterad än</p>
        <p className="mt-1 text-[13px] text-slate-500">Verktygshanteringen behöver nya tabeller. Kör supabase/verktyg_migration.sql i Supabase SQL Editor.</p>
      </>,
    );
  }
  if (status === 'no-product') {
    return wrap(
      <>
        <PackageX className="w-10 h-10 text-slate-400 mx-auto" aria-hidden />
        <p className="mt-3 text-[15px] font-semibold text-slate-900">Verktygshantering ingår inte</p>
        <p className="mt-1 text-[13px] text-slate-500">Ert företag har inte FleetOS Verktyg aktiverat. Kontakta oss så hjälper vi er.</p>
        {!mobile && <Link href="/dashboard" className="inline-block mt-4 text-[13px] font-medium text-blue-600">Till dashboard</Link>}
      </>,
    );
  }
  if (status === 'no-org') {
    return wrap(
      <>
        <p className="text-[15px] font-semibold text-slate-900">Du är inte inloggad</p>
        <Link href="/login" className="inline-block mt-3 px-4 py-2 rounded-lg bg-blue-600 text-white text-[14px] font-semibold">Logga in</Link>
      </>,
    );
  }
  return wrap(
    <>
      <TriangleAlert className="w-10 h-10 text-red-500 mx-auto" aria-hidden />
      <p className="mt-3 text-[15px] font-semibold text-slate-900">{errorMessage ?? 'Något gick fel'}</p>
      <button onClick={() => window.location.reload()} className="mt-4 px-4 py-2 rounded-lg bg-slate-900 text-white text-[13px] font-semibold cursor-pointer">Försök igen</button>
    </>,
  );
}
