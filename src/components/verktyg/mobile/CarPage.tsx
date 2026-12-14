'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Car, ChevronRight, CircleCheck, Plus } from 'lucide-react';
import { useCanManage, useMe, useVerktyg } from '@/lib/verktyg/store';
import { compareNumbers, findTool, searchTools } from '@/lib/verktyg/format';
import type { Tool } from '@/lib/verktyg/types';
import { ToolIcon, useLookups, whereText } from '../ui';
import { HOME, MobileError, NotLinked, Shell } from './shell';

export function MobileCar() {
  const me = useMe();
  const manage = useCanManage();
  const { locations, tools, register } = useVerktyg();
  const lk = useLookups();
  const cars = me ? locations.filter((l) => l.kind === 'bil' && l.active && l.driverId === me.id) : [];
  const [carId, setCarId] = useState<string | null>(null);
  const [num, setNum] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState('');
  const back = { href: HOME, label: 'Start' };

  if (!me) return <Shell back={back}><NotLinked /></Shell>;
  const car = cars.find((c) => c.id === carId) ?? cars[0];
  if (!car) {
    return (
      <Shell back={back}>
        <div className="text-center pt-10">
          <Car className="w-11 h-11 text-slate-400 mx-auto" aria-hidden />
          <h1 className="text-[19px] font-bold text-slate-900 mt-4">Du har ingen servicebil</h1>
          <p className="text-[14px] text-slate-500 mt-2">När förrådet sätter dig som förare på en bil ser du bilens verktyg här.</p>
          {manage && <Link href="/verktyg/servicebilar" className="inline-block mt-4 text-[14px] font-medium text-blue-600">Servicebilar i datorvyn</Link>}
        </div>
      </Shell>
    );
  }

  const inCar = tools.filter((t) => t.status === 'inne' && t.locationId === car.id).sort(compareNumbers);
  const away = tools.filter((t) => t.homeLocationId === car.id && !(t.status === 'inne' && t.locationId === car.id)).sort(compareNumbers);
  const hits = num.trim() ? searchTools(tools, num, 5).filter((t) => !(t.status === 'inne' && t.locationId === car.id)) : [];

  const add = async (tool: Tool) => {
    setBusy(true); setError(''); setFlash('');
    const res = await register({ toolId: tool.id, type: 'flytt', locationId: car.id });
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    setNum('');
    setFlash(`${tool.number} ${tool.name} ligger nu i ${car.name}.`);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const tool = findTool(tools, num) ?? (hits.length === 1 ? hits[0] : undefined);
    if (!tool) { setError(`Hittar inget verktyg med numret ${num.trim()}.`); return; }
    if (tool.status === 'inne' && tool.locationId === car.id) { setError(`${tool.number} ligger redan i bilen.`); return; }
    void add(tool);
  };

  return (
    <Shell back={back}>
      {cars.length > 1 && (
        <div className="flex gap-1 rounded-xl bg-slate-200/70 p-1 mb-4">
          {cars.map((c) => (
            <button key={c.id} onClick={() => setCarId(c.id)} aria-pressed={c.id === car.id} className={`flex-1 rounded-lg py-2 text-[14px] font-semibold cursor-pointer ${c.id === car.id ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500'}`}>{c.name}</button>
          ))}
        </div>
      )}
      <div className="flex items-center gap-3">
        <span className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center"><Car className="w-6 h-6" /></span>
        <div>
          <h1 className="text-[21px] font-bold text-slate-900 leading-tight">{car.name}</h1>
          <p className="text-[13px] text-slate-500">{car.regNumber ? `${car.regNumber} · ` : ''}{inCar.length} verktyg i bilen</p>
        </div>
      </div>

      <form onSubmit={submit} className="mt-5 rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <label htmlFor="carnum" className="block text-[14px] font-semibold text-slate-900">Lägg in verktyg i bilen</label>
        <p className="text-[12.5px] text-slate-500 -mt-2">Verktyget hör hemma i bilen från och med nu. Du kan också scanna det och välja ”Lägg i min bil”.</p>
        <div className="flex gap-2">
          <input
            id="carnum" value={num} onChange={(e) => { setNum(e.target.value); setError(''); }}
            placeholder="Verktygets nummer" autoComplete="off" autoCapitalize="characters"
            className="flex-1 min-w-0 h-12 px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-[16px] font-semibold tracking-wide focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400"
          />
          <button type="submit" disabled={busy || !num.trim()} className="shrink-0 px-4 h-12 rounded-xl bg-slate-900 text-white text-[15px] font-semibold disabled:bg-slate-300 cursor-pointer">
            <Plus className="w-5 h-5" aria-label="Lägg in" />
          </button>
        </div>
        {hits.length > 0 && !findTool(tools, num) && (
          <ul className="divide-y divide-slate-100 -mx-1">
            {hits.map((t) => (
              <li key={t.id}>
                <button type="button" disabled={busy} onClick={() => add(t)} className="w-full flex items-center gap-3 px-1 py-2.5 text-left cursor-pointer">
                  <ToolIcon category={t.category} className="w-8 h-8" iconClass="w-4 h-4" />
                  <span className="flex-1 min-w-0 text-[14px]"><b className="text-slate-900">{t.number}</b> <span className="text-slate-600">{t.name}</span></span>
                  <Plus className="w-4 h-4 text-slate-400" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <MobileError>{error}</MobileError>
        {flash && <p className="flex items-center gap-2 text-[13.5px] text-emerald-700"><CircleCheck className="w-4 h-4" /> {flash}</p>}
      </form>

      <section className="mt-6">
        <h2 className="text-[15px] font-semibold text-slate-900 mb-2.5">I bilen</h2>
        {inCar.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 p-5 text-center text-[13.5px] text-slate-500">Bilen är tom.</p>
        ) : (
          <ul className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100 overflow-hidden">
            {inCar.map((t) => <Row key={t.id} tool={t} sub={t.category} />)}
          </ul>
        )}
      </section>

      {away.length > 0 && (
        <section className="mt-6">
          <h2 className="text-[15px] font-semibold text-slate-900 mb-1">Hör hemma i bilen men är inte där</h2>
          <p className="text-[12.5px] text-slate-500 mb-2.5">De här hamnar i bilen igen när de lämnas tillbaka.</p>
          <ul className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100 overflow-hidden">
            {away.map((t) => <Row key={t.id} tool={t} sub={whereText(t, lk)} />)}
          </ul>
        </section>
      )}
    </Shell>
  );
}

function Row({ tool, sub }: { tool: Tool; sub: string }) {
  return (
    <li>
      <Link href={`/v/${tool.id}`} className="flex items-center gap-3 px-3.5 py-3 active:bg-slate-50">
        <ToolIcon category={tool.category} />
        <span className="flex-1 min-w-0">
          <span className="block text-[14.5px] font-semibold text-slate-900 truncate">{tool.name} <span className="text-slate-400 font-medium text-[12px]">{tool.number}</span></span>
          <span className="block text-[12.5px] text-slate-500 truncate">{sub}</span>
        </span>
        <ChevronRight className="w-4 h-4 text-slate-300" />
      </Link>
    </li>
  );
}
