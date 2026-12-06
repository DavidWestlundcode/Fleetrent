'use client';

import { useState } from 'react';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import { ChevronLeft, Printer } from 'lucide-react';
import { CATEGORIES, ORG, TOOLS } from '@/lib/demo-verktyg/data';

// Printable QR labels: 3 × 7 per A4 sheet. Each code opens /demo/verktyg/v/<nummer> on
// the address the sheet is printed from, so print from the address the customer will use.

const ONE_PER_CATEGORY = CATEGORIES.map((c) => TOOLS.find((t) => t.category === c)!);

export default function EtiketterPage() {
  const [origin] = useState(() => window.location.origin);
  const [sel, setSel] = useState(() => {
    const kod = new URLSearchParams(window.location.search).get('kod');
    return kod ? `kod:${kod}` : 'urval';
  });

  const tools = sel === 'alla' ? TOOLS
    : sel === 'urval' ? ONE_PER_CATEGORY
    : sel.startsWith('kod:') ? TOOLS.filter((t) => t.code === sel.slice(4))
    : TOOLS.filter((t) => t.category === sel);

  return (
    <div className="min-h-dvh bg-slate-100 print:bg-white">
      <style>{`
        @media print {
          @page { size: A4; margin: 10mm 8mm; }
          html, body { background: #fff !important; }
          .no-print { display: none !important; }
        }
      `}</style>

      <div className="no-print sticky top-0 z-10 bg-white border-b border-slate-200">
        <div className="max-w-[210mm] mx-auto px-4 py-3 flex flex-wrap items-center gap-3">
          <Link href="/demo/verktyg" className="flex items-center gap-1 text-[13px] font-medium text-slate-500 hover:text-slate-900">
            <ChevronLeft className="w-4 h-4" /> Demo
          </Link>
          <h1 className="text-[15px] font-semibold text-slate-900">QR-etiketter</h1>
          <select
            value={sel}
            onChange={(e) => setSel(e.target.value)}
            aria-label="Vilka etiketter"
            className="ml-auto px-3 py-2 text-[13px] bg-white border border-slate-200 rounded-lg text-slate-700"
          >
            <option value="urval">En per kategori ({ONE_PER_CATEGORY.length} st)</option>
            <option value="alla">Alla ({TOOLS.length} st)</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            {sel.startsWith('kod:') && <option value={sel}>{sel.slice(4)}</option>}
          </select>
          <button onClick={() => window.print()} className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-[13px] font-semibold hover:bg-blue-700 cursor-pointer">
            <Printer className="w-4 h-4" /> Skriv ut
          </button>
        </div>
        <p className="max-w-[210mm] mx-auto px-4 pb-2.5 text-[12px] text-slate-500">
          {tools.length} etiketter. Koderna pekar på <span className="font-mono text-slate-700">{origin}/demo/verktyg/v/…</span>
          {/localhost|127\.0\.0\.1/.test(origin) && <span className="text-amber-700"> · lokal adress, når inte en mobil</span>}
        </p>
      </div>

      <div className="mx-auto w-[194mm] py-6 print:py-0">
        <div className="grid grid-cols-3 gap-[2mm] bg-white print:bg-transparent p-[3mm] print:p-0 shadow-sm print:shadow-none">
          {tools.map((t) => (
            <div key={t.id} className="h-[37mm] rounded-[2mm] border border-dashed border-slate-300 p-[2.5mm] flex items-center gap-[2.5mm] break-inside-avoid overflow-hidden">
              <QRCodeSVG value={`${origin}/demo/verktyg/v/${t.code}`} size={96} level="M" style={{ width: '25mm', height: '25mm', flexShrink: 0 }} />
              <div className="min-w-0 flex flex-col h-full py-[1mm]">
                {/* eslint-disable-next-line @next/next/no-img-element -- plain img prints reliably */}
                <img src={ORG.logo} alt={ORG.name} style={{ height: '4mm', width: 'auto', alignSelf: 'flex-start' }} />
                <p className="mt-auto text-[17pt] font-extrabold text-slate-900 leading-none tracking-wide">{t.code}</p>
                <p className="mt-[1mm] text-[7.5pt] font-semibold text-slate-800 leading-tight line-clamp-2">{t.name}</p>
                <p className="text-[6.5pt] text-slate-500 leading-tight mt-[0.5mm]">Skanna med mobilkameran</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
