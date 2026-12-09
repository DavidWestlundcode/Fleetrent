'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { ScanQrCode, FolderKanban, CircleCheck, RotateCcw, Smartphone, ArrowLeftRight, Phone, Wrench, TriangleAlert } from 'lucide-react';
import { useDemo } from './store';
import { toolUrl } from './ToolDrawer';
import { CATEGORIES, TOOLS, type Tool } from '@/lib/demo-verktyg/data';

const PREFERRED = ['Kapmaskin', 'Bilningshammare', 'Kärnborr', 'Luftrenare', 'Borrhammare', 'Sabelsåg'];
const PHONE_HOME = '/demo/verktyg/mobil';

export function AnstalldView() {
  const router = useRouter();
  const { state } = useDemo();
  const [origin] = useState(() => window.location.origin);
  const [frame, setFrame] = useState({ src: PHONE_HOME, key: 0 });
  const [scanning, setScanning] = useState<Tool | null>(null);
  const scanTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(scanTimer.current), []);
  const isLocal = /localhost|127\.0\.0\.1/.test(origin);

  // A click on a label stands in for the phone camera: the frame opens the tool page, just as a
  // real scan would. Without the phone frame (narrow screens) the tool page opens here instead.
  const scan = (t: Tool) => {
    if (!window.matchMedia('(min-width: 1024px)').matches) {
      router.push(`/demo/verktyg/v/${t.code}`);
      return;
    }
    window.clearTimeout(scanTimer.current);
    setScanning(t);
    setFrame((f) => ({ src: `/demo/verktyg/v/${t.code}`, key: f.key + 1 }));
    scanTimer.current = window.setTimeout(() => setScanning(null), 1100);
  };

  // Three tools that are in the store room when the view opens, so scanning one shows "Ta ut".
  const [examples] = useState<Tool[]>(() => {
    const picked: Tool[] = [];
    for (const cat of [...PREFERRED, ...CATEGORIES]) {
      const t = TOOLS.find((x) => x.category === cat && state.get(x.id)?.status === 'forrad' && !picked.includes(x));
      if (t) picked.push(t);
      if (picked.length === 3) break;
    }
    return picked;
  });

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-10 items-start">
      <div className="hidden lg:block sticky top-20">
        <div className="w-[360px] h-[740px] rounded-[52px] bg-slate-900 p-3 shadow-2xl shadow-slate-900/30 ring-1 ring-slate-700">
          <div className="relative w-full h-full rounded-[40px] overflow-hidden bg-[#0B1120] flex flex-col">
            <div className="relative h-9 shrink-0 flex items-center justify-between px-7 text-[12px] font-semibold text-white" aria-hidden>
              <span>07:42</span>
              <span className="absolute left-1/2 top-2 -translate-x-1/2 w-24 h-6 rounded-full bg-black" />
              <span className="flex gap-1 items-center"><span className="w-4 h-2.5 rounded-[3px] border border-white/80" /></span>
            </div>
            <iframe key={frame.key} src={frame.src} title="FleetOS Verktyg i mobilen" className="w-full flex-1 bg-white" />
            {scanning && <ScanOverlay tool={scanning} />}
          </div>
        </div>
        <button onClick={() => setFrame((f) => ({ src: PHONE_HOME, key: f.key + 1 }))} className="mt-3 mx-auto flex items-center gap-1.5 text-[12.5px] text-slate-500 hover:text-slate-800 cursor-pointer">
          <RotateCcw className="w-3.5 h-3.5" /> Starta om mobilen
        </button>
      </div>

      <div className="space-y-6">
        <div>
          <h1 className="text-[26px] font-bold text-slate-900 tracking-tight">Så fungerar det för de anställda</h1>
          <p className="text-[15px] text-slate-500 mt-1.5 max-w-xl leading-relaxed">
            Allt sker i mobilens webbläsare. Ingen app att ladda ner och inget att installera.
          </p>
        </div>

        <ol className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { icon: ScanQrCode, title: 'Skanna', text: 'Rikta mobilkameran mot QR-koden på verktyget.' },
            { icon: FolderKanban, title: 'Välj projekt', text: 'Ditt projekt står först och är redan förvalt.' },
            { icon: CircleCheck, title: 'Klart', text: 'Ledningen ser direkt vem som har verktyget och var.' },
          ].map((s, i) => (
            <li key={s.title} className="rounded-2xl bg-white border border-slate-200/80 p-4">
              <span className="flex items-center gap-2 text-[12px] font-bold text-blue-600 uppercase tracking-wider">
                <s.icon className="w-4 h-4" /> Steg {i + 1}
              </span>
              <p className="text-[15px] font-semibold text-slate-900 mt-2">{s.title}</p>
              <p className="text-[13px] text-slate-500 mt-1 leading-relaxed">{s.text}</p>
            </li>
          ))}
        </ol>

        <ul className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[13px] text-slate-600">
          <li className="flex gap-2.5"><ArrowLeftRight className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" /> Lämna över ett verktyg till en kollega direkt på plats.</li>
          <li className="flex gap-2.5"><Phone className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" /> Se var ett verktyg finns och ring den som har det.</li>
          <li className="flex gap-2.5"><Wrench className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" /> Felanmäl trasiga verktyg så att de går till service.</li>
        </ul>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-white border border-slate-200/80 p-5 flex gap-4 items-center">
            <div className="p-2 rounded-xl border border-slate-200 shrink-0">
              <QRCodeSVG value={`${origin}/demo/verktyg/mobil`} size={112} level="M" />
            </div>
            <div>
              <p className="flex items-center gap-1.5 text-[14px] font-semibold text-slate-900"><Smartphone className="w-4 h-4" /> Testa i din egen mobil</p>
              <p className="text-[13px] text-slate-500 mt-1 leading-relaxed">Skanna koden med kameran för att öppna mobilvyn.</p>
              <Link href="/demo/verktyg/mobil" target="_blank" className="lg:hidden inline-block mt-2 text-[13px] font-medium text-blue-600">Öppna mobilvyn</Link>
            </div>
          </div>
          {isLocal && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-5 text-[13px] text-amber-800 leading-relaxed flex gap-2.5">
              <TriangleAlert className="w-4 h-4 shrink-0 mt-0.5" />
              Du kör demon lokalt. En mobil når inte localhost, så koderna fungerar först när demon ligger på en publik adress.
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-5">
          <p className="text-[14px] font-semibold text-slate-900">Skanna ett verktyg direkt från skärmen</p>
          <p className="text-[13px] text-slate-500 mt-1 leading-relaxed">
            <span className="hidden lg:inline">Klicka på en etikett så skannas den i mobilen till vänster. Välj projekt där och se den dyka upp hos ledningen.</span>
            <span className="lg:hidden">Så här ser etiketterna ut. Skanna en med mobilen, eller tryck på den, och se den dyka upp hos ledningen.</span>
          </p>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {examples.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => scan(t)}
                aria-label={`Skanna ${t.code}, ${t.name}`}
                className="rounded-xl border-2 border-slate-900 bg-white p-3 flex flex-col items-center text-center cursor-pointer transition hover:border-blue-600 hover:ring-4 hover:ring-blue-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200"
              >
                <QRCodeSVG value={toolUrl(t.code)} size={104} level="M" />
                <span className="block mt-2 text-[17px] font-extrabold text-slate-900 tracking-wide">{t.code}</span>
                <span className="block text-[12px] text-slate-500 leading-tight">{t.name}</span>
              </button>
            ))}
          </div>
          <Link href="/demo/verktyg/etiketter" target="_blank" className="inline-block mt-4 text-[13px] font-medium text-blue-600 hover:text-blue-700">
            Alla etiketter för utskrift
          </Link>
        </div>
      </div>
    </div>
  );
}

/** A brief camera view over the phone frame while a clicked label "scans". */
function ScanOverlay({ tool }: { tool: Tool }) {
  return (
    <div className="absolute inset-x-0 bottom-0 top-9 bg-black/85 flex flex-col items-center justify-center gap-5 animate-[scanfade_.15s_ease-out]" role="status">
      <style>{'@keyframes scanfade{from{opacity:0}to{opacity:1}}@keyframes scansweep{0%{top:10%}50%{top:88%}100%{top:10%}}'}</style>
      <div className="relative w-52 h-52">
        {['top-0 left-0 border-t-4 border-l-4 rounded-tl-2xl', 'top-0 right-0 border-t-4 border-r-4 rounded-tr-2xl', 'bottom-0 left-0 border-b-4 border-l-4 rounded-bl-2xl', 'bottom-0 right-0 border-b-4 border-r-4 rounded-br-2xl'].map((c) => (
          <span key={c} className={`absolute w-10 h-10 border-white ${c}`} />
        ))}
        <div className="absolute inset-6 rounded-xl bg-white flex items-center justify-center">
          <QRCodeSVG value={toolUrl(tool.code)} size={128} level="M" />
        </div>
        <span className="absolute left-3 right-3 h-0.5 rounded-full bg-emerald-400 shadow-[0_0_14px_3px_rgba(52,211,153,0.65)] animate-[scansweep_1.1s_ease-in-out] motion-reduce:hidden" />
      </div>
      <p className="text-[14px] font-semibold text-white">Läser QR-kod… <span className="text-emerald-400">{tool.code}</span></p>
    </div>
  );
}
