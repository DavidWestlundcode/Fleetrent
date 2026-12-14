'use client';

import { useEffect, useMemo } from 'react';
import {
  AirVent, Bot, CircleDot, Crosshair, Disc, Disc3, Drill, Fan, Gauge, Hammer, Slice, Truck, Wind, Zap,
  ArrowLeftRight, PackageCheck, PackageOpen, Wrench, TriangleAlert, FolderKanban, Car, CircleCheck,
  Ruler, X, Warehouse,
} from 'lucide-react';
import { useVerktyg } from '@/lib/verktyg/store';
import { initials } from '@/lib/verktyg/format';
import type { EventType, Location, Person, Project, Tool, ToolEvent } from '@/lib/verktyg/types';

/* ── Lookups ───────────────────────────────────────────────────────── */

export interface Lookups {
  tool: Map<string, Tool>;
  person: Map<string, Person>;
  project: Map<string, Project>;
  location: Map<string, Location>;
  accounts: Record<string, string>;
}

export function useLookups(): Lookups {
  const tools = useVerktyg((s) => s.tools);
  const people = useVerktyg((s) => s.people);
  const projects = useVerktyg((s) => s.projects);
  const locations = useVerktyg((s) => s.locations);
  const accounts = useVerktyg((s) => s.accounts);
  return useMemo(() => ({
    tool: new Map(tools.map((t) => [t.id, t])),
    person: new Map(people.map((p) => [p.id, p])),
    project: new Map(projects.map((p) => [p.id, p])),
    location: new Map(locations.map((l) => [l.id, l])),
    accounts,
  }), [tools, people, projects, locations, accounts]);
}

/* ── Status ────────────────────────────────────────────────────────── */

export type Where = 'forrad' | 'bil' | 'ute' | 'service' | 'saknas';

export function whereOf(tool: Tool, lk: Lookups): Where {
  if (tool.status === 'inne') return lk.location.get(tool.locationId ?? '')?.kind === 'bil' ? 'bil' : 'forrad';
  return tool.status;
}

export const WHERE: Record<Where, { label: string; badge: string; dot: string }> = {
  forrad:  { label: 'I förrådet', badge: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15', dot: 'bg-emerald-500' },
  bil:     { label: 'I bil',      badge: 'bg-teal-50 text-teal-700 ring-teal-600/15',          dot: 'bg-teal-500' },
  ute:     { label: 'Ute',        badge: 'bg-blue-50 text-blue-700 ring-blue-600/15',          dot: 'bg-blue-500' },
  service: { label: 'Service',    badge: 'bg-amber-50 text-amber-800 ring-amber-600/20',       dot: 'bg-amber-500' },
  saknas:  { label: 'Saknas',     badge: 'bg-red-50 text-red-700 ring-red-600/15',             dot: 'bg-red-500' },
};

export function StatusBadge({ tool, size = 'sm' }: { tool: Tool; size?: 'sm' | 'md' }) {
  const lk = useLookups();
  const w = whereOf(tool, lk);
  const s = WHERE[w];
  const label = w === 'bil' ? lk.location.get(tool.locationId ?? '')?.name ?? s.label : s.label;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full ring-1 ring-inset font-semibold whitespace-nowrap ${s.badge} ${size === 'md' ? 'px-2.5 py-1 text-[12px]' : 'px-2 py-0.5 text-[11px]'}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {label}
    </span>
  );
}

/** "Hos Johan Nyberg · A4", "I Bil 1 · Johan Nyberg", "I förrådet" … */
export function whereText(tool: Tool, lk: Lookups): string {
  const loc = lk.location.get(tool.locationId ?? '');
  switch (tool.status) {
    case 'inne': {
      if (!loc) return 'I förrådet';
      if (loc.kind === 'bil') {
        const driver = lk.person.get(loc.driverId ?? '');
        return driver ? `I ${loc.name} · ${driver.name}` : `I ${loc.name}`;
      }
      return `I ${loc.name.toLowerCase().startsWith('förråd') ? loc.name.charAt(0).toLowerCase() + loc.name.slice(1) : loc.name}`;
    }
    case 'ute': {
      const holder = lk.person.get(tool.holderId ?? '');
      const project = lk.project.get(tool.projectId ?? '');
      return `Hos ${holder?.name ?? 'okänd'}${project ? ` · ${project.code}` : ''}`;
    }
    case 'service':
      return 'På service';
    case 'saknas':
      return 'Saknas';
  }
}

/* ── Icons ─────────────────────────────────────────────────────────── */

const CATEGORY_ICON: Record<string, React.ElementType> = {
  rivningsrobot: Bot,
  bilningshammare: Hammer,
  borrhammare: Drill,
  kärnborr: CircleDot,
  väggsåg: Disc3,
  wiresåg: Slice,
  kapmaskin: Disc3,
  vinkelslip: Disc,
  sabelsåg: Slice,
  tigersåg: Slice,
  skruvdragare: Drill,
  dammsugare: Wind,
  luftrenare: AirVent,
  fläkt: Fan,
  elverk: Zap,
  kompressor: Gauge,
  laser: Crosshair,
  minidumper: Truck,
  mätinstrument: Ruler,
};

export function ToolIcon({ category, className = 'w-9 h-9', iconClass = 'w-[18px] h-[18px]' }: { category: string; className?: string; iconClass?: string }) {
  const Icon = CATEGORY_ICON[category.trim().toLowerCase()] ?? Wrench;
  return (
    <span className={`inline-flex items-center justify-center rounded-xl bg-slate-100 text-slate-600 shrink-0 ${className}`}>
      <Icon className={iconClass} aria-hidden />
    </span>
  );
}

const AVATAR_TONES = [
  'bg-sky-100 text-sky-700', 'bg-violet-100 text-violet-700', 'bg-amber-100 text-amber-800',
  'bg-emerald-100 text-emerald-700', 'bg-rose-100 text-rose-700', 'bg-indigo-100 text-indigo-700',
  'bg-teal-100 text-teal-700', 'bg-orange-100 text-orange-700',
];

function tone(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return AVATAR_TONES[Math.abs(h) % AVATAR_TONES.length];
}

export function Avatar({ person, size = 'w-7 h-7 text-[11px]' }: { person: Person | null | undefined; size?: string }) {
  if (!person) return null;
  return (
    <span className={`inline-flex items-center justify-center rounded-full font-bold shrink-0 ${tone(person.id)} ${size}`} aria-hidden>
      {initials(person.name)}
    </span>
  );
}

export function ProjectTag({ project, className = '' }: { project: Project | null | undefined; className?: string }) {
  if (!project) return null;
  return (
    <span className={`inline-flex items-center rounded-md ${project.active ? 'bg-slate-900' : 'bg-slate-400'} text-white text-[11px] font-bold px-1.5 py-0.5 leading-none tracking-wide whitespace-nowrap ${className}`}>
      {project.code}
    </span>
  );
}

export const EVENT_ICON: Record<EventType, { icon: React.ElementType; tone: string; label: string }> = {
  uttag:       { icon: PackageOpen,    tone: 'bg-blue-50 text-blue-600',       label: 'Uttag' },
  overlamning: { icon: ArrowLeftRight, tone: 'bg-violet-50 text-violet-600',   label: 'Överlämning' },
  byt_projekt: { icon: FolderKanban,   tone: 'bg-slate-100 text-slate-600',    label: 'Projektbyte' },
  retur:       { icon: PackageCheck,   tone: 'bg-emerald-50 text-emerald-600', label: 'Retur' },
  flytt:       { icon: Car,            tone: 'bg-teal-50 text-teal-600',       label: 'Flytt' },
  service:     { icon: Wrench,         tone: 'bg-amber-50 text-amber-700',     label: 'Service' },
  saknas:      { icon: TriangleAlert,  tone: 'bg-red-50 text-red-600',         label: 'Saknas' },
  skada:       { icon: TriangleAlert,  tone: 'bg-orange-50 text-orange-600',   label: 'Skada' },
  atgardad:    { icon: CircleCheck,    tone: 'bg-emerald-50 text-emerald-600', label: 'Åtgärdad' },
};

export function EventIcon({ type, className = 'w-8 h-8' }: { type: EventType; className?: string }) {
  const { icon: Icon, tone: t } = EVENT_ICON[type];
  return (
    <span className={`inline-flex items-center justify-center rounded-lg shrink-0 ${t} ${className}`}>
      <Icon className="w-4 h-4" aria-hidden />
    </span>
  );
}

export function LocationIcon({ location, className = 'w-4 h-4' }: { location: Location | null | undefined; className?: string }) {
  const Icon = location?.kind === 'bil' ? Car : Warehouse;
  return <Icon className={className} aria-hidden />;
}

/** Who registered an event: the person linked to the account, else the account's name. */
export function registeredBy(e: ToolEvent, lk: Lookups): string {
  const person = lk.person.get(e.byPersonId ?? '');
  if (person) return person.name;
  return (e.byUserId && lk.accounts[e.byUserId]) || 'okänd';
}

/** One-line description of an event. `withTool` adds the tool name (feeds); a tool's own history leaves it out. */
export function describeEvent(e: ToolEvent, lk: Lookups, withTool = true): { title: React.ReactNode; meta: string } {
  const tool = lk.tool.get(e.toolId);
  const t = withTool && tool
    ? <><b className="font-semibold text-slate-900">{tool.name}</b> <span className="text-slate-400 font-medium">{tool.number}</span></>
    : null;
  const name = (id: string | null) => lk.person.get(id ?? '')?.name ?? 'okänd';
  const who = <b className="font-semibold text-slate-900">{name(e.personId)}</b>;
  const proj = lk.project.get(e.projectId ?? '');
  const loc = lk.location.get(e.locationId ?? '');
  const by = `av ${registeredBy(e, lk)}`;
  switch (e.type) {
    case 'uttag':
      return {
        title: t ? <>{who} tog ut {t}</> : <>{who} tog ut</>,
        meta: [proj ? `Projekt ${proj.code}` : null, loc?.kind === 'bil' ? `ur ${loc.name}` : null, by].filter(Boolean).join(' · '),
      };
    case 'overlamning':
      return {
        title: t ? <>{who} tog över {t} från {name(e.fromPersonId)}</> : <>{who} tog över från {name(e.fromPersonId)}</>,
        meta: [proj ? `Projekt ${proj.code}` : null, by].filter(Boolean).join(' · '),
      };
    case 'byt_projekt':
      return { title: t ? <>{t} flyttades till projekt {proj?.code}</> : <>Flyttad till projekt {proj?.code}</>, meta: by };
    case 'retur':
      return {
        title: t ? <>{t} lämnades tillbaka</> : <>Tillbaka{loc ? ` i ${loc.name}` : ''}</>,
        meta: [e.fromPersonId ? `Från ${name(e.fromPersonId)}` : null, withTool && loc ? `till ${loc.name}` : null, by].filter(Boolean).join(' · '),
      };
    case 'flytt':
      return { title: t ? <>{t} lades i {loc?.name ?? 'okänd plats'}</> : <>Lades i {loc?.name ?? 'okänd plats'}</>, meta: by };
    case 'service':
      return { title: t ? <>{t} skickades på service</> : 'Skickad på service', meta: by };
    case 'saknas':
      return { title: t ? <>{t} markerades som saknad</> : 'Markerad som saknad', meta: by };
    case 'skada':
      return { title: t ? <>Skada anmäld på {t}</> : 'Skada anmäld', meta: by };
    case 'atgardad':
      return { title: t ? <>Skadan på {t} åtgärdad</> : 'Skadan åtgärdad', meta: by };
  }
}

/* ── Layout bits ───────────────────────────────────────────────────── */

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`bg-white rounded-2xl border border-slate-200/80 shadow-sm ${className}`}>{children}</div>;
}

export function CardHead({ title, sub, right }: { title: string; sub?: string; right?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100">
      <div className="min-w-0">
        <h2 className="text-[14px] font-semibold text-slate-900">{title}</h2>
        {sub && <p className="text-[11px] text-slate-400 mt-0.5">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export const inputCls =
  'w-full px-3 py-2 text-[13px] bg-white border border-slate-200 rounded-lg text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400';

export function Field({ label, hint, children, className = '' }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-[11.5px] font-semibold text-slate-500 mb-1">{label}</span>
      {children}
      {hint && <span className="block mt-1 text-[11px] text-slate-400">{hint}</span>}
    </label>
  );
}

export function PrimaryButton({ children, className = '', ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-[13px] font-semibold hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors cursor-pointer ${className}`}
    >
      {children}
    </button>
  );
}

export function GhostButton({ children, className = '', ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-[13px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer ${className}`}
    >
      {children}
    </button>
  );
}

export function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto" role="dialog" aria-modal="true" aria-label={title}>
      <button className="fixed inset-0 bg-slate-900/40 cursor-default" onClick={onClose} aria-label="Stäng" />
      <div className={`relative w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} bg-white rounded-2xl shadow-2xl my-auto`}>
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100">
          <h2 className="text-[15px] font-semibold text-slate-900">{title}</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer" aria-label="Stäng">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function ErrorText({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return <p role="alert" className="text-[12.5px] text-red-600">{children}</p>;
}

export function Flash({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return (
    <p className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-[13px] text-emerald-800">
      <CircleCheck className="w-4 h-4 shrink-0" aria-hidden /> {children}
    </p>
  );
}
