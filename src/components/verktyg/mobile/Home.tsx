'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Camera, Car, ChevronRight, Package, Phone, ScanQrCode, Search, X } from 'lucide-react';
import { useCanManage, useMe, useVerktyg } from '@/lib/verktyg/store';
import { findTool, firstName, searchTools, telHref, timeAgo } from '@/lib/verktyg/format';
import type { Tool } from '@/lib/verktyg/types';
import { ProjectTag, StatusBadge, ToolIcon, useLookups, whereText } from '../ui';
import { lowStock } from '../consumables';
import { NotLinked, Shell } from './shell';

/* ── Camera scanning ───────────────────────────────────────────────── */

// The phone's own camera app opens the label's address directly, which works everywhere.
// Browsers with the BarcodeDetector API (Chrome on Android) can also scan inside the page.
type Detector = { detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]> };
type DetectorCtor = new (opts: { formats: string[] }) => Detector;

function detectorCtor(): DetectorCtor | null {
  if (typeof window === 'undefined') return null;
  const ctor = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
  return ctor ?? null;
}

const noSubscribe = () => () => {};
/** True where the page itself can scan with the camera. False on the server. */
function useCanScanInPage() {
  return useSyncExternalStore(noSubscribe, canScanInPage, () => false);
}

function canScanInPage() {
  if (!detectorCtor() || !navigator.mediaDevices?.getUserMedia) return false;
  // The site's Permissions-Policy only allows the camera on the phone pages, and it is fixed
  // when the page is loaded: arriving here by a link from the desktop view keeps camera=().
  const policy = (document as unknown as { featurePolicy?: { allowsFeature: (f: string) => boolean } }).featurePolicy;
  return policy ? policy.allowsFeature('camera') : true;
}

function CameraScanner({ onClose, onManual }: { onClose: () => void; onManual: () => void }) {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState(() => (detectorCtor() ? '' : 'Kameran går inte att använda i den här webbläsaren.'));
  const [unknown, setUnknown] = useState('');

  useEffect(() => {
    const Ctor = detectorCtor();
    if (!Ctor) return;
    let stream: MediaStream | null = null;
    let timer: number | undefined;
    let stopped = false;
    const detector = new Ctor({ formats: ['qr_code'] });

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
        const el = video.current;
        if (!el) return;
        el.srcObject = stream;
        await el.play();
        const tick = async () => {
          if (stopped) return;
          try {
            const codes = await detector.detect(el);
            const raw = codes[0]?.rawValue;
            if (raw) {
              const tool = findTool(useVerktyg.getState().tools, raw);
              if (tool) { stopped = true; router.push(`/v/${tool.id}`); return; }
              setUnknown(raw);
            }
          } catch { /* a frame that couldn't be read */ }
          timer = window.setTimeout(tick, 250);
        };
        void tick();
      } catch {
        setError('Kunde inte starta kameran. Tillåt kameran för fleetos.se eller skriv numret i stället.');
      }
    })();

    return () => {
      stopped = true;
      if (timer) window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [router]);

  return (
    <div className="fixed inset-0 z-40 bg-[#05070d] text-white flex flex-col" role="dialog" aria-modal="true" aria-label="Skanna verktyg">
      <div className="h-14 px-4 flex items-center justify-between shrink-0">
        <span className="text-[15px] font-semibold">Skanna verktyg</span>
        <button onClick={onClose} className="w-9 h-9 -mr-1.5 rounded-full flex items-center justify-center text-slate-300 hover:bg-white/10 cursor-pointer" aria-label="Stäng kameran">
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="flex-1 relative flex items-center justify-center overflow-hidden">
        <video ref={video} playsInline muted className="absolute inset-0 w-full h-full object-cover" />
        <div className="relative w-64 h-64">
          {['top-0 left-0 border-t-4 border-l-4 rounded-tl-2xl', 'top-0 right-0 border-t-4 border-r-4 rounded-tr-2xl', 'bottom-0 left-0 border-b-4 border-l-4 rounded-bl-2xl', 'bottom-0 right-0 border-b-4 border-r-4 rounded-br-2xl'].map((c) => (
            <span key={c} className={`absolute w-10 h-10 border-white ${c}`} />
          ))}
        </div>
      </div>
      <div className="px-4 pt-4 pb-8 shrink-0 space-y-3 text-center">
        <p aria-live="polite" className="text-[14px] text-slate-300">
          {error || (unknown ? 'Koden hör inte till något verktyg i registret.' : 'Rikta kameran mot QR-koden på verktyget.')}
        </p>
        <button onClick={onManual} className="w-full h-12 rounded-2xl bg-white/10 text-[15px] font-semibold hover:bg-white/15 cursor-pointer">
          Skriv numret i stället
        </button>
      </div>
    </div>
  );
}

/* ── Number entry ──────────────────────────────────────────────────── */

function NumberEntry({ autoFocus }: { autoFocus: boolean }) {
  const router = useRouter();
  const tools = useVerktyg((s) => s.tools);
  const [num, setNum] = useState('');
  const [error, setError] = useState(false);
  const hits = num.trim() ? searchTools(tools, num, 5) : [];

  return (
    <form
      className="mt-3 rounded-2xl bg-white border border-slate-200 p-4 space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const tool = findTool(tools, num) ?? (hits.length === 1 ? hits[0] : undefined);
        if (tool) router.push(`/v/${tool.id}`);
        else setError(true);
      }}
    >
      <p className="text-[13.5px] text-slate-600 leading-snug">
        Öppna kameran i mobilen och rikta den mot QR-koden på verktyget, ingen app behövs. Eller skriv numret på etiketten:
      </p>
      <div className="flex gap-2">
        <input
          value={num}
          onChange={(e) => { setNum(e.target.value); setError(false); }}
          placeholder="Verktygets nummer"
          aria-label="Verktygets nummer"
          autoFocus={autoFocus}
          autoCapitalize="characters"
          autoComplete="off"
          className="flex-1 min-w-0 h-12 px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-[16px] font-semibold tracking-wide focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400"
        />
        <button type="submit" className="shrink-0 px-4 h-12 rounded-xl bg-slate-900 text-white text-[15px] font-semibold cursor-pointer">Öppna</button>
      </div>
      {error && <p className="text-[13px] text-red-600">Hittar inget verktyg med numret {num.trim()}.</p>}
      {hits.length > 0 && !findTool(tools, num) && (
        <ul className="divide-y divide-slate-100 -mx-1">
          {hits.map((t) => (
            <li key={t.id}>
              <Link href={`/v/${t.id}`} className="flex items-center gap-3 px-1 py-2.5">
                <ToolIcon category={t.category} className="w-8 h-8" iconClass="w-4 h-4" />
                <span className="flex-1 min-w-0 text-[14px]"><b className="text-slate-900">{t.number}</b> <span className="text-slate-600">{t.name}</span></span>
                <ChevronRight className="w-4 h-4 text-slate-300" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

/* ── Home ──────────────────────────────────────────────────────────── */

export function MobileHome() {
  const me = useMe();
  const manage = useCanManage();
  const { tools, locations, consumables, orgName, userName, now } = useVerktyg();
  const wantsScan = useSearchParams().has('skanna');
  const hasCamera = useCanScanInPage();
  const [scan, setScan] = useState<'closed' | 'camera' | 'manual'>(wantsScan ? 'manual' : 'closed');
  const [q, setQ] = useState('');

  if (!me && !manage) return <Shell><NotLinked /></Shell>;

  const mine = me ? tools.filter((t) => (t.status === 'ute' || t.status === 'saknas') && t.holderId === me.id).sort((a, b) => (b.since ?? 0) - (a.since ?? 0)) : [];
  const cars = me ? locations.filter((l) => l.kind === 'bil' && l.active && l.driverId === me.id) : [];
  const results = q.trim().length >= 1 ? searchTools(tools, q, 8) : [];
  const low = consumables.filter(lowStock).length;

  return (
    <Shell>
      <h1 className="text-[22px] font-bold text-slate-900">Hej {firstName(me?.name ?? userName)}</h1>
      <p className="text-[13.5px] text-slate-500">{me?.title ? `${me.title} · ` : ''}{orgName}</p>
      {!me && (
        <p className="mt-3 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-[13px] text-amber-800">
          Ditt konto är inte kopplat till en person i registret. Du kan scanna och registrera åt andra.
        </p>
      )}

      <div className="mt-5">
        <button
          onClick={() => setScan(scan === 'closed' ? (hasCamera ? 'camera' : 'manual') : 'closed')}
          className="w-full flex items-center justify-center gap-2.5 h-16 rounded-2xl bg-blue-600 text-white text-[17px] font-semibold shadow-lg shadow-blue-600/25 active:bg-blue-700 cursor-pointer"
        >
          {hasCamera ? <Camera className="w-6 h-6" /> : <ScanQrCode className="w-6 h-6" />} Skanna verktyg
        </button>
        {scan === 'manual' ? <NumberEntry autoFocus={!wantsScan} /> : (
          <p className="mt-2 text-center text-[12.5px] text-slate-500">Skanna QR-koden och välj projekt, sen är det klart.</p>
        )}
        {scan === 'camera' && <CameraScanner onClose={() => setScan('closed')} onManual={() => setScan('manual')} />}
      </div>

      {cars.map((car) => {
        const inCar = tools.filter((t) => t.status === 'inne' && t.locationId === car.id).length;
        return (
          <Link key={car.id} href="/mobil/bil" className="mt-4 flex items-center gap-3 p-3.5 rounded-2xl bg-white border border-slate-200 active:bg-slate-50">
            <span className="w-11 h-11 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center"><Car className="w-5 h-5" /></span>
            <span className="flex-1 min-w-0">
              <span className="block text-[15px] font-semibold text-slate-900">Min bil · {car.name}</span>
              <span className="block text-[12.5px] text-slate-500">{inCar} verktyg i bilen{car.regNumber ? ` · ${car.regNumber}` : ''}</span>
            </span>
            <ChevronRight className="w-4 h-4 text-slate-300" />
          </Link>
        );
      })}

      {consumables.length > 0 && (
        <Link href="/mobil/forbrukning" className="mt-3 flex items-center gap-3 p-3.5 rounded-2xl bg-white border border-slate-200 active:bg-slate-50">
          <span className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center"><Package className="w-5 h-5" /></span>
          <span className="flex-1 min-w-0">
            <span className="block text-[15px] font-semibold text-slate-900">Hämta förbrukning</span>
            <span className="block text-[12.5px] text-slate-500">Sågblad, kapskivor, borr…{manage && low > 0 ? ` · ${low} snart slut` : ''}</span>
          </span>
          <ChevronRight className="w-4 h-4 text-slate-300" />
        </Link>
      )}

      {me && (
        <section className="mt-7">
          <h2 className="flex items-baseline justify-between text-[15px] font-semibold text-slate-900 mb-2.5">
            Mina verktyg <span className="text-[13px] font-medium text-slate-400">{mine.length} st</span>
          </h2>
          {mine.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-300 p-5 text-center text-[13.5px] text-slate-500">
              Du har inga verktyg på dig just nu.
            </p>
          ) : (
            <ul className="space-y-2">
              {mine.map((t) => <MyToolRow key={t.id} tool={t} now={now} />)}
            </ul>
          )}
        </section>
      )}

      <section className="mt-7">
        <h2 className="text-[15px] font-semibold text-slate-900 mb-2.5">Var finns…?</h2>
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Sök nummer, namn eller typ"
            aria-label="Sök verktyg"
            className="w-full h-12 pl-10 pr-3 rounded-xl bg-white border border-slate-200 text-[15px] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400"
          />
        </div>
        {results.length > 0 && (
          <ul className="mt-2 rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100 overflow-hidden">
            {results.map((t) => <WhereRow key={t.id} tool={t} />)}
          </ul>
        )}
        {q.trim().length >= 1 && results.length === 0 && <p className="mt-2 text-[13px] text-slate-500">Inga träffar.</p>}
      </section>
    </Shell>
  );
}

function MyToolRow({ tool, now }: { tool: Tool; now: number }) {
  const lk = useLookups();
  return (
    <li>
      <Link href={`/v/${tool.id}`} className="flex items-center gap-3 p-3 rounded-2xl bg-white border border-slate-200 active:bg-slate-50">
        <ToolIcon category={tool.category} className="w-11 h-11" iconClass="w-5 h-5" />
        <span className="flex-1 min-w-0">
          <span className="block text-[15px] font-semibold text-slate-900 truncate">{tool.name}</span>
          <span className="flex items-center gap-1.5 text-[12.5px] text-slate-500 mt-0.5">
            {tool.number} · <ProjectTag project={lk.project.get(tool.projectId ?? '')} /> {tool.since ? `· ${timeAgo(tool.since, now)}` : ''}
            {tool.status === 'saknas' && <span className="text-red-600 font-semibold">· saknas</span>}
          </span>
        </span>
        <ChevronRight className="w-4 h-4 text-slate-300" />
      </Link>
    </li>
  );
}

function WhereRow({ tool }: { tool: Tool }) {
  const lk = useLookups();
  const now = useVerktyg((s) => s.now);
  const holder = tool.status === 'ute' ? lk.person.get(tool.holderId ?? '') : null;
  return (
    <li className="flex items-center gap-3 px-3.5 py-3">
      <Link href={`/v/${tool.id}`} className="flex-1 min-w-0 flex items-center gap-3">
        <ToolIcon category={tool.category} />
        <span className="min-w-0">
          <span className="block text-[14px] font-semibold text-slate-900 truncate">{tool.name} <span className="text-slate-400 font-medium text-[12px]">{tool.number}</span></span>
          <span className="block text-[12.5px] text-slate-500 truncate">
            {whereText(tool, lk)}{tool.status === 'ute' && tool.since ? ` · ${timeAgo(tool.since, now)}` : ''}
          </span>
        </span>
      </Link>
      {holder?.phone ? (
        <a href={telHref(holder.phone)} className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0" aria-label={`Ring ${holder.name}`}>
          <Phone className="w-4 h-4" />
        </a>
      ) : <StatusBadge tool={tool} />}
    </li>
  );
}
