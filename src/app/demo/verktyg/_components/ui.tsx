'use client';

import {
  AirVent, Bot, CircleDot, Crosshair, Disc, Disc3, Drill, Fan, Gauge, Hammer, Slice, Truck, Wind, Zap,
  ArrowLeftRight, PackageCheck, PackageOpen, Wrench, TriangleAlert, FolderKanban,
} from 'lucide-react';
import {
  CATEGORIES, MANAGER_ID, STORE_PERSON_ID, TOOLS, personById, projectById, toolById, initials,
  type Category, type DemoEvent, type Tool, type ToolState, type ToolStatus,
} from '@/lib/demo-verktyg/data';

/** What a tool's QR label encodes: the tool page on the address the demo runs on. */
export function toolUrl(code: string) {
  return `${window.location.origin}/demo/verktyg/v/${code}`;
}

const SHOWCASE: Category[] = ['Kapmaskin', 'Bilningshammare', 'Kärnborr', 'Luftrenare', 'Borrhammare', 'Sabelsåg'];

/** Tools in the store room, one per category, in an order that shows well in a demo. */
export function shelfTools(state: Map<string, ToolState>, n: number): Tool[] {
  const picked: Tool[] = [];
  for (const cat of [...SHOWCASE, ...CATEGORIES]) {
    const t = TOOLS.find((x) => x.category === cat && state.get(x.id)?.status === 'forrad' && !picked.includes(x));
    if (t) picked.push(t);
    if (picked.length === n) break;
  }
  return picked;
}

export const CATEGORY_ICON: Record<Category, React.ElementType> = {
  Rivningsrobot: Bot,
  Bilningshammare: Hammer,
  Borrhammare: Drill,
  Kärnborr: CircleDot,
  Väggsåg: Disc3,
  Wiresåg: Slice,
  Kapmaskin: Disc3,
  Vinkelslip: Disc,
  Sabelsåg: Slice,
  Skruvdragare: Drill,
  Dammsugare: Wind,
  Luftrenare: AirVent,
  Fläkt: Fan,
  Elverk: Zap,
  Kompressor: Gauge,
  Laser: Crosshair,
  Minidumper: Truck,
};

export function ToolIcon({ category, className = 'w-9 h-9', iconClass = 'w-[18px] h-[18px]' }: { category: Category; className?: string; iconClass?: string }) {
  const Icon = CATEGORY_ICON[category];
  return (
    <span className={`inline-flex items-center justify-center rounded-xl bg-slate-100 text-slate-600 shrink-0 ${className}`}>
      <Icon className={iconClass} aria-hidden />
    </span>
  );
}

export const STATUS: Record<ToolStatus, { label: string; badge: string; dot: string; text: string }> = {
  forrad:  { label: 'I förrådet', badge: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15', dot: 'bg-emerald-500', text: 'text-emerald-700' },
  ute:     { label: 'Ute',        badge: 'bg-blue-50 text-blue-700 ring-blue-600/15',          dot: 'bg-blue-500',    text: 'text-blue-700' },
  service: { label: 'Service',    badge: 'bg-amber-50 text-amber-800 ring-amber-600/20',       dot: 'bg-amber-500',   text: 'text-amber-700' },
  saknas:  { label: 'Saknas',     badge: 'bg-red-50 text-red-700 ring-red-600/15',             dot: 'bg-red-500',     text: 'text-red-700' },
};

export function StatusBadge({ status, size = 'sm' }: { status: ToolStatus; size?: 'sm' | 'md' }) {
  const s = STATUS[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full ring-1 ring-inset font-semibold whitespace-nowrap ${s.badge} ${size === 'md' ? 'px-2.5 py-1 text-[12px]' : 'px-2 py-0.5 text-[11px]'}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

const AVATAR_TONES = [
  'bg-sky-100 text-sky-700', 'bg-violet-100 text-violet-700', 'bg-amber-100 text-amber-800',
  'bg-emerald-100 text-emerald-700', 'bg-rose-100 text-rose-700', 'bg-indigo-100 text-indigo-700',
  'bg-teal-100 text-teal-700', 'bg-orange-100 text-orange-700',
];

export function Avatar({ personId, size = 'w-7 h-7 text-[11px]' }: { personId: string; size?: string }) {
  const p = personById.get(personId);
  if (!p) return null;
  const tone = AVATAR_TONES[Number(personId.slice(1)) % AVATAR_TONES.length];
  return (
    <span className={`inline-flex items-center justify-center rounded-full font-bold shrink-0 ${tone} ${size}`} aria-hidden>
      {initials(p.name)}
    </span>
  );
}

export function ProjectTag({ projectId, className = '' }: { projectId: string | null; className?: string }) {
  const p = projectId ? projectById.get(projectId) : null;
  if (!p) return null;
  return (
    <span className={`inline-flex items-center rounded-md bg-slate-900 text-white text-[11px] font-bold px-1.5 py-0.5 leading-none tracking-wide ${className}`}>
      {p.code}
    </span>
  );
}

export function SyncDot({ sync }: { sync: 'connecting' | 'live' | 'local' | 'offline' }) {
  const map = {
    live:       { dot: 'bg-emerald-400', label: 'Live', pulse: true },
    local:      { dot: 'bg-emerald-400', label: 'Live (lokalt)', pulse: true },
    connecting: { dot: 'bg-slate-400',   label: 'Ansluter…', pulse: false },
    offline:    { dot: 'bg-amber-400',   label: 'Offline – sparas på enheten', pulse: false },
  }[sync];
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="relative flex w-2 h-2">
        {map.pulse && <span className={`absolute inline-flex h-full w-full rounded-full opacity-60 animate-ping ${map.dot}`} />}
        <span className={`relative inline-flex w-2 h-2 rounded-full ${map.dot}`} />
      </span>
      {map.label}
    </span>
  );
}

/* ── Event descriptions ────────────────────────────────────────────── */

const name = (id: string | null) => (id ? personById.get(id)?.name ?? 'Okänd' : 'Okänd');

function source(e: DemoEvent): string {
  if (e.byId === STORE_PERSON_ID) return 'i förrådet';
  if (e.byId === MANAGER_ID) return 'av ledningen';
  return 'via mobilen';
}

export const EVENT_ICON: Record<DemoEvent['type'], { icon: React.ElementType; tone: string }> = {
  uttag:       { icon: PackageOpen,    tone: 'bg-blue-50 text-blue-600' },
  overlamning: { icon: ArrowLeftRight, tone: 'bg-violet-50 text-violet-600' },
  byt_projekt: { icon: FolderKanban,   tone: 'bg-slate-100 text-slate-600' },
  retur:       { icon: PackageCheck,   tone: 'bg-emerald-50 text-emerald-600' },
  service:     { icon: Wrench,         tone: 'bg-amber-50 text-amber-700' },
  saknas:      { icon: TriangleAlert,  tone: 'bg-red-50 text-red-600' },
};

/** One-line description of an event. `withTool` adds the tool name (feeds); history lists leave it out. */
export function describeEvent(e: DemoEvent, withTool = true): { title: React.ReactNode; meta: string } {
  const tool = toolById.get(e.toolId);
  const t = withTool && tool
    ? <><b className="font-semibold text-slate-900">{tool.name}</b> <span className="text-slate-400 font-medium">{tool.code}</span></>
    : null;
  const proj = e.projectId ? projectById.get(e.projectId)?.code : null;
  const who = <b className="font-semibold text-slate-900">{name(e.personId)}</b>;
  switch (e.type) {
    case 'uttag':
      return { title: t ? <>{who} tog ut {t}</> : <>{who} tog ut</>, meta: `Projekt ${proj} · ${source(e)}` };
    case 'overlamning':
      return { title: t ? <>{who} tog över {t} från {name(e.fromId)}</> : <>{who} tog över från {name(e.fromId)}</>, meta: `Projekt ${proj} · ${source(e)}` };
    case 'byt_projekt':
      return { title: t ? <>{who} flyttade {t} till {proj}</> : <>{who} flyttade till {proj}</>, meta: source(e) };
    case 'retur':
      return { title: t ? <>{t} lämnades tillbaka</> : 'Tillbaka i förrådet', meta: `Från ${name(e.fromId)} · ${source(e)}` };
    case 'service':
      return { title: t ? <>{t} skickades på service</> : 'Skickad på service', meta: e.note ?? source(e) };
    case 'saknas':
      return { title: t ? <>{t} markerades som saknad</> : 'Markerad som saknad', meta: e.note ?? source(e) };
  }
}

export function EventIcon({ type, className = 'w-8 h-8' }: { type: DemoEvent['type']; className?: string }) {
  const { icon: Icon, tone } = EVENT_ICON[type];
  return (
    <span className={`inline-flex items-center justify-center rounded-lg shrink-0 ${tone} ${className}`}>
      <Icon className="w-4 h-4" aria-hidden />
    </span>
  );
}
