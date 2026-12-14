'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronDown, ChevronLeft, ChevronRight, CircleCheck, LayoutDashboard, LogOut, ScanQrCode, UserRoundX } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { createClient } from '@/lib/supabase/client';
import { clearProductsCache, useProducts } from '@/lib/products';
import { useCanManage, useMe, useVerktyg } from '@/lib/verktyg/store';
import { Avatar } from '../ui';
import { PhotoPicker } from '../photos';

export const HOME = '/mobil';

/* ── Shell ─────────────────────────────────────────────────────────── */

/** The company's logo on a small white plate (the bar is dark), or its name when there is none. */
function CompanyMark({ orgName }: { orgName: string }) {
  const url = useProducts((s) => s.logoUrl);
  const [failed, setFailed] = useState<string | null>(null);
  if (!url || failed === url) return <span className="text-[12px] text-slate-400 truncate">· {orgName}</span>;
  return (
    <span className="flex items-center h-7 px-1.5 rounded-md bg-white min-w-0">
      {/* eslint-disable-next-line @next/next/no-img-element -- small logo from our own storage */}
      <img src={url} alt={orgName} onError={() => setFailed(url)} className="h-5 w-auto max-w-[110px] object-contain" />
    </span>
  );
}

export function Shell({ back, children }: { back?: { href: string; label: string }; children: React.ReactNode }) {
  const router = useRouter();
  const me = useMe();
  const orgName = useVerktyg((s) => s.orgName);
  const userName = useVerktyg((s) => s.userName);
  const manage = useCanManage();
  const [menu, setMenu] = useState(false);

  const loadProducts = useProducts((s) => s.load);
  useEffect(() => { void loadProducts(); }, [loadProducts]);

  const logout = async () => {
    await createClient().auth.signOut();
    clearProductsCache();
    router.push('/login');
    router.refresh();
  };

  return (
    <div className="min-h-dvh bg-slate-100">
      <div className="max-w-md mx-auto min-h-dvh flex flex-col bg-slate-50">
        <header className="sticky top-0 z-20 bg-[#0B1120] text-white h-14 px-4 flex items-center gap-2.5">
          {back ? (
            <Link href={back.href} className="flex items-center gap-1 -ml-1.5 pr-2 py-1.5 text-[14px] font-medium text-slate-200">
              <ChevronLeft className="w-5 h-5" /> {back.label}
            </Link>
          ) : (
            <Link href={HOME} className="flex items-center gap-2.5 min-w-0">
              <Logo size={22} decorative />
              <span className="text-[15px] font-semibold tracking-tight">FleetOS</span>
              <CompanyMark orgName={orgName} />
            </Link>
          )}
          <div className="ml-auto relative">
            <button onClick={() => setMenu(!menu)} className="rounded-full ring-2 ring-white/10 cursor-pointer" aria-label="Konto" aria-expanded={menu}>
              {me ? <Avatar person={me} size="w-8 h-8 text-[11px]" /> : (
                <span className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center text-[11px] font-bold">{(userName || '?').slice(0, 1).toUpperCase()}</span>
              )}
            </button>
            {menu && (
              <>
                <button className="fixed inset-0 cursor-default" onClick={() => setMenu(false)} aria-label="Stäng menyn" />
                <div className="absolute right-0 mt-2 w-60 rounded-xl bg-white text-slate-900 shadow-xl border border-slate-200 overflow-hidden">
                  <p className="px-4 py-3 text-[13px] border-b border-slate-100">
                    <b>{me?.name ?? userName}</b>
                    <span className="block text-[12px] text-slate-500">{me?.title || orgName}</span>
                  </p>
                  {manage && (
                    <Link href="/verktyg" className="flex items-center gap-2 px-4 py-3 text-[13.5px] hover:bg-slate-50">
                      <LayoutDashboard className="w-4 h-4 text-slate-400" /> Översikt och register
                    </Link>
                  )}
                  <button onClick={logout} className="w-full flex items-center gap-2 px-4 py-3 text-[13.5px] text-left hover:bg-slate-50 cursor-pointer">
                    <LogOut className="w-4 h-4 text-slate-400" /> Logga ut
                  </button>
                </div>
              </>
            )}
          </div>
        </header>
        <main className="flex-1 px-4 py-5">{children}</main>
        <footer className="px-4 pb-6 text-center text-[11px] text-slate-400">FleetOS Verktyg · {orgName}</footer>
      </div>
    </div>
  );
}

/** Shown when the signed-in account isn't linked to anyone in the register. */
export function NotLinked() {
  const userName = useVerktyg((s) => s.userName);
  return (
    <div className="text-center pt-10">
      <UserRoundX className="w-11 h-11 text-slate-400 mx-auto" aria-hidden />
      <h1 className="text-[19px] font-bold text-slate-900 mt-4">Kontot är inte kopplat än</h1>
      <p className="text-[14px] text-slate-500 mt-2 leading-relaxed">
        Du är inloggad som {userName}, men kontot är inte kopplat till någon person i verktygsregistret.
        Be förrådet koppla det under Personal, sen kan du scanna verktygen här.
      </p>
    </div>
  );
}

/* ── Buttons ───────────────────────────────────────────────────────── */

export function BigButton({ icon: Icon, onClick, disabled, children, tone = 'blue' }: { icon?: React.ElementType; onClick: () => void; disabled?: boolean; children: React.ReactNode; tone?: 'blue' | 'orange' }) {
  const color = tone === 'orange'
    ? 'bg-orange-600 shadow-orange-600/20 active:bg-orange-700'
    : 'bg-blue-600 shadow-blue-600/20 active:bg-blue-700';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`w-full flex items-center justify-center gap-2.5 h-14 rounded-2xl text-white text-[17px] font-semibold shadow-lg disabled:bg-slate-300 disabled:shadow-none cursor-pointer disabled:cursor-not-allowed ${color}`}
    >
      {Icon && <Icon className="w-5 h-5" />} {children}
    </button>
  );
}

export function SecondaryButton({ icon: Icon, onClick, children, sub }: { icon: React.ElementType; onClick: () => void; children: React.ReactNode; sub?: string }) {
  return (
    <button type="button" onClick={onClick} className="w-full flex items-center gap-3 py-3.5 px-4 rounded-2xl bg-white border border-slate-200 text-left text-[15px] font-medium text-slate-800 active:bg-slate-50 cursor-pointer">
      <Icon className="w-5 h-5 text-slate-400 shrink-0" />
      <span className="flex-1 min-w-0">
        {children}
        {sub && <span className="block text-[12.5px] font-normal text-slate-500 mt-0.5">{sub}</span>}
      </span>
      <ChevronRight className="w-4 h-4 text-slate-300" />
    </button>
  );
}

export function CancelButton({ onClick, href }: { onClick?: () => void; href?: string }) {
  if (href) return <Link href={href} className="flex items-center justify-center w-full h-11 text-[15px] font-medium text-slate-500">Avbryt</Link>;
  return <button type="button" onClick={onClick} className="w-full h-11 text-[15px] font-medium text-slate-500 cursor-pointer">Avbryt</button>;
}

/** Sticky footer for the confirm button, so it stays reachable under a long list. */
export function StickyActions({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 -mx-4 px-4 pt-3 pb-4 mt-3 bg-gradient-to-t from-slate-50 via-slate-50 to-slate-50/0 space-y-1">
      {children}
    </div>
  );
}

/* ── Note + photos ─────────────────────────────────────────────────── */

export interface ExtrasValue { note: string; photos: File[] }
export const NO_EXTRAS: ExtrasValue = { note: '', photos: [] };

/**
 * Optional photo of the condition and an internal note. Collapsed by default so the fast path
 * stays scan → pick → done; open from the start when the step is about the condition.
 */
export function Extras({ value, onChange, open: startOpen = false, photoLabel = 'Ta bild på skicket', notePlaceholder = 'T.ex. ”Bladet är slött” eller ”Laddaren ligger i bilen”' }: {
  value: ExtrasValue;
  onChange: (v: ExtrasValue) => void;
  open?: boolean;
  photoLabel?: string;
  notePlaceholder?: string;
}) {
  const [open, setOpen] = useState(startOpen || !!value.note || value.photos.length > 0);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="w-full flex items-center justify-between gap-2 px-4 py-3 rounded-2xl border border-dashed border-slate-300 bg-white text-[14px] font-medium text-slate-600 active:bg-slate-50 cursor-pointer">
        Lägg till bild eller anteckning <ChevronDown className="w-4 h-4 text-slate-400" />
      </button>
    );
  }
  return (
    <div className="space-y-3 rounded-2xl bg-white border border-slate-200 p-3.5">
      <PhotoPicker files={value.photos} onChange={(photos) => onChange({ ...value, photos })} big label={photoLabel} />
      <div>
        <label htmlFor="extras-note" className="block text-[12.5px] font-semibold text-slate-500 mb-1">Anteckning (syns för alla interna)</label>
        <textarea
          id="extras-note"
          value={value.note}
          onChange={(e) => onChange({ ...value, note: e.target.value.slice(0, 2000) })}
          rows={2}
          placeholder={notePlaceholder}
          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-[15px] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400"
        />
      </div>
    </div>
  );
}

/* ── Done ──────────────────────────────────────────────────────────── */

export function Done({ title, detail, extra }: { title: string; detail: string; extra?: string }) {
  return (
    <>
      <div className="text-center pt-10 pb-6">
        <span className="mx-auto w-20 h-20 rounded-full bg-emerald-100 flex items-center justify-center motion-safe:animate-[pop_.35s_cubic-bezier(0.23,1,0.32,1)]">
          <style>{'@keyframes pop{from{transform:scale(.6);opacity:0}to{transform:none;opacity:1}}'}</style>
          <CircleCheck className="w-11 h-11 text-emerald-600" />
        </span>
        <h1 className="text-[22px] font-bold text-slate-900 mt-5">{title}</h1>
        <p className="text-[15px] text-slate-600 mt-1.5">{detail}</p>
        {extra && <p className="text-[13.5px] text-slate-500 mt-2">{extra}</p>}
      </div>
      <div className="space-y-2.5">
        <Link href={`${HOME}?skanna=1`} className="flex items-center justify-center gap-2 h-14 rounded-2xl bg-blue-600 text-white text-[16px] font-semibold active:bg-blue-700">
          <ScanQrCode className="w-5 h-5" /> Skanna nästa
        </Link>
        <Link href={HOME} className="flex items-center justify-center h-14 rounded-2xl bg-white border border-slate-200 text-slate-800 text-[16px] font-semibold active:bg-slate-50">
          Mina verktyg
        </Link>
      </div>
    </>
  );
}

export function MobileError({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return <p role="alert" className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-[14px] text-red-700">{children}</p>;
}
