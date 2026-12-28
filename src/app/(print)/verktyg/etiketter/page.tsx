'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { ChevronLeft, Printer } from 'lucide-react';
import { useCan, useVerktyg } from '@/lib/verktyg/store';
import { compareNumbers, toolQrUrl } from '@/lib/verktyg/format';

// Printable QR labels: 3 × 7 per A4 sheet. The code holds the tool's fixed id
// (https://www.fleetos.se/v/<id>), so a label keeps working if the number is changed.

const PER_SHEET = 21;

export default function EtiketterPage() {
  return (
    <Suspense fallback={null}>
      <Allowed />
    </Suspense>
  );
}

function Allowed() {
  if (useCan('etiketter')) return <Etiketter />;
  return (
    <div className="min-h-dvh bg-slate-50 flex items-center justify-center p-6 text-center">
      <div className="max-w-sm">
        <p className="text-[15px] font-semibold text-slate-900">Du har inte behörighet att skriva ut etiketter</p>
        <p className="mt-1 text-[13px] text-slate-500">En admin väljer vem som får det under Inställningar → Användare.</p>
        <Link href="/verktyg" className="inline-block mt-4 text-[13px] font-medium text-blue-600">Till översikten</Link>
      </div>
    </div>
  );
}

function Etiketter() {
  const params = useSearchParams();
  const { tools, locations, orgName } = useVerktyg();
  const single = params.get('id');
  const [sel, setSel] = useState(() => (single ? `id:${single}` : 'alla'));
  const [skip, setSkip] = useState(0);

  const categories = useMemo(() => Array.from(new Set(tools.map((t) => t.category).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'sv')), [tools]);
  const places = locations.filter((l) => l.active).sort((a, b) => (a.kind === b.kind ? a.sort - b.sort || a.name.localeCompare(b.name, 'sv') : a.kind === 'forrad' ? -1 : 1));

  const list = useMemo(() => {
    const sorted = [...tools].sort(compareNumbers);
    if (sel === 'alla') return sorted;
    if (sel.startsWith('id:')) return sorted.filter((t) => t.id === sel.slice(3));
    if (sel.startsWith('kat:')) return sorted.filter((t) => t.category === sel.slice(4));
    if (sel.startsWith('plats:')) return sorted.filter((t) => t.homeLocationId === sel.slice(6));
    return sorted;
  }, [tools, sel]);

  const blanks = Math.max(0, Math.min(PER_SHEET - 1, skip));
  const sheets = Math.ceil((list.length + blanks) / PER_SHEET);

  return (
    <div className="min-h-dvh bg-slate-100 print:bg-white">
      <style>{`
        @media print {
          @page { size: A4; margin: 10mm 8mm; }
          html, body { background: #fff !important; height: auto !important; }
          .no-print { display: none !important; }
        }
      `}</style>

      <div className="no-print sticky top-0 z-10 bg-white border-b border-slate-200">
        <div className="max-w-[210mm] mx-auto px-4 py-3 flex flex-wrap items-center gap-3">
          <Link href="/verktyg" className="flex items-center gap-1 text-[13px] font-medium text-slate-500 hover:text-slate-900">
            <ChevronLeft className="w-4 h-4" /> Verktyg
          </Link>
          <h1 className="text-[15px] font-semibold text-slate-900">QR-etiketter</h1>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <select
              value={sel}
              onChange={(e) => setSel(e.target.value)}
              aria-label="Vilka etiketter"
              className="px-3 py-2 text-[13px] bg-white border border-slate-200 rounded-lg text-slate-700"
            >
              <option value="alla">Alla verktyg ({tools.length} st)</option>
              {sel.startsWith('id:') && <option value={sel}>Bara {list[0]?.number ?? 'det valda'}</option>}
              {categories.length > 0 && (
                <optgroup label="Kategori">
                  {categories.map((c) => <option key={c} value={`kat:${c}`}>{c}</option>)}
                </optgroup>
              )}
              {places.length > 0 && (
                <optgroup label="Hör hemma i">
                  {places.map((l) => <option key={l.id} value={`plats:${l.id}`}>{l.name}</option>)}
                </optgroup>
              )}
            </select>
            <label className="flex items-center gap-1.5 text-[12.5px] text-slate-600">
              Hoppa över
              <input
                type="number" min={0} max={PER_SHEET - 1} value={skip}
                onChange={(e) => setSkip(Math.max(0, Math.min(PER_SHEET - 1, Number(e.target.value) || 0)))}
                className="w-14 px-2 py-1.5 text-[13px] border border-slate-200 rounded-lg"
              />
              etiketter
            </label>
            <button onClick={() => window.print()} disabled={list.length === 0} className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-[13px] font-semibold hover:bg-blue-700 disabled:bg-slate-300 cursor-pointer">
              <Printer className="w-4 h-4" /> Skriv ut
            </button>
          </div>
        </div>
        <p className="max-w-[210mm] mx-auto px-4 pb-2.5 text-[12px] text-slate-500">
          {list.length} etiketter på {sheets} ark (3 × 7 per A4). Använd ”Hoppa över” om arket redan är påbörjat.
          Skriv ut i 100 % skala, inte ”anpassa till sidan”.
        </p>
      </div>

      <div className="mx-auto w-[194mm] py-6 print:py-0">
        {list.length === 0 ? (
          <p className="no-print text-center text-[13px] text-slate-500 py-20">Inga verktyg i urvalet.</p>
        ) : (
          <div className="grid grid-cols-3 gap-[2mm] bg-white print:bg-transparent p-[3mm] print:p-0 shadow-sm print:shadow-none">
            {Array.from({ length: blanks }, (_, i) => <div key={`b${i}`} className="h-[37mm]" aria-hidden />)}
            {list.map((t) => (
              <div key={t.id} className="h-[37mm] rounded-[2mm] border border-dashed border-slate-300 print:border-slate-200 p-[2.5mm] flex items-center gap-[2.5mm] break-inside-avoid overflow-hidden">
                <QRCodeSVG value={toolQrUrl(t.id)} size={96} level="M" style={{ width: '25mm', height: '25mm', flexShrink: 0 }} />
                <div className="min-w-0 flex flex-col h-full py-[1mm]">
                  <p className="text-[6.5pt] font-bold uppercase tracking-wider text-slate-500 truncate">{orgName}</p>
                  <p className="mt-auto text-[17pt] font-extrabold text-slate-900 leading-none tracking-wide break-all">{t.number}</p>
                  <p className="mt-[1mm] text-[7.5pt] font-semibold text-slate-800 leading-tight line-clamp-2">{t.name}</p>
                  <p className="text-[6.5pt] text-slate-500 leading-tight mt-[0.5mm]">Skanna med mobilkameran</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
