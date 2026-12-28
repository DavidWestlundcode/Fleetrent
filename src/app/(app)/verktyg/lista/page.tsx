'use client';

import { Suspense, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search, X, Plus, Upload, Download } from 'lucide-react';
import Header from '@/components/layout/Header';
import { useCan, useVerktyg } from '@/lib/verktyg/store';
import { DAY, compareNumbers, normalizeNumber } from '@/lib/verktyg/format';
import { exportToCsv } from '@/lib/csv';
import { Avatar, Card, WHERE, useLookups, whereOf, whereText } from '@/components/verktyg/ui';
import { LONG_DAYS, ToolTable } from '@/components/verktyg/tables';
import { ToolDrawer } from '@/components/verktyg/ToolDrawer';
import { ToolForm } from '@/components/verktyg/tool-form';
import { ImportDialog } from '@/components/verktyg/ImportDialog';

type StatusFilter = 'alla' | 'forrad' | 'bil' | 'ute' | 'lange' | 'service' | 'saknas' | 'skada';

export default function VerktygListPage() {
  return (
    <Suspense fallback={null}>
      <ToolList />
    </Suspense>
  );
}

function ToolList() {
  const router = useRouter();
  const params = useSearchParams();
  const { tools, projects, now } = useVerktyg();
  const manage = useCan('verktyg');
  const lk = useLookups();

  const status = (params.get('status') as StatusFilter | null) ?? 'alla';
  const category = params.get('kategori') ?? '';
  const projectId = params.get('projekt') ?? '';
  const personId = params.get('person') ?? '';
  const placeId = params.get('plats') ?? '';
  const [q, setQ] = useState('');
  const [toolId, setToolId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(params.has('importera'));

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value && !(key === 'status' && value === 'alla')) next.set(key, value); else next.delete(key);
    next.delete('importera');
    router.replace(`/verktyg/lista${next.toString() ? `?${next}` : ''}`, { scroll: false });
  };

  const categories = useMemo(() => Array.from(new Set(tools.map((t) => t.category).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'sv')), [tools]);
  const isLong = (t: (typeof tools)[number]) => t.status === 'ute' && !!t.outSince && now - t.outSince > LONG_DAYS * DAY;

  const matchStatus = (t: (typeof tools)[number], s: StatusFilter) => {
    if (s === 'alla') return true;
    if (s === 'lange') return isLong(t);
    if (s === 'skada') return !!t.damageNote;
    return whereOf(t, lk) === s;
  };

  const term = q.trim().toLowerCase();
  const rows = tools
    .filter((t) => matchStatus(t, status))
    .filter((t) => !category || t.category === category)
    .filter((t) => !projectId || (t.status === 'ute' && t.projectId === projectId))
    .filter((t) => !personId || (t.status === 'ute' && t.holderId === personId))
    .filter((t) => !placeId || (t.status === 'inne' && t.locationId === placeId))
    .filter((t) => {
      if (!term) return true;
      const holder = lk.person.get(t.holderId ?? '')?.name ?? '';
      const proj = lk.project.get(t.projectId ?? '')?.code ?? '';
      const loc = lk.location.get(t.locationId ?? '')?.name ?? '';
      return normalizeNumber(t.number).includes(normalizeNumber(term))
        || [t.name, t.category, t.brand, t.model, t.serial, holder, proj, loc].some((v) => v.toLowerCase().includes(term));
    })
    .sort(compareNumbers);

  const chips: { id: StatusFilter; label: string }[] = [
    { id: 'alla', label: 'Alla' },
    { id: 'forrad', label: WHERE.forrad.label },
    { id: 'bil', label: 'I servicebil' },
    { id: 'ute', label: WHERE.ute.label },
    { id: 'lange', label: `Ute > ${LONG_DAYS} dagar` },
    { id: 'service', label: WHERE.service.label },
    { id: 'saknas', label: WHERE.saknas.label },
    { id: 'skada', label: 'Skadeanmälda' },
  ];
  const person = lk.person.get(personId);
  const place = lk.location.get(placeId);

  const exportCsv = () => exportToCsv(`verktyg-${new Date().toISOString().slice(0, 10)}.csv`, rows.map((t) => ({
    Nummer: t.number,
    Namn: t.name,
    Kategori: t.category,
    Märke: t.brand,
    Modell: t.model,
    Serienummer: t.serial,
    Status: whereText(t, lk),
    Projekt: t.status === 'ute' ? lk.project.get(t.projectId ?? '')?.code ?? '' : '',
    'Hör hemma i': lk.location.get(t.homeLocationId ?? '')?.name ?? '',
    Inköpspris: t.purchasePrice || '',
    Inköpsdatum: t.purchaseDate ?? '',
    Skada: t.damageNote ?? '',
  })));

  return (
    <>
      <Header
        title="Verktyg & maskiner"
        subtitle={`${tools.length} i registret`}
        actions={
          <>
            <button onClick={exportCsv} disabled={!rows.length} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-[12.5px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap cursor-pointer">
              <Download className="w-3.5 h-3.5" /> Exportera
            </button>
            {manage && (
              <>
                <button onClick={() => setImporting(true)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-[12.5px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer">
                  <Upload className="w-3.5 h-3.5" /> Importera
                </button>
                <button onClick={() => setCreating(true)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-[12.5px] font-semibold hover:bg-blue-700 whitespace-nowrap cursor-pointer">
                  <Plus className="w-3.5 h-3.5" /> Nytt verktyg
                </button>
              </>
            )}
          </>
        }
      />
      <main className="flex-1 overflow-y-auto bg-slate-50/60">
        <div className="p-3 sm:p-6">
          <Card>
            <div className="p-4 border-b border-slate-100 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" aria-hidden />
                  <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Sök nummer, namn, serienummer, person…"
                    aria-label="Sök verktyg"
                    className="w-full pl-8 pr-3 py-2 text-[13px] bg-slate-50 border border-slate-200 rounded-lg placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400"
                  />
                </div>
                <select value={category} onChange={(e) => setParam('kategori', e.target.value)} aria-label="Kategori" className="px-3 py-2 text-[13px] bg-white border border-slate-200 rounded-lg text-slate-700">
                  <option value="">Alla kategorier</option>
                  {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <select value={projectId} onChange={(e) => setParam('projekt', e.target.value)} aria-label="Projekt" className="px-3 py-2 text-[13px] bg-white border border-slate-200 rounded-lg text-slate-700">
                  <option value="">Alla projekt</option>
                  {projects.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.code}{p.name ? ` – ${p.name}` : ''}</option>)}
                </select>
                {person && (
                  <button onClick={() => setParam('person', '')} className="inline-flex items-center gap-1.5 pl-1.5 pr-2 py-1.5 rounded-lg bg-slate-100 text-[12.5px] text-slate-700 cursor-pointer">
                    <Avatar person={person} size="w-5 h-5 text-[9px]" /> {person.name} <X className="w-3 h-3" />
                  </button>
                )}
                {place && (
                  <button onClick={() => setParam('plats', '')} className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-slate-100 text-[12.5px] text-slate-700 cursor-pointer">
                    {place.name} <X className="w-3 h-3" />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {chips.map((c) => {
                  const count = tools.filter((t) => matchStatus(t, c.id)).length;
                  if (count === 0 && c.id !== 'alla' && status !== c.id) return null;
                  return (
                    <button
                      key={c.id}
                      onClick={() => setParam('status', c.id)}
                      className={`px-2.5 py-1 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${status === c.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                    >
                      {c.label} <span className="tabular-nums opacity-60">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <ToolTable tools={rows} onTool={setToolId} showDays={status === 'lange'} empty={tools.length ? 'Inga verktyg matchar.' : 'Registret är tomt. Lägg till verktyg eller importera från Excel.'} />
            <p className="px-5 py-3 text-[12px] text-slate-400 border-t border-slate-100">Visar {rows.length} av {tools.length}</p>
          </Card>
        </div>
      </main>
      {toolId && <ToolDrawer toolId={toolId} onClose={() => setToolId(null)} />}
      {creating && <ToolForm onClose={() => setCreating(false)} onSaved={(t) => setToolId(t.id)} />}
      {importing && manage && <ImportDialog onClose={() => { setImporting(false); if (params.has('importera')) setParam('importera', ''); }} />}
    </>
  );
}
