'use client';

import { Fragment, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Download, PackagePlus, Pencil, Search, X } from 'lucide-react';
import Header from '@/components/layout/Header';
import { useCanManage, useVerktyg } from '@/lib/verktyg/store';
import { DAY, formatDateTime } from '@/lib/verktyg/format';
import { exportToCsv } from '@/lib/csv';
import {
  Avatar, Card, EVENT_ICON, EventIcon, ProjectTag, ToolIcon, describeEvent, registeredBy, useLookups, type Lookups,
} from '@/components/verktyg/ui';
import { EventExtras } from '@/components/verktyg/events';
import { ToolDetails, ToolNow, ToolQr, useToolHistory } from '@/components/verktyg/ToolDrawer';
import { ToolForm } from '@/components/verktyg/tool-form';
import type { Consumable, EventType, Movement, Tool, ToolEvent } from '@/lib/verktyg/types';

type Filter = 'alla' | 'rorelser' | 'service' | 'noter';

const FILTERS: { id: Filter; label: string; test: (e: ToolEvent) => boolean }[] = [
  { id: 'alla', label: 'Alla', test: () => true },
  { id: 'rorelser', label: 'Uttag och retur', test: (e) => (['uttag', 'overlamning', 'byt_projekt', 'retur', 'flytt'] as EventType[]).includes(e.type) },
  { id: 'service', label: 'Service och skador', test: (e) => (['service', 'saknas', 'skada', 'atgardad'] as EventType[]).includes(e.type) },
  { id: 'noter', label: 'Anteckningar och bilder', test: (e) => !!e.note || e.photos.length > 0 },
];

/** The history is read up to this many events (see loadToolHistory). */
const HISTORY_LIMIT = 500;

export default function ToolPage() {
  const { id } = useParams<{ id: string }>();
  const tool = useVerktyg((s) => s.tools.find((t) => t.id === id));

  if (!tool) {
    return (
      <>
        <Header title="Verktyget finns inte" subtitle="Verktyg & maskiner" />
        <main className="flex-1 overflow-y-auto bg-slate-50/60 p-3 sm:p-6">
          <BackLink />
          <Card className="mt-4 p-6 max-w-lg">
            <p className="text-[14px] font-semibold text-slate-900">Verktyget finns inte i registret</p>
            <p className="mt-1 text-[13px] text-slate-500">Det kan ha tagits bort, eller så är länken fel.</p>
          </Card>
        </main>
      </>
    );
  }
  return <ToolView tool={tool} />;
}

function BackLink() {
  return (
    <Link href="/verktyg/lista" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-500 hover:text-slate-800">
      <ArrowLeft className="w-4 h-4" aria-hidden /> Alla verktyg
    </Link>
  );
}

function ToolView({ tool }: { tool: Tool }) {
  const now = useVerktyg((s) => s.now);
  const movements = useVerktyg((s) => s.movements);
  const consumables = useVerktyg((s) => s.consumables);
  const manage = useCanManage();
  const lk = useLookups();
  const { history, loaded } = useToolHistory(tool.id);
  const [editing, setEditing] = useState(false);

  const stats = useMemo(() => toolStats(history, tool, now), [history, tool, now]);
  const withTool = useMemo(() => {
    const ids = new Set(history.map((e) => e.id));
    const map = new Map<string, Movement[]>();
    for (const m of movements) {
      if (!m.toolEventId || !ids.has(m.toolEventId)) continue;
      map.set(m.toolEventId, [...(map.get(m.toolEventId) ?? []), m]);
    }
    return map;
  }, [history, movements]);

  const exportHistory = () => {
    exportToCsv(`historik-${tool.number || tool.name}.csv`, history.map((e) => ({
      Datum: new Date(e.ts).toLocaleString('sv-SE'),
      Händelse: EVENT_ICON[e.type].label,
      Person: personName(e.personId, lk),
      'Från person': e.fromPersonId ? personName(e.fromPersonId, lk) : '',
      Projekt: [lk.project.get(e.projectId ?? '')?.code, lk.project.get(e.projectId ?? '')?.name].filter(Boolean).join(' '),
      Plats: lk.location.get(e.locationId ?? '')?.name ?? '',
      'Registrerad av': registeredBy(e, lk),
      Anteckning: e.note ?? '',
      Bilder: e.photos.length,
    })));
  };

  return (
    <>
      <Header title={tool.name} subtitle={`${tool.number} · Verktyg & maskiner`} />
      <main className="flex-1 overflow-y-auto bg-slate-50/60">
        <div className="p-3 sm:p-6 space-y-4">
          <BackLink />
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start">
            <div className="space-y-5 min-w-0">
              <Card className="p-4 sm:p-5">
                <div className="flex items-start gap-4">
                  <ToolIcon category={tool.category} className="w-14 h-14" iconClass="w-6 h-6" />
                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] font-semibold text-slate-400 uppercase tracking-wider truncate">
                      {tool.number}{tool.category ? ` · ${tool.category}` : ''}
                    </p>
                    <h1 className="text-[22px] font-bold text-slate-900 leading-tight">{tool.name}</h1>
                    {(tool.brand || tool.model) && <p className="mt-0.5 text-[13px] text-slate-500">{[tool.brand, tool.model].filter(Boolean).join(' ')}</p>}
                  </div>
                  {manage && (
                    <button onClick={() => setEditing(true)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-[12.5px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                      <Pencil className="w-3.5 h-3.5" aria-hidden /> Redigera
                    </button>
                  )}
                </div>
                <div className="mt-4 space-y-3">
                  <ToolNow tool={tool} history={history} />
                </div>
              </Card>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                <Stat label="Uttag" value={stats.uttag} />
                <Stat label="Tid ute totalt" value={stats.outText} />
                <Stat label="Personer" value={stats.people.length} />
                <Stat label="Projekt" value={stats.projects.length} />
                <Stat label="Service" value={stats.service} />
                <Stat label="Skador" value={stats.damage} />
              </div>

              <History
                tool={tool}
                history={history}
                loaded={loaded}
                withTool={withTool}
                consumables={consumables}
                onExport={exportHistory}
              />
            </div>

            <aside className="space-y-4">
              <Card className="p-4">
                <h2 className="text-[13px] font-semibold text-slate-900 mb-3">Uppgifter</h2>
                <ToolDetails tool={tool} />
              </Card>
              <Card className="p-4">
                <ToolQr tool={tool} />
              </Card>
              <Card className="p-4">
                <h2 className="text-[13px] font-semibold text-slate-900 mb-3">Har använts av</h2>
                {stats.people.length === 0 ? <p className="text-[12.5px] text-slate-500">Har inte lämnats ut ännu.</p> : (
                  <ul className="space-y-2">
                    {stats.people.slice(0, 6).map(([pid, n]) => {
                      const p = lk.person.get(pid);
                      return (
                        <li key={pid} className="flex items-center gap-2.5">
                          {p ? <Avatar person={p} /> : <span className="w-7 h-7 rounded-full bg-slate-100 shrink-0" aria-hidden />}
                          <span className="flex-1 min-w-0 text-[13px] text-slate-800 truncate">{p?.name ?? 'Borttagen person'}</span>
                          <span className="text-[12px] text-slate-500 tabular-nums">{n} {n === 1 ? 'gång' : 'gånger'}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {stats.projects.length > 0 && (
                  <>
                    <h2 className="text-[13px] font-semibold text-slate-900 mt-5 mb-3">På projekt</h2>
                    <ul className="space-y-2">
                      {stats.projects.slice(0, 6).map(([pid, n]) => {
                        const p = lk.project.get(pid);
                        return (
                          <li key={pid} className="flex items-center gap-2.5">
                            <ProjectTag project={p} className="min-w-10 justify-center" />
                            <span className="flex-1 min-w-0 text-[13px] text-slate-800 truncate">{p?.name || p?.code || 'Borttaget projekt'}</span>
                            <span className="text-[12px] text-slate-500 tabular-nums">{n} {n === 1 ? 'gång' : 'gånger'}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}
              </Card>
            </aside>
          </div>
        </div>
      </main>
      {editing && <ToolForm tool={tool} onClose={() => setEditing(false)} />}
    </>
  );
}

function History({ tool, history, loaded, withTool, consumables, onExport }: {
  tool: Tool;
  history: ToolEvent[];
  loaded: boolean;
  withTool: Map<string, Movement[]>;
  consumables: Consumable[];
  onExport: () => void;
}) {
  const lk = useLookups();
  const [filter, setFilter] = useState<Filter>('alla');
  const [q, setQ] = useState('');

  const term = q.trim().toLocaleLowerCase('sv');
  const test = FILTERS.find((f) => f.id === filter)!.test;
  const shown = history.filter((e) => test(e) && (!term || searchText(e, lk).includes(term)));
  const months = groupByMonth(shown);
  const showCreated = filter === 'alla' && !term && tool.createdAt > 0;
  const consumable = new Map(consumables.map((c) => [c.id, c]));

  return (
    <Card>
      <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-slate-100 space-y-3">
        <div className="flex items-center gap-3">
          <h2 className="flex-1 text-[15px] font-semibold text-slate-900">
            Historik <span className="text-slate-400 font-medium">{history.length}</span>
          </h2>
          {history.length > 0 && (
            <button onClick={onExport} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12.5px] font-medium text-slate-600 hover:bg-slate-100 cursor-pointer">
              <Download className="w-3.5 h-3.5" aria-hidden /> Exportera
            </button>
          )}
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Visa">
            {FILTERS.map((f) => {
              const n = history.filter(f.test).length;
              return (
                <button
                  key={f.id}
                  onClick={() => setFilter(f.id)}
                  aria-pressed={filter === f.id}
                  className={`px-2.5 py-1 rounded-full text-[12px] font-medium border transition-colors cursor-pointer ${filter === f.id ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'}`}
                >
                  {f.label} <span className={filter === f.id ? 'text-white/60' : 'text-slate-400'}>{n}</span>
                </button>
              );
            })}
          </div>
          <div className="relative sm:ml-auto sm:w-56">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" aria-hidden />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Sök person, projekt, text"
              aria-label="Sök i historiken"
              className="w-full pl-8 pr-7 py-1.5 text-[12.5px] bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
            />
            {q && (
              <button onClick={() => setQ('')} className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-slate-400 hover:text-slate-600 cursor-pointer" aria-label="Rensa sökningen">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="px-4 sm:px-5 py-4">
        {!loaded && history.length === 0 ? (
          <p className="text-[13px] text-slate-400">Hämtar historiken…</p>
        ) : shown.length === 0 && !showCreated ? (
          <p className="text-[13px] text-slate-500">{history.length === 0 ? 'Ingen historik ännu.' : 'Inga händelser matchar.'}</p>
        ) : (
          <ol className="relative before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-px before:bg-slate-100">
            {months.map(([label, events]) => (
              <Fragment key={label}>
                <li className="relative pl-11 pt-1 pb-3 first:pt-0">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</span>
                </li>
                {events.map((e) => {
                  const d = describeEvent(e, lk, false);
                  const extra = withTool.get(e.id) ?? [];
                  return (
                    <li key={e.id} className="relative flex gap-3 pb-4">
                      <EventIcon type={e.type} />
                      <div className="min-w-0 flex-1 pt-0.5">
                        <p className="text-[13.5px] text-slate-700 leading-snug">{d.title}</p>
                        <p className="text-[11.5px] text-slate-400 mt-0.5">{formatDateTime(e.ts)} · {d.meta}</p>
                        {extra.length > 0 && (
                          <p className="mt-1 text-[12px] text-slate-500">
                            Följde med: {extra.map((m) => {
                              const c = consumable.get(m.consumableId);
                              return `${Math.abs(m.delta)} ${c?.unit ?? 'st'} ${c?.name ?? 'förbrukning'}`;
                            }).join(', ')}
                          </p>
                        )}
                        <EventExtras e={e} />
                      </div>
                    </li>
                  );
                })}
              </Fragment>
            ))}
            {showCreated && (
              <li className="relative flex gap-3">
                <span className="inline-flex items-center justify-center rounded-lg shrink-0 bg-slate-100 text-slate-500 w-8 h-8">
                  <PackagePlus className="w-4 h-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <p className="text-[13.5px] text-slate-700 leading-snug">Lades in i registret</p>
                  <p className="text-[11.5px] text-slate-400 mt-0.5">{new Date(tool.createdAt).toLocaleDateString('sv-SE', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                </div>
              </li>
            )}
          </ol>
        )}
        {history.length >= HISTORY_LIMIT && (
          <p className="mt-3 text-[12px] text-slate-400">Visar de senaste {HISTORY_LIMIT} händelserna.</p>
        )}
      </div>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl bg-white border border-slate-200/80 px-3 py-2.5 min-w-0">
      <p className="text-[19px] font-bold text-slate-900 tabular-nums leading-none truncate">{value}</p>
      <p className="text-[11.5px] text-slate-500 mt-1 truncate">{label}</p>
    </div>
  );
}

function personName(id: string | null, lk: Lookups) {
  return id ? lk.person.get(id)?.name ?? 'okänd' : '';
}

/** Everything a search in the history can match: people, project, place and note. */
function searchText(e: ToolEvent, lk: Lookups): string {
  const project = lk.project.get(e.projectId ?? '');
  return [
    personName(e.personId, lk), personName(e.fromPersonId, lk), registeredBy(e, lk),
    project?.code, project?.name, project?.place, lk.location.get(e.locationId ?? '')?.name,
    EVENT_ICON[e.type].label, e.note,
  ].filter(Boolean).join(' ').toLocaleLowerCase('sv');
}

/** Events (newest first) under a heading per month, e.g. "December 2026". */
function groupByMonth(events: ToolEvent[]): [string, ToolEvent[]][] {
  const groups: [string, ToolEvent[]][] = [];
  for (const e of events) {
    const label = new Date(e.ts).toLocaleDateString('sv-SE', { month: 'long', year: 'numeric' });
    const nice = label.charAt(0).toLocaleUpperCase('sv') + label.slice(1);
    const last = groups[groups.length - 1];
    if (last && last[0] === nice) last[1].push(e); else groups.push([nice, [e]]);
  }
  return groups;
}

/** Counts from the history: withdrawals, time out, who used it and where, service and damage. */
function toolStats(history: ToolEvent[], tool: Tool, now: number) {
  const people = new Map<string, number>();
  const projects = new Map<string, number>();
  let uttag = 0;
  let service = 0;
  let damage = 0;
  let outMs = 0;
  let outStart: number | null = null;
  for (const e of [...history].sort((a, b) => a.ts - b.ts)) {
    if (e.type === 'uttag' || e.type === 'overlamning') {
      uttag++;
      if (e.personId) people.set(e.personId, (people.get(e.personId) ?? 0) + 1);
      if (e.projectId) projects.set(e.projectId, (projects.get(e.projectId) ?? 0) + 1);
      outStart ??= e.ts;
    } else if (e.type === 'byt_projekt') {
      if (e.projectId) projects.set(e.projectId, (projects.get(e.projectId) ?? 0) + 1);
    } else if (e.type === 'retur' || e.type === 'flytt' || e.type === 'service' || e.type === 'saknas') {
      if (outStart !== null) { outMs += e.ts - outStart; outStart = null; }
      if (e.type === 'service') service++;
    } else if (e.type === 'skada') {
      damage++;
    }
  }
  if (outStart !== null && tool.status === 'ute') outMs += Math.max(0, now - outStart);
  const days = outMs / DAY;
  const outText = outMs === 0 ? '0' : days < 1 ? `${Math.max(1, Math.round(outMs / 3_600_000))} tim` : `${Math.round(days)} ${Math.round(days) === 1 ? 'dag' : 'dagar'}`;
  const byCount = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1]);
  return { uttag, service, damage, outText, people: byCount(people), projects: byCount(projects) };
}
