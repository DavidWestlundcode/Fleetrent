'use client';

import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Download, Image as ImageIcon, MessageSquareText, Search } from 'lucide-react';
import Header from '@/components/layout/Header';
import { useVerktyg } from '@/lib/verktyg/store';
import { DAY, formatDateTime, normalizeNumber } from '@/lib/verktyg/format';
import type { EventType } from '@/lib/verktyg/types';
import { EVENT_ICON, Card, inputCls, registeredBy, useLookups } from '@/components/verktyg/ui';
import { EventRow } from '@/components/verktyg/events';
import { ToolDrawer } from '@/components/verktyg/ToolDrawer';
import { exportToCsv } from '@/lib/csv';

const TYPES: EventType[] = ['uttag', 'overlamning', 'byt_projekt', 'retur', 'flytt', 'skada', 'atgardad', 'service', 'saknas'];
const PERIODS = [
  { id: '1', label: 'Idag', days: 1 },
  { id: '7', label: '7 dagar', days: 7 },
  { id: '30', label: '30 dagar', days: 30 },
  { id: 'all', label: 'Allt', days: 0 },
];
const PAGE = 100;

export default function HandelserPage() {
  return (
    <Suspense fallback={null}>
      <Handelser />
    </Suspense>
  );
}

function Handelser() {
  const params = useSearchParams();
  const { events, people, projects, now } = useVerktyg();
  const lk = useLookups();
  const [types, setTypes] = useState<Set<EventType>>(() => {
    const t = params.get('typ') as EventType | null;
    return new Set(t && TYPES.includes(t) ? [t] : []);
  });
  const [personId, setPersonId] = useState(params.get('person') ?? '');
  const [projectId, setProjectId] = useState(params.get('projekt') ?? '');
  const [period, setPeriod] = useState('30');
  const [q, setQ] = useState('');
  const [onlyExtras, setOnlyExtras] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [toolId, setToolId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const days = PERIODS.find((p) => p.id === period)?.days ?? 0;
    const startOfToday = new Date(now).setHours(0, 0, 0, 0);
    const from = days === 1 ? startOfToday : days ? now - days * DAY : 0;
    const needle = normalizeNumber(q);
    const text = q.trim().toLowerCase();
    return events.filter((e) => {
      if (e.ts < from) return false;
      if (types.size && !types.has(e.type)) return false;
      if (personId && e.personId !== personId && e.fromPersonId !== personId && e.byPersonId !== personId) return false;
      if (projectId && e.projectId !== projectId) return false;
      if (onlyExtras && !e.note && e.photos.length === 0) return false;
      if (text) {
        const t = lk.tool.get(e.toolId);
        const hay = `${t?.name ?? ''} ${t?.category ?? ''} ${e.note ?? ''}`.toLowerCase();
        if (!(t && normalizeNumber(t.number).includes(needle)) && !hay.includes(text)) return false;
      }
      return true;
    });
  }, [events, types, personId, projectId, period, q, onlyExtras, lk, now]);

  const toggle = (t: EventType) => {
    setShown(PAGE);
    setTypes((prev) => {
      const next = new Set(prev);
      if (next.has(t)) next.delete(t); else next.add(t);
      return next;
    });
  };

  const exportCsv = () => {
    exportToCsv(`handelser-${new Date().toISOString().slice(0, 10)}.csv`, filtered.map((e) => {
      const t = lk.tool.get(e.toolId);
      return {
        Tid: formatDateTime(e.ts),
        Typ: EVENT_ICON[e.type].label,
        Nummer: t?.number ?? '',
        Verktyg: t?.name ?? '',
        Person: lk.person.get(e.personId ?? '')?.name ?? '',
        'Från person': lk.person.get(e.fromPersonId ?? '')?.name ?? '',
        Projekt: lk.project.get(e.projectId ?? '')?.code ?? '',
        Plats: lk.location.get(e.locationId ?? '')?.name ?? '',
        Anteckning: e.note ?? '',
        Bilder: e.photos.length,
        'Registrerad av': registeredBy(e, lk),
      };
    }));
  };

  const activePeople = people.filter((p) => p.active || p.id === personId).sort((a, b) => a.name.localeCompare(b.name, 'sv'));
  const projectList = projects.filter((p) => p.active || p.id === projectId).sort((a, b) => a.code.localeCompare(b.code, 'sv', { numeric: true }));
  const oldestLoaded = events.length ? events[events.length - 1].ts : null;

  return (
    <>
      <Header
        title="Händelser"
        subtitle="Allt som har hänt med verktygen, med anteckningar och bilder"
        actions={
          <button onClick={exportCsv} disabled={filtered.length === 0} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-[12.5px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap cursor-pointer">
            <Download className="w-3.5 h-3.5" /> Exportera
          </button>
        }
      />
      <main className="flex-1 overflow-y-auto bg-slate-50/60">
        <div className="p-3 sm:p-6 space-y-4">
          <Card className="p-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              {TYPES.map((t) => {
                const on = types.has(t);
                const Icon = EVENT_ICON[t].icon;
                return (
                  <button key={t} onClick={() => toggle(t)} aria-pressed={on} className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[12.5px] font-medium transition-colors cursor-pointer ${on ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                    <Icon className="w-3.5 h-3.5" aria-hidden /> {EVENT_ICON[t].label}
                  </button>
                );
              })}
              {types.size > 0 && <button onClick={() => setTypes(new Set())} className="px-2 text-[12.5px] text-blue-600 hover:underline cursor-pointer">Visa alla typer</button>}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
                <input value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE); }} placeholder="Nummer, verktyg eller anteckning" className={`${inputCls} pl-9`} aria-label="Sök" />
              </div>
              <select value={personId} onChange={(e) => { setPersonId(e.target.value); setShown(PAGE); }} className={inputCls} aria-label="Person">
                <option value="">Alla personer</option>
                {activePeople.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <select value={projectId} onChange={(e) => { setProjectId(e.target.value); setShown(PAGE); }} className={inputCls} aria-label="Projekt">
                <option value="">Alla projekt</option>
                {projectList.map((p) => <option key={p.id} value={p.id}>{p.code} {p.name}</option>)}
              </select>
              <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
                {PERIODS.map((p) => (
                  <button key={p.id} onClick={() => { setPeriod(p.id); setShown(PAGE); }} aria-pressed={period === p.id} className={`flex-1 rounded-md px-2 py-1 text-[12px] font-medium cursor-pointer ${period === p.id ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-800'}`}>
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-[12.5px] text-slate-600">
              <input type="checkbox" checked={onlyExtras} onChange={(e) => { setOnlyExtras(e.target.checked); setShown(PAGE); }} className="w-4 h-4" />
              Bara med anteckning eller bild
              <MessageSquareText className="w-3.5 h-3.5 text-amber-600" aria-hidden /><ImageIcon className="w-3.5 h-3.5 text-slate-400" aria-hidden />
            </label>
          </Card>

          <Card>
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
              <p className="text-[14px] font-semibold text-slate-900">{filtered.length} händelser</p>
              {oldestLoaded && period === 'all' && events.length >= 1500 && (
                <p className="text-[11.5px] text-slate-400">Visar de senaste 1 500. Äldre finns i varje verktygs historik.</p>
              )}
            </div>
            {filtered.length === 0 ? (
              <p className="p-10 text-center text-[13px] text-slate-400">Inga händelser matchar filtret.</p>
            ) : (
              <ul className="divide-y divide-slate-50">
                {filtered.slice(0, shown).map((e) => <EventRow key={e.id} e={e} onTool={setToolId} />)}
              </ul>
            )}
            {filtered.length > shown && (
              <div className="p-3 border-t border-slate-100 text-center">
                <button onClick={() => setShown((n) => n + PAGE)} className="text-[13px] font-medium text-blue-600 hover:underline cursor-pointer">
                  Visa fler ({filtered.length - shown} till)
                </button>
              </div>
            )}
          </Card>
        </div>
      </main>
      {toolId && <ToolDrawer toolId={toolId} onClose={() => setToolId(null)} />}
    </>
  );
}
