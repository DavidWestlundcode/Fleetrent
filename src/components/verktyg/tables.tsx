'use client';

import { ChevronRight, TriangleAlert } from 'lucide-react';
import { useVerktyg } from '@/lib/verktyg/store';
import { daysSince, timeAgo } from '@/lib/verktyg/format';
import type { Tool } from '@/lib/verktyg/types';
import { Avatar, LocationIcon, ProjectTag, StatusBadge, ToolIcon, useLookups } from './ui';

export const LONG_DAYS = 30;

export function ToolTable({ tools, onTool, showDays = false, empty = 'Inga verktyg matchar.' }: { tools: Tool[]; onTool: (id: string) => void; showDays?: boolean; empty?: string }) {
  const lk = useLookups();
  const now = useVerktyg((s) => s.now);
  if (tools.length === 0) return <p className="px-5 py-10 text-center text-[13px] text-slate-400">{empty}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-100">
            <th className="px-5 py-2.5 font-semibold">Verktyg</th>
            <th className="px-3 py-2.5 font-semibold">Status</th>
            <th className="px-3 py-2.5 font-semibold">Hos / plats</th>
            <th className="px-3 py-2.5 font-semibold">Projekt</th>
            <th className="px-5 py-2.5 font-semibold text-right">{showDays ? 'Ute i' : 'Sedan'}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50">
          {tools.map((tool) => {
            const holder = lk.person.get(tool.holderId ?? '');
            const loc = lk.location.get(tool.locationId ?? '');
            const days = tool.outSince ? daysSince(tool.outSince, now) : 0;
            return (
              <tr key={tool.id} onClick={() => onTool(tool.id)} className="hover:bg-slate-50 cursor-pointer">
                <td className="px-5 py-2.5">
                  <span className="flex items-center gap-3">
                    <ToolIcon category={tool.category} className="w-8 h-8" iconClass="w-4 h-4" />
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 font-medium text-slate-900">
                        <span className="truncate">{tool.name}</span>
                        {tool.damageNote && <TriangleAlert className="w-3.5 h-3.5 text-orange-500 shrink-0" aria-label="Skada anmäld" />}
                      </span>
                      <span className="block text-[11.5px] text-slate-400">{tool.number}{tool.category ? ` · ${tool.category}` : ''}</span>
                    </span>
                  </span>
                </td>
                <td className="px-3 py-2.5"><StatusBadge tool={tool} /></td>
                <td className="px-3 py-2.5">
                  {tool.status === 'ute' && holder ? (
                    <span className="flex items-center gap-2 whitespace-nowrap"><Avatar person={holder} size="w-6 h-6 text-[10px]" />{holder.name}</span>
                  ) : tool.status === 'inne' && loc ? (
                    <span className="flex items-center gap-1.5 whitespace-nowrap text-slate-600">
                      <LocationIcon location={loc} className="w-3.5 h-3.5 text-slate-400" />
                      {loc.name}
                      {loc.kind === 'bil' && lk.person.get(loc.driverId ?? '') && <span className="text-slate-400">· {lk.person.get(loc.driverId ?? '')!.name}</span>}
                    </span>
                  ) : <span className="text-slate-300">–</span>}
                </td>
                <td className="px-3 py-2.5">{tool.status === 'ute' && tool.projectId ? <ProjectTag project={lk.project.get(tool.projectId)} /> : <span className="text-slate-300">–</span>}</td>
                <td className={`px-5 py-2.5 text-right whitespace-nowrap tabular-nums ${showDays && days > LONG_DAYS ? 'text-amber-700 font-semibold' : 'text-slate-500'}`}>
                  {showDays ? `${days} dagar` : tool.since ? timeAgo(tool.since, now) : '–'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const ACCENT = {
  green: { bar: 'bg-emerald-500', bg: 'bg-emerald-50', fg: 'text-emerald-600' },
  teal: { bar: 'bg-teal-500', bg: 'bg-teal-50', fg: 'text-teal-600' },
  blue: { bar: 'bg-blue-500', bg: 'bg-blue-50', fg: 'text-blue-600' },
  amber: { bar: 'bg-amber-400', bg: 'bg-amber-50', fg: 'text-amber-600' },
  red: { bar: 'bg-red-500', bg: 'bg-red-50', fg: 'text-red-600' },
};

export function Stat({ title, value, sub, icon: Icon, color, onClick }: { title: string; value: number | string; sub: string; icon: React.ElementType; color: keyof typeof ACCENT; onClick?: () => void }) {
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

export function Alert({ tone, icon: Icon, onClick, children }: { tone: 'red' | 'amber' | 'orange' | 'slate'; icon: React.ElementType; onClick: () => void; children: React.ReactNode }) {
  const cls = {
    red: 'bg-red-50 text-red-700 border-red-200/70 hover:bg-red-100',
    amber: 'bg-amber-50 text-amber-800 border-amber-200/70 hover:bg-amber-100',
    orange: 'bg-orange-50 text-orange-800 border-orange-200/70 hover:bg-orange-100',
    slate: 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50',
  }[tone];
  return (
    <button onClick={onClick} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12.5px] font-medium transition-colors cursor-pointer ${cls}`}>
      <Icon className="w-3.5 h-3.5" aria-hidden /> {children} <ChevronRight className="w-3 h-3 opacity-60" />
    </button>
  );
}

export function Bar({ value, max, tone }: { value: number; max: number; tone: string }) {
  return (
    <span className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
      <span className={`block h-full rounded-full ${tone} transition-[width] duration-500`} style={{ width: `${max ? (value / max) * 100 : 0}%` }} />
    </span>
  );
}

export function EmptyRegister({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
      <p className="text-[15px] font-semibold text-slate-900">{title}</p>
      <p className="mt-1 text-[13px] text-slate-500 max-w-md mx-auto">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
