'use client';

import { useState } from 'react';
import Link from 'next/link';
import { LayoutDashboard, Warehouse, Smartphone, QrCode, RotateCcw } from 'lucide-react';
import { useDemo } from './_components/store';
import { SyncDot } from './_components/ui';
import { LedningView } from './_components/Ledning';
import { ForradView } from './_components/Forrad';
import { AnstalldView } from './_components/Anstalld';

type View = 'ledning' | 'forrad' | 'anstalld';

const VIEWS: { id: View; label: string; icon: React.ElementType }[] = [
  { id: 'ledning', label: 'Ledning', icon: LayoutDashboard },
  { id: 'forrad', label: 'Förråd', icon: Warehouse },
  { id: 'anstalld', label: 'Anställd', icon: Smartphone },
];

function initialView(): View {
  const v = new URLSearchParams(window.location.search).get('vy');
  return v === 'forrad' || v === 'anstalld' ? v : 'ledning';
}

export default function VerktygDemoPage() {
  const [view, setView] = useState<View>(initialView);

  const choose = (v: View) => {
    setView(v);
    window.scrollTo(0, 0);
    const url = new URL(window.location.href);
    if (v === 'ledning') url.searchParams.delete('vy');
    else url.searchParams.set('vy', v);
    window.history.replaceState(null, '', url);
  };

  return (
    <div className="min-h-dvh bg-slate-50">
      <DemoBar view={view} onChoose={choose} />
      {view === 'ledning' && <LedningView />}
      {view === 'forrad' && <ForradView />}
      {view === 'anstalld' && <AnstalldView />}
    </div>
  );
}

function DemoBar({ view, onChoose }: { view: View; onChoose: (v: View) => void }) {
  const { sync, reset } = useDemo();
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="sticky top-0 z-40 h-12 bg-[#060A14] text-white border-b border-white/10 flex items-center gap-3 px-3 sm:px-4">
      <div className="flex items-center gap-2 min-w-0">
        <span className="hidden sm:inline px-1.5 py-0.5 rounded bg-orange-500 text-[10px] font-bold uppercase tracking-wider text-black shrink-0">Demo</span>
        <span className="hidden lg:block text-[13px] text-slate-300 truncate">
          FleetOS Verktyg för <span className="text-white font-semibold">Strandcon AB</span>
        </span>
      </div>

      <div className="flex-1 flex justify-center">
        <div role="tablist" aria-label="Visa som" className="flex items-center gap-0.5 p-0.5 rounded-lg bg-white/[0.07]">
          <span className="hidden md:block text-[11px] text-slate-400 px-2">Visa som</span>
          {VIEWS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              role="tab"
              aria-selected={view === id}
              onClick={() => onChoose(id)}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-[12.5px] font-medium transition-colors cursor-pointer ${
                view === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden />
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-1 sm:gap-2 shrink-0 text-[12px] text-slate-300">
        <span className="hidden sm:inline-flex"><SyncDot sync={sync} /></span>
        <Link
          href="/demo/verktyg/etiketter"
          target="_blank"
          className="flex items-center gap-1.5 px-2 py-1.5 rounded-md hover:bg-white/[0.08] hover:text-white transition-colors"
          title="QR-etiketter för utskrift"
        >
          <QrCode className="w-3.5 h-3.5" aria-hidden />
          <span className="hidden xl:inline">Etiketter</span>
        </Link>
        {confirming ? (
          <span className="flex items-center gap-1">
            <button
              onClick={async () => { await reset(); setConfirming(false); }}
              className="px-2 py-1.5 rounded-md bg-red-500/90 text-white font-medium hover:bg-red-500 cursor-pointer"
            >
              Återställ
            </button>
            <button onClick={() => setConfirming(false)} className="px-2 py-1.5 rounded-md hover:bg-white/[0.08] cursor-pointer">Avbryt</button>
          </span>
        ) : (
          <button
            onClick={() => setConfirming(true)}
            className="flex items-center gap-1.5 px-2 py-1.5 rounded-md hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer"
            title="Återställ demon till startläget"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden />
            <span className="hidden xl:inline">Återställ</span>
          </button>
        )}
      </div>
    </div>
  );
}
