'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  LayoutDashboard, Wrench, FolderKanban, Users, History, QrCode, Search, X, ChevronRight, ChevronLeft,
  PackageOpen, Warehouse, TriangleAlert, Clock, CircleCheck,
} from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { useDemo } from './store';
import { ToolDrawer } from './ToolDrawer';
import { Avatar, EventIcon, ProjectTag, StatusBadge, SyncDot, ToolIcon, describeEvent, STATUS } from './ui';
import {
  CATEGORIES, MANAGER_ID, ORG, PEOPLE, PROJECTS, TOOLS, DAY, personById, projectById, toolById,
  daysSince, formatKr, timeAgo, type Category, type DemoEvent, type EventType, type Tool, type ToolState, type ToolStatus,
} from '@/lib/demo-verktyg/data';

type Tab = 'oversikt' | 'verktyg' | 'projekt' | 'personal' | 'handelser';
type StatusFilter = ToolStatus | 'alla' | 'lange';

interface Filters {
  status: StatusFilter;
  category: Category | '';
  projectId: string;
  personId: string;
  q: string;
}

const EMPTY: Filters = { status: 'alla', category: '', projectId: '', personId: '', q: '' };
const LONG_DAYS = 30;

const NAV: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: 'oversikt', label: 'Översikt', icon: LayoutDashboard },
  { id: 'verktyg', label: 'Verktyg & maskiner', icon: Wrench },
  { id: 'projekt', label: 'Projekt', icon: FolderKanban },
  { id: 'personal', label: 'Personal', icon: Users },
  { id: 'handelser', label: 'Händelser', icon: History },
];

const TITLES: Record<Tab, [string, string]> = {
  oversikt: ['Översikt', 'Var finns verktygen just nu?'],
  verktyg: ['Verktyg & maskiner', `${TOOLS.length} registrerade`],
  projekt: ['Projekt', 'Vad som finns ute på varje projekt'],
  personal: ['Personal', 'Vem har vad'],
  handelser: ['Händelser', 'Alla uttag, överlämningar och returer'],
};

function useDerived() {
  const { state, now } = useDemo();
  return useMemo(() => {
    const rows = TOOLS.map((tool) => ({ tool, s: state.get(tool.id)! }));
    const by = (st: ToolStatus) => rows.filter((r) => r.s.status === st);
    const out = by('ute');
    const isLong = (s: ToolState) => s.status === 'ute' && !!s.outSince && now - s.outSince > LONG_DAYS * DAY;
    const byProject = new Map<string, typeof rows>();
    const byPerson = new Map<string, typeof rows>();
    for (const r of out) {
      if (r.s.projectId) byProject.set(r.s.projectId, [...(byProject.get(r.s.projectId) ?? []), r]);
      if (r.s.holderId) byPerson.set(r.s.holderId, [...(byPerson.get(r.s.holderId) ?? []), r]);
    }
    return {
      rows,
      forrad: by('forrad'),
      out,
      service: by('service'),
      missing: by('saknas'),
      long: out.filter((r) => isLong(r.s)),
      isLong,
      valueOut: out.reduce((sum, r) => sum + r.tool.value, 0),
      byProject,
      byPerson,
    };
  }, [state, now]);
}

export function LedningView() {
  const [tab, setTab] = useState<Tab>('oversikt');
  const [toolId, setToolId] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [projectId, setProjectId] = useState<string | null>(null);

  const goTools = (f: Partial<Filters>) => {
    setFilters({ ...EMPTY, ...f });
    setTab('verktyg');
  };
  const goProject = (id: string) => {
    setProjectId(id);
    setTab('projekt');
  };

  return (
    <div className="flex h-[calc(100dvh-48px)]">
      <Sidebar tab={tab} onTab={(t) => { setTab(t); if (t === 'projekt') setProjectId(null); }} />
      <div className="flex-1 flex flex-col min-w-0">
        <Header tab={tab} onSearch={(q) => goTools({ q })} />
        <nav className="md:hidden flex gap-1 overflow-x-auto px-3 py-2 bg-white border-b border-slate-100" aria-label="Meny">
          {NAV.map(({ id, label }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-lg text-[12.5px] font-medium whitespace-nowrap cursor-pointer ${tab === id ? 'bg-slate-900 text-white' : 'text-slate-600 bg-slate-100'}`}
            >
              {label}
            </button>
          ))}
        </nav>
        <main className="flex-1 overflow-y-auto bg-slate-50/60">
          <div className="p-3 sm:p-6 max-w-[1400px]">
            {tab === 'oversikt' && <Overview onTool={setToolId} goTools={goTools} goProject={goProject} goEvents={() => setTab('handelser')} />}
            {tab === 'verktyg' && <ToolsTab filters={filters} setFilters={setFilters} onTool={setToolId} />}
            {tab === 'projekt' && <ProjectsTab projectId={projectId} setProjectId={setProjectId} onTool={setToolId} />}
            {tab === 'personal' && <PeopleTab onTool={setToolId} goTools={goTools} />}
            {tab === 'handelser' && <EventsTab onTool={setToolId} />}
          </div>
        </main>
      </div>
      {toolId && <ToolDrawer toolId={toolId} onClose={() => setToolId(null)} />}
      <RemoteToasts onTool={setToolId} />
    </div>
  );
}

/* ── Shell ─────────────────────────────────────────────────────────── */

function Sidebar({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
  const manager = personById.get(MANAGER_ID)!;
  return (
    <aside className="hidden md:flex flex-col w-[232px] bg-[#0B1120] border-r border-white/[0.06] shrink-0">
      <div className="flex items-center gap-2.5 px-5 h-[56px] border-b border-white/[0.06] shrink-0">
        <Logo size={26} decorative />
        <span className="text-[14px] font-semibold text-white tracking-tight">FleetOS</span>
        <span className="ml-auto px-1.5 py-0.5 rounded-md bg-blue-500/15 text-blue-300 text-[10px] font-bold uppercase tracking-wider">Verktyg</span>
      </div>
      <div className="px-3 pt-3">
        <div className="rounded-xl bg-white/[0.04] border border-white/[0.06] p-2.5 flex items-center gap-2.5">
          <Image src={ORG.logo} alt="Strandcon AB" width={84} height={28} className="h-7 w-auto rounded-md" />
          <span className="text-[11px] text-slate-400 leading-tight">Organisation</span>
        </div>
      </div>
      <nav className="flex-1 py-3 px-2.5 space-y-px overflow-y-auto" aria-label="Meny">
        {NAV.map(({ id, label, icon: Icon }) => {
          const active = id === tab;
          return (
            <button
              key={id}
              onClick={() => onTab(id)}
              className={`relative flex items-center gap-2.5 px-3 py-[7px] rounded-lg text-[13px] font-medium transition-colors w-full text-left cursor-pointer group ${
                active ? 'text-white bg-white/[0.09]' : 'text-[#8B95A8] hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              {active && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-[18px] bg-blue-500 rounded-r-full" />}
              <Icon className={`w-[15px] h-[15px] shrink-0 ${active ? 'text-blue-400' : 'text-[#4B5568] group-hover:text-[#8B95A8]'}`} />
              {label}
            </button>
          );
        })}
        <Link
          href="/demo/verktyg/etiketter"
          target="_blank"
          className="flex items-center gap-2.5 px-3 py-[7px] rounded-lg text-[13px] font-medium text-[#8B95A8] hover:text-white hover:bg-white/[0.05] transition-colors group"
        >
          <QrCode className="w-[15px] h-[15px] text-[#4B5568] group-hover:text-[#8B95A8]" />
          QR-etiketter
        </Link>
      </nav>
      <div className="border-t border-white/[0.06] p-2.5">
        <div className="flex items-center gap-2.5 px-2.5 py-2">
          <Avatar personId={manager.id} />
          <div className="min-w-0">
            <p className="text-[12.5px] font-medium text-white truncate leading-[1.3]">{manager.name}</p>
            <p className="text-[11px] text-[#4B5568] leading-[1.3]">{manager.role}</p>
          </div>
        </div>
      </div>
    </aside>
  );
}

function Header({ tab, onSearch }: { tab: Tab; onSearch: (q: string) => void }) {
  const { sync } = useDemo();
  const [q, setQ] = useState('');
  const [title, subtitle] = TITLES[tab];
  return (
    <header className="flex items-center justify-between px-4 md:px-6 h-[56px] bg-white border-b border-slate-100 shrink-0 gap-3">
      <div className="min-w-0">
        <h1 className="text-[15px] font-semibold text-slate-900 tracking-tight leading-tight truncate">{title}</h1>
        <p className="text-[11px] text-slate-400 leading-tight mt-px truncate">{subtitle}</p>
      </div>
      <div className="flex items-center gap-3 shrink-0">
        <form
          className="relative hidden sm:block"
          onSubmit={(e) => { e.preventDefault(); onSearch(q.trim()); setQ(''); }}
        >
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Sök verktyg, nummer, person…"
            aria-label="Sök"
            className="pl-8 pr-3 py-1.5 text-[13px] bg-slate-50 border border-slate-200 rounded-lg w-56 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400"
          />
        </form>
        <span className="text-[12px] text-slate-500"><SyncDot sync={sync} /></span>
      </div>
    </header>
  );
}

function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`bg-white rounded-2xl border border-slate-200/80 shadow-sm ${className}`}>{children}</div>;
}

function CardHead({ title, sub, right }: { title: string; sub?: string; right?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100">
      <div>
        <h2 className="text-[14px] font-semibold text-slate-900">{title}</h2>
        {sub && <p className="text-[11px] text-slate-400 mt-0.5">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

const ACCENT = {
  green: { bar: 'bg-emerald-500', bg: 'bg-emerald-50', fg: 'text-emerald-600' },
  blue: { bar: 'bg-blue-500', bg: 'bg-blue-50', fg: 'text-blue-600' },
  amber: { bar: 'bg-amber-400', bg: 'bg-amber-50', fg: 'text-amber-600' },
  red: { bar: 'bg-red-500', bg: 'bg-red-50', fg: 'text-red-600' },
};

function Stat({ title, value, sub, icon: Icon, color, onClick }: { title: string; value: number | string; sub: string; icon: React.ElementType; color: keyof typeof ACCENT; onClick: () => void }) {
  const c = ACCENT[color];
  return (
    <button onClick={onClick} className="relative text-left bg-white rounded-2xl border border-slate-200/80 p-5 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 overflow-hidden cursor-pointer">
      <span className={`absolute top-0 left-0 right-0 h-[3px] ${c.bar}`} />
      <span className="flex items-start justify-between">
        <span className="min-w-0 pr-3">
          <span className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">{title}</span>
          <span className="block text-[26px] font-bold text-slate-900 mt-1 tracking-tight leading-none tabular-nums">{value}</span>
          <span className="block text-[12px] text-slate-400 mt-1.5">{sub}</span>
        </span>
        <span className={`p-2.5 rounded-xl ${c.bg} shrink-0`}><Icon className={`w-[18px] h-[18px] ${c.fg}`} /></span>
      </span>
    </button>
  );
}

/* ── Översikt ──────────────────────────────────────────────────────── */

function Overview({ onTool, goTools, goProject, goEvents }: { onTool: (id: string) => void; goTools: (f: Partial<Filters>) => void; goProject: (id: string) => void; goEvents: () => void }) {
  const { now, events } = useDemo();
  const d = useDerived();
  const activeProjects = PROJECTS.filter((p) => p.active)
    .map((p) => ({ p, rows: d.byProject.get(p.id) ?? [] }))
    .sort((a, b) => b.rows.length - a.rows.length);
  const max = Math.max(d.forrad.length, ...activeProjects.map((x) => x.rows.length), 1);
  const recent = events.slice(-8).reverse();
  const longest = [...d.out].sort((a, b) => (a.s.outSince ?? 0) - (b.s.outSince ?? 0)).slice(0, 6);

  return (
    <div className="space-y-5">
      {(d.missing.length > 0 || d.long.length > 0 || d.service.length > 0) && (
        <div className="flex flex-wrap gap-2">
          {d.missing.length > 0 && (
            <Alert tone="red" icon={TriangleAlert} onClick={() => goTools({ status: 'saknas' })}>
              {d.missing.length} {d.missing.length === 1 ? 'verktyg saknas' : 'verktyg saknas'}
            </Alert>
          )}
          {d.long.length > 0 && (
            <Alert tone="amber" icon={Clock} onClick={() => goTools({ status: 'lange' })}>
              {d.long.length} ute mer än {LONG_DAYS} dagar
            </Alert>
          )}
          {d.service.length > 0 && (
            <Alert tone="slate" icon={Wrench} onClick={() => goTools({ status: 'service' })}>
              {d.service.length} på service
            </Alert>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Stat title="I förrådet" value={d.forrad.length} sub={`av ${TOOLS.length} verktyg och maskiner`} icon={Warehouse} color="green" onClick={() => goTools({ status: 'forrad' })} />
        <Stat title="Ute på projekt" value={d.out.length} sub={`värde ${formatKr(d.valueOut)}`} icon={PackageOpen} color="blue" onClick={() => goTools({ status: 'ute' })} />
        <Stat title="På service" value={d.service.length} sub="Kan inte lämnas ut" icon={Wrench} color="amber" onClick={() => goTools({ status: 'service' })} />
        <Stat title="Saknas" value={d.missing.length} sub="Behöver letas upp" icon={TriangleAlert} color="red" onClick={() => goTools({ status: 'saknas' })} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Card className="xl:col-span-2">
          <CardHead title="Var finns verktygen?" sub="Antal per projekt just nu" />
          <ul className="p-2">
            <li>
              <button onClick={() => goTools({ status: 'forrad' })} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-50 text-left cursor-pointer">
                <span className="inline-flex items-center justify-center w-8 h-6 rounded-md bg-emerald-100 text-emerald-700"><Warehouse className="w-3.5 h-3.5" /></span>
                <span className="w-56 min-w-0 truncate text-[13px] font-medium text-slate-900">{ORG.store}</span>
                <Bar value={d.forrad.length} max={max} tone="bg-emerald-400" />
                <span className="w-10 text-right text-[13px] font-semibold tabular-nums text-slate-900">{d.forrad.length}</span>
                <span className="hidden sm:block w-20 text-right text-[12px] text-slate-400 tabular-nums">{formatKr(d.forrad.reduce((s, r) => s + r.tool.value, 0))}</span>
              </button>
            </li>
            {activeProjects.map(({ p, rows }) => (
              <li key={p.id}>
                <button onClick={() => goProject(p.id)} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-50 text-left cursor-pointer">
                  <ProjectTag projectId={p.id} className="w-8 justify-center py-1" />
                  <span className="w-56 min-w-0">
                    <span className="block truncate text-[13px] font-medium text-slate-900">{p.name}</span>
                    <span className="block truncate text-[11px] text-slate-400">{p.place}</span>
                  </span>
                  <Bar value={rows.length} max={max} tone="bg-blue-500" />
                  <span className="w-10 text-right text-[13px] font-semibold tabular-nums text-slate-900">{rows.length}</span>
                  <span className="hidden sm:block w-20 text-right text-[12px] text-slate-400 tabular-nums">{formatKr(rows.reduce((s, r) => s + r.tool.value, 0))}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHead
            title="Senaste händelser"
            sub="Uppdateras automatiskt"
            right={<button onClick={goEvents} className="flex items-center gap-1 text-[12px] font-medium text-blue-600 hover:text-blue-700 cursor-pointer">Visa alla <ChevronRight className="w-3 h-3" /></button>}
          />
          <ul className="divide-y divide-slate-50">
            {recent.map((e) => <EventRow key={e.id} e={e} now={now} onTool={onTool} compact />)}
          </ul>
        </Card>
      </div>

      <Card>
        <CardHead title="Ute längst" sub="Verktyg som varit borta från förrådet längst tid" right={<button onClick={() => goTools({ status: 'ute' })} className="flex items-center gap-1 text-[12px] font-medium text-blue-600 hover:text-blue-700 cursor-pointer">Alla som är ute <ChevronRight className="w-3 h-3" /></button>} />
        <ToolTable rows={longest} onTool={onTool} showDays />
      </Card>
    </div>
  );
}

function Alert({ tone, icon: Icon, onClick, children }: { tone: 'red' | 'amber' | 'slate'; icon: React.ElementType; onClick: () => void; children: React.ReactNode }) {
  const cls = { red: 'bg-red-50 text-red-700 border-red-200/70 hover:bg-red-100', amber: 'bg-amber-50 text-amber-800 border-amber-200/70 hover:bg-amber-100', slate: 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50' }[tone];
  return (
    <button onClick={onClick} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12.5px] font-medium transition-colors cursor-pointer ${cls}`}>
      <Icon className="w-3.5 h-3.5" aria-hidden /> {children} <ChevronRight className="w-3 h-3 opacity-60" />
    </button>
  );
}

function Bar({ value, max, tone }: { value: number; max: number; tone: string }) {
  return (
    <span className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
      <span className={`block h-full rounded-full ${tone} transition-[width] duration-500`} style={{ width: `${(value / max) * 100}%` }} />
    </span>
  );
}

function EventRow({ e, now, onTool, compact = false }: { e: DemoEvent; now: number; onTool: (id: string) => void; compact?: boolean }) {
  const d = describeEvent(e);
  const isNew = e.live && now - e.ts < 90_000;
  return (
    <li>
      <button
        onClick={() => onTool(e.toolId)}
        className={`w-full flex items-start gap-3 text-left cursor-pointer transition-colors ${compact ? 'px-5 py-3' : 'px-4 py-3'} ${isNew ? 'bg-blue-50/70 hover:bg-blue-50' : 'hover:bg-slate-50'}`}
      >
        <EventIcon type={e.type} />
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] text-slate-600 leading-snug">{d.title}</span>
          <span className="block text-[11.5px] text-slate-400 mt-0.5 truncate">{d.meta}</span>
        </span>
        <span className="flex flex-col items-end gap-1 shrink-0">
          <span className="text-[11px] text-slate-400 whitespace-nowrap">{timeAgo(e.ts, Math.max(now, e.ts))}</span>
          {isNew && <span className="px-1.5 py-px rounded bg-blue-600 text-white text-[10px] font-bold">NY</span>}
        </span>
      </button>
    </li>
  );
}

/* ── Tool table ────────────────────────────────────────────────────── */

type Row = { tool: Tool; s: ToolState };

function ToolTable({ rows, onTool, showDays = false }: { rows: Row[]; onTool: (id: string) => void; showDays?: boolean }) {
  const { now } = useDemo();
  if (rows.length === 0) return <p className="px-5 py-10 text-center text-[13px] text-slate-400">Inga verktyg matchar.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-100">
            <th className="px-5 py-2.5 font-semibold">Verktyg</th>
            <th className="px-3 py-2.5 font-semibold">Status</th>
            <th className="px-3 py-2.5 font-semibold">Hos</th>
            <th className="px-3 py-2.5 font-semibold">Projekt</th>
            <th className="px-5 py-2.5 font-semibold text-right">{showDays ? 'Ute i' : 'Sedan'}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50">
          {rows.map(({ tool, s }) => {
            const holder = s.holderId ? personById.get(s.holderId) : null;
            const days = s.outSince ? daysSince(s.outSince, now) : 0;
            return (
              <tr key={tool.id} onClick={() => onTool(tool.id)} className="group hover:bg-slate-50 cursor-pointer">
                <td className="px-5 py-2.5">
                  <span className="flex items-center gap-3">
                    <ToolIcon category={tool.category} className="w-8 h-8" iconClass="w-4 h-4" />
                    <span className="min-w-0">
                      <span className="block font-medium text-slate-900 truncate">{tool.name}</span>
                      <span className="block text-[11.5px] text-slate-400">{tool.code} · {tool.category}</span>
                    </span>
                  </span>
                </td>
                <td className="px-3 py-2.5"><StatusBadge status={s.status} /></td>
                <td className="px-3 py-2.5">
                  {holder ? (
                    <span className="flex items-center gap-2 whitespace-nowrap"><Avatar personId={holder.id} size="w-6 h-6 text-[10px]" />{holder.name}</span>
                  ) : <span className="text-slate-300">–</span>}
                </td>
                <td className="px-3 py-2.5">{s.projectId ? <ProjectTag projectId={s.projectId} /> : <span className="text-slate-300">–</span>}</td>
                <td className={`px-5 py-2.5 text-right whitespace-nowrap tabular-nums ${showDays && days > LONG_DAYS ? 'text-amber-700 font-semibold' : 'text-slate-500'}`}>
                  {s.status === 'forrad' && !showDays ? (
                    <>
                      <span className="group-hover:hidden">{s.since ? timeAgo(s.since, now) : '–'}</span>
                      <span className="hidden group-hover:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 text-white text-[12px] font-semibold">
                        Lämna ut <ChevronRight className="w-3 h-3" />
                      </span>
                    </>
                  ) : showDays ? `${days} dagar` : s.since ? timeAgo(s.since, now) : '–'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ── Verktyg ───────────────────────────────────────────────────────── */

function ToolsTab({ filters, setFilters, onTool }: { filters: Filters; setFilters: (f: Filters) => void; onTool: (id: string) => void }) {
  const d = useDerived();
  const set = (f: Partial<Filters>) => setFilters({ ...filters, ...f });

  const q = filters.q.toLowerCase();
  const rows = d.rows.filter(({ tool, s }) => {
    if (filters.status === 'lange' ? !d.isLong(s) : filters.status !== 'alla' && s.status !== filters.status) return false;
    if (filters.category && tool.category !== filters.category) return false;
    if (filters.projectId && s.projectId !== filters.projectId) return false;
    if (filters.personId && s.holderId !== filters.personId) return false;
    if (!q) return true;
    const holder = s.holderId ? personById.get(s.holderId)?.name ?? '' : '';
    const proj = s.projectId ? projectById.get(s.projectId)?.code ?? '' : '';
    return [tool.name, tool.code, tool.category, tool.serial, holder, proj].some((v) => v.toLowerCase().includes(q));
  });

  const chips: { id: StatusFilter; label: string; count: number }[] = [
    { id: 'alla', label: 'Alla', count: d.rows.length },
    { id: 'forrad', label: STATUS.forrad.label, count: d.forrad.length },
    { id: 'ute', label: STATUS.ute.label, count: d.out.length },
    { id: 'lange', label: `Ute > ${LONG_DAYS} dagar`, count: d.long.length },
    { id: 'service', label: STATUS.service.label, count: d.service.length },
    { id: 'saknas', label: STATUS.saknas.label, count: d.missing.length },
  ];
  const person = filters.personId ? personById.get(filters.personId) : null;

  return (
    <Card>
      <div className="p-4 border-b border-slate-100 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" aria-hidden />
            <input
              value={filters.q}
              onChange={(e) => set({ q: e.target.value })}
              placeholder="Sök namn, nummer, serienummer, person…"
              aria-label="Sök verktyg"
              className="w-full pl-8 pr-3 py-2 text-[13px] bg-slate-50 border border-slate-200 rounded-lg placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400"
            />
          </div>
          <select
            value={filters.category}
            onChange={(e) => set({ category: e.target.value as Category | '' })}
            aria-label="Kategori"
            className="px-3 py-2 text-[13px] bg-white border border-slate-200 rounded-lg text-slate-700"
          >
            <option value="">Alla kategorier</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select
            value={filters.projectId}
            onChange={(e) => set({ projectId: e.target.value })}
            aria-label="Projekt"
            className="px-3 py-2 text-[13px] bg-white border border-slate-200 rounded-lg text-slate-700"
          >
            <option value="">Alla projekt</option>
            {PROJECTS.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.code} – {p.name}</option>)}
          </select>
          {person && (
            <button onClick={() => set({ personId: '' })} className="inline-flex items-center gap-1.5 pl-1.5 pr-2 py-1.5 rounded-lg bg-slate-100 text-[12.5px] text-slate-700 cursor-pointer">
              <Avatar personId={person.id} size="w-5 h-5 text-[9px]" /> {person.name} <X className="w-3 h-3" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <button
              key={c.id}
              onClick={() => set({ status: c.id })}
              className={`px-2.5 py-1 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                filters.status === c.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {c.label} <span className="tabular-nums opacity-60">{c.count}</span>
            </button>
          ))}
        </div>
      </div>
      <ToolTable rows={rows} onTool={onTool} showDays={filters.status === 'lange'} />
      <p className="px-5 py-3 text-[12px] text-slate-400 border-t border-slate-100">Visar {rows.length} av {d.rows.length}</p>
    </Card>
  );
}

/* ── Projekt ───────────────────────────────────────────────────────── */

function ProjectsTab({ projectId, setProjectId, onTool }: { projectId: string | null; setProjectId: (id: string | null) => void; onTool: (id: string) => void }) {
  const d = useDerived();
  const { state } = useDemo();

  if (projectId) {
    const p = projectById.get(projectId)!;
    const rows = d.byProject.get(projectId) ?? [];
    const leader = personById.get(p.leaderId)!;
    const people = Array.from(new Set(rows.map((r) => r.s.holderId!).filter(Boolean)));
    return (
      <div className="space-y-4">
        <button onClick={() => setProjectId(null)} className="inline-flex items-center gap-1 text-[13px] font-medium text-slate-500 hover:text-slate-900 cursor-pointer">
          <ChevronLeft className="w-4 h-4" /> Alla projekt
        </button>
        <Card className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2"><ProjectTag projectId={p.id} className="text-[13px] px-2 py-1" /><h2 className="text-[18px] font-bold text-slate-900">{p.name}</h2></div>
              <p className="text-[13px] text-slate-500 mt-1">{p.place} · Ansvarig: {leader.name}</p>
            </div>
            <div className="flex gap-6 text-right">
              <div><p className="text-[22px] font-bold text-slate-900 tabular-nums">{rows.length}</p><p className="text-[11px] text-slate-400 uppercase tracking-wider font-semibold">Verktyg</p></div>
              <div><p className="text-[22px] font-bold text-slate-900 tabular-nums">{formatKr(rows.reduce((s, r) => s + r.tool.value, 0))}</p><p className="text-[11px] text-slate-400 uppercase tracking-wider font-semibold">Värde</p></div>
              <div><p className="text-[22px] font-bold text-slate-900 tabular-nums">{people.length}</p><p className="text-[11px] text-slate-400 uppercase tracking-wider font-semibold">Personer</p></div>
            </div>
          </div>
        </Card>
        {people.length === 0 && <Card className="p-10 text-center text-[13px] text-slate-400">Inga verktyg ute på projektet just nu.</Card>}
        {people.map((pid) => {
          const person = personById.get(pid)!;
          const mine = rows.filter((r) => r.s.holderId === pid);
          return (
            <Card key={pid}>
              <div className="flex items-center gap-3 px-5 py-3.5 border-b border-slate-100">
                <Avatar personId={pid} size="w-8 h-8 text-[11px]" />
                <div className="flex-1 min-w-0">
                  <p className="text-[13.5px] font-semibold text-slate-900">{person.name}</p>
                  <p className="text-[11.5px] text-slate-400">{person.role} · {person.phone}</p>
                </div>
                <span className="text-[12px] text-slate-500">{mine.length} st</span>
              </div>
              <ToolTable rows={mine} onTool={onTool} showDays />
            </Card>
          );
        })}
      </div>
    );
  }

  const closed = PROJECTS.filter((p) => !p.active);
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {PROJECTS.filter((p) => p.active).map((p) => {
          const rows = d.byProject.get(p.id) ?? [];
          const people = Array.from(new Set(rows.map((r) => r.s.holderId!).filter(Boolean)));
          return (
            <button key={p.id} onClick={() => setProjectId(p.id)} className="text-left bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <ProjectTag projectId={p.id} className="text-[12px] px-2 py-1" />
                  <p className="text-[15px] font-semibold text-slate-900 mt-2 leading-snug">{p.name}</p>
                  <p className="text-[12px] text-slate-400 mt-0.5">{p.place} · {personById.get(p.leaderId)?.name}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[24px] font-bold text-slate-900 leading-none tabular-nums">{rows.length}</p>
                  <p className="text-[11px] text-slate-400 mt-1">verktyg</p>
                </div>
              </div>
              <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-100">
                <span className="flex -space-x-1.5">
                  {people.slice(0, 5).map((pid) => <span key={pid} className="ring-2 ring-white rounded-full"><Avatar personId={pid} /></span>)}
                </span>
                <span className="text-[12px] text-slate-500 tabular-nums">{formatKr(rows.reduce((s, r) => s + r.tool.value, 0))}</span>
              </div>
            </button>
          );
        })}
      </div>

      {closed.length > 0 && (
        <div>
          <h3 className="text-[12px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Avslutade projekt</h3>
          {closed.map((p) => {
            const stillOut = TOOLS.filter((t) => {
              const s = state.get(t.id)!;
              return (s.status === 'ute' && s.projectId === p.id) || (s.status === 'saknas' && s.lastProjectId === p.id);
            });
            return (
              <Card key={p.id} className="p-4 flex flex-wrap items-center gap-3">
                <ProjectTag projectId={p.id} className="bg-slate-400" />
                <span className="text-[13.5px] font-medium text-slate-900">{p.name}, {p.place}</span>
                {stillOut.length === 0 ? (
                  <span className="ml-auto inline-flex items-center gap-1.5 text-[12.5px] text-emerald-700"><CircleCheck className="w-4 h-4" /> Alla verktyg återlämnade</span>
                ) : (
                  <span className="ml-auto inline-flex items-center gap-1.5 text-[12.5px] text-red-700">
                    <TriangleAlert className="w-4 h-4" /> {stillOut.length} verktyg inte tillbaka:
                    {stillOut.map((t) => (
                      <button key={t.id} onClick={() => onTool(t.id)} className="underline underline-offset-2 hover:text-red-900 cursor-pointer">{t.code}</button>
                    ))}
                  </span>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ── Personal ──────────────────────────────────────────────────────── */

function PeopleTab({ onTool, goTools }: { onTool: (id: string) => void; goTools: (f: Partial<Filters>) => void }) {
  const d = useDerived();
  const [open, setOpen] = useState<string | null>(null);
  const people = [...PEOPLE].sort((a, b) => (d.byPerson.get(b.id)?.length ?? 0) - (d.byPerson.get(a.id)?.length ?? 0));

  return (
    <Card>
      <ul className="divide-y divide-slate-100">
        {people.map((p) => {
          const rows = d.byPerson.get(p.id) ?? [];
          const projects = Array.from(new Set(rows.map((r) => r.s.projectId!).filter(Boolean)));
          const isOpen = open === p.id;
          return (
            <li key={p.id}>
              <button
                onClick={() => setOpen(isOpen ? null : p.id)}
                disabled={rows.length === 0}
                className="w-full flex items-center gap-3 px-5 py-3 text-left hover:bg-slate-50 disabled:hover:bg-transparent cursor-pointer disabled:cursor-default"
                aria-expanded={isOpen}
              >
                <Avatar personId={p.id} size="w-9 h-9 text-[12px]" />
                <span className="flex-1 min-w-0">
                  <span className="block text-[13.5px] font-semibold text-slate-900">{p.name}</span>
                  <span className="block text-[12px] text-slate-400">{p.role}</span>
                </span>
                <span className="hidden sm:flex gap-1">{projects.map((id) => <ProjectTag key={id} projectId={id} />)}</span>
                <span className="w-24 text-right text-[13px] tabular-nums">
                  {rows.length > 0 ? <><b className="text-slate-900">{rows.length}</b> <span className="text-slate-400">verktyg</span></> : <span className="text-slate-300">Inga</span>}
                </span>
                <ChevronRight className={`w-4 h-4 text-slate-300 transition-transform ${isOpen ? 'rotate-90' : ''} ${rows.length === 0 ? 'invisible' : ''}`} />
              </button>
              {isOpen && (
                <div className="bg-slate-50/60 border-t border-slate-100">
                  <ToolTable rows={rows} onTool={onTool} showDays />
                  <button onClick={() => goTools({ personId: p.id })} className="px-5 py-2.5 text-[12px] font-medium text-blue-600 hover:text-blue-700 cursor-pointer">
                    Öppna i verktygslistan
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/* ── Händelser ─────────────────────────────────────────────────────── */

const TYPE_FILTERS: { id: EventType | 'alla'; label: string }[] = [
  { id: 'alla', label: 'Alla' },
  { id: 'uttag', label: 'Uttag' },
  { id: 'overlamning', label: 'Överlämningar' },
  { id: 'retur', label: 'Returer' },
  { id: 'service', label: 'Service' },
  { id: 'saknas', label: 'Saknas' },
];

function dayLabel(ts: number, now: number) {
  const d = new Date(ts);
  const today = new Date(now);
  const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  if (ts >= startToday) return 'Idag';
  if (ts >= startToday - DAY) return 'Igår';
  return d.toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'long' });
}

function EventsTab({ onTool }: { onTool: (id: string) => void }) {
  const { events, now } = useDemo();
  const [type, setType] = useState<EventType | 'alla'>('alla');
  const [limit, setLimit] = useState(80);
  const list = events.filter((e) => type === 'alla' || e.type === type).slice().reverse();
  const shown = list.slice(0, limit);
  const groups: { label: string; items: DemoEvent[] }[] = [];
  for (const e of shown) {
    const label = dayLabel(e.ts, now);
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(e);
    else groups.push({ label, items: [e] });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {TYPE_FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => { setType(f.id); setLimit(80); }}
            className={`px-2.5 py-1 rounded-full text-[12px] font-medium cursor-pointer ${type === f.id ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}
          >
            {f.label}
          </button>
        ))}
      </div>
      {groups.map((g) => (
        <Card key={g.label}>
          <p className="px-4 py-2.5 border-b border-slate-100 text-[12px] font-semibold text-slate-500 first-letter:uppercase">{g.label}</p>
          <ul className="divide-y divide-slate-50">
            {g.items.map((e) => <EventRow key={e.id} e={e} now={now} onTool={onTool} />)}
          </ul>
        </Card>
      ))}
      {list.length > limit && (
        <button onClick={() => setLimit(limit + 80)} className="w-full py-2.5 rounded-xl border border-slate-200 bg-white text-[13px] font-medium text-slate-600 hover:bg-slate-50 cursor-pointer">
          Visa fler ({list.length - limit} kvar)
        </button>
      )}
    </div>
  );
}

/* ── Live toasts: registrations made on another device ─────────────── */

function RemoteToasts({ onTool }: { onTool: (id: string) => void }) {
  const { remote } = useDemo();
  // Events that were already there when this view opened are not announced again.
  const seen = useRef<Set<string>>(new Set(remote.map((e) => e.id)));
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [visible, setVisible] = useState<DemoEvent[]>([]);

  useEffect(() => {
    const fresh = remote.filter((e) => !seen.current.has(e.id));
    if (fresh.length === 0) return;
    fresh.forEach((e) => seen.current.add(e.id));
    const ids = new Set(fresh.map((e) => e.id));
    setVisible((v) => [...v, ...fresh].slice(-3));
    timers.current.push(setTimeout(() => setVisible((v) => v.filter((e) => !ids.has(e.id))), 7000));
  }, [remote]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const hide = (id: string) => setVisible((v) => v.filter((e) => e.id !== id));
  if (visible.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col gap-2 w-[340px] max-w-[calc(100vw-2rem)]" aria-live="polite">
      {visible.map((e) => {
        const d = describeEvent(e);
        const tool = toolById.get(e.toolId);
        return (
          <div key={e.id} className="flex items-start gap-3 bg-white rounded-xl border border-slate-200 shadow-lg p-3.5 animate-[toastIn_.25s_cubic-bezier(0.23,1,0.32,1)]">
            <style>{'@keyframes toastIn{from{transform:translateY(8px);opacity:0}to{transform:none;opacity:1}}'}</style>
            <EventIcon type={e.type} />
            <button onClick={() => tool && onTool(tool.id)} className="flex-1 min-w-0 text-left cursor-pointer">
              <span className="block text-[11px] font-semibold text-blue-600 uppercase tracking-wider">Just nu</span>
              <span className="block text-[13px] text-slate-600 leading-snug mt-0.5">{d.title}</span>
              <span className="block text-[11.5px] text-slate-400 mt-0.5">{d.meta}</span>
            </button>
            <button onClick={() => hide(e.id)} className="p-1 rounded text-slate-300 hover:text-slate-600 cursor-pointer" aria-label="Stäng">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
