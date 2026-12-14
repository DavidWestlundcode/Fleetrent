'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Warehouse, PackageOpen, Car, TriangleAlert, Clock, Wrench, ChevronRight, Package, Plus, Smartphone,
} from 'lucide-react';
import Header from '@/components/layout/Header';
import { useCanManage, useVerktyg } from '@/lib/verktyg/store';
import { DAY, formatKr, formatQty } from '@/lib/verktyg/format';
import { Card, CardHead, ProjectTag, useLookups } from '@/components/verktyg/ui';
import { Alert, Bar, EmptyRegister, LONG_DAYS, Stat, ToolTable } from '@/components/verktyg/tables';
import { EventRow } from '@/components/verktyg/events';
import { ToolDrawer } from '@/components/verktyg/ToolDrawer';
import { ToolForm } from '@/components/verktyg/tool-form';
import { lowStock } from '@/components/verktyg/consumables';

export default function VerktygOverviewPage() {
  const router = useRouter();
  const { tools, projects, locations, consumables, events, now, orgName } = useVerktyg();
  const manage = useCanManage();
  const lk = useLookups();
  const [toolId, setToolId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const d = useMemo(() => {
    const out = tools.filter((t) => t.status === 'ute');
    const inLoc = (id: string) => tools.filter((t) => t.status === 'inne' && t.locationId === id);
    const isLong = (t: (typeof tools)[number]) => !!t.outSince && now - t.outSince > LONG_DAYS * DAY;
    return {
      out,
      stores: locations.filter((l) => l.active && l.kind === 'forrad').map((l) => ({ l, rows: inLoc(l.id) })),
      cars: locations.filter((l) => l.active && l.kind === 'bil').map((l) => ({ l, rows: inLoc(l.id) })),
      inStore: tools.filter((t) => t.status === 'inne' && lk.location.get(t.locationId ?? '')?.kind !== 'bil'),
      inCars: tools.filter((t) => t.status === 'inne' && lk.location.get(t.locationId ?? '')?.kind === 'bil'),
      service: tools.filter((t) => t.status === 'service'),
      missing: tools.filter((t) => t.status === 'saknas'),
      damaged: tools.filter((t) => t.damageNote),
      long: out.filter(isLong),
      longest: [...out].sort((a, b) => (a.outSince ?? 0) - (b.outSince ?? 0)).slice(0, 6),
      byProject: projects.filter((p) => p.active)
        .map((p) => ({ p, rows: out.filter((t) => t.projectId === p.id) }))
        .sort((a, b) => b.rows.length - a.rows.length),
      low: consumables.filter(lowStock),
    };
  }, [tools, projects, locations, consumables, now, lk]);

  const max = Math.max(1, ...d.stores.map((x) => x.rows.length), ...d.cars.map((x) => x.rows.length), ...d.byProject.map((x) => x.rows.length));
  const go = (q: string) => router.push(`/verktyg/lista${q}`);

  return (
    <>
      <Header
        title="Verktyg"
        subtitle={orgName ? `${orgName} · var finns verktygen just nu?` : 'Var finns verktygen just nu?'}
        actions={
          <>
            {/* A full page load: the phone view gets its own camera permission (next.config.ts). */}
            <a href="/mobil" className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-[12.5px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap">
              <Smartphone className="w-3.5 h-3.5" /> Mobilvyn
            </a>
            {manage && (
              <button onClick={() => setCreating(true)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-[12.5px] font-semibold hover:bg-blue-700 whitespace-nowrap cursor-pointer">
                <Plus className="w-3.5 h-3.5" /> Nytt verktyg
              </button>
            )}
          </>
        }
      />
      <main className="flex-1 overflow-y-auto bg-slate-50/60">
        <div className="p-3 sm:p-6 space-y-5">
          {tools.length === 0 ? (
            <EmptyRegister
              title="Inga verktyg i registret än"
              text="Lägg in verktygen ett i taget, eller klistra in hela listan från Excel med internnummer, namn och kategori."
              action={manage ? (
                <div className="flex flex-wrap justify-center gap-2">
                  <Link href="/verktyg/lista?importera=1" className="px-4 py-2 rounded-lg bg-blue-600 text-white text-[13px] font-semibold">Importera från Excel</Link>
                  <button onClick={() => setCreating(true)} className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-[13px] font-medium text-slate-700 cursor-pointer">Lägg till ett verktyg</button>
                </div>
              ) : undefined}
            />
          ) : (
            <>
              {(d.missing.length > 0 || d.damaged.length > 0 || d.long.length > 0 || d.service.length > 0 || d.low.length > 0) && (
                <div className="flex flex-wrap gap-2">
                  {d.missing.length > 0 && <Alert tone="red" icon={TriangleAlert} onClick={() => go('?status=saknas')}>{d.missing.length} verktyg saknas</Alert>}
                  {d.damaged.length > 0 && <Alert tone="orange" icon={TriangleAlert} onClick={() => go('?status=skada')}>{d.damaged.length} med skadeanmälan</Alert>}
                  {d.long.length > 0 && <Alert tone="amber" icon={Clock} onClick={() => go('?status=lange')}>{d.long.length} ute mer än {LONG_DAYS} dagar</Alert>}
                  {d.low.length > 0 && <Alert tone="amber" icon={Package} onClick={() => router.push('/verktyg/forbrukning')}>{d.low.length} förbrukningsartiklar snart slut</Alert>}
                  {d.service.length > 0 && <Alert tone="slate" icon={Wrench} onClick={() => go('?status=service')}>{d.service.length} på service</Alert>}
                </div>
              )}

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <Stat title="I förrådet" value={d.inStore.length} sub={`av ${tools.length} verktyg och maskiner`} icon={Warehouse} color="green" onClick={() => go('?status=forrad')} />
                <Stat title="I servicebilar" value={d.inCars.length} sub={`${d.cars.length} ${d.cars.length === 1 ? 'bil' : 'bilar'}`} icon={Car} color="teal" onClick={() => router.push('/verktyg/servicebilar')} />
                <Stat title="Ute på projekt" value={d.out.length} sub={`värde ${formatKr(d.out.reduce((s, t) => s + t.purchasePrice, 0))}`} icon={PackageOpen} color="blue" onClick={() => go('?status=ute')} />
                <Stat title="Service och saknas" value={d.service.length + d.missing.length} sub={`${d.service.length} service · ${d.missing.length} saknas`} icon={Wrench} color="amber" onClick={() => go(d.missing.length ? '?status=saknas' : '?status=service')} />
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
                <Card className="xl:col-span-2">
                  <CardHead title="Var finns verktygen?" sub="Förråd, servicebilar och projekt just nu" />
                  <ul className="p-2">
                    {d.stores.map(({ l, rows }) => (
                      <PlaceRow key={l.id} onClick={() => go(`?plats=${l.id}`)} badge={<span className="inline-flex items-center justify-center w-8 h-6 rounded-md bg-emerald-100 text-emerald-700"><Warehouse className="w-3.5 h-3.5" /></span>}
                        title={l.name} sub="Förråd" value={rows.length} max={max} tone="bg-emerald-400" worth={rows.reduce((s, t) => s + t.purchasePrice, 0)} />
                    ))}
                    {d.cars.map(({ l, rows }) => (
                      <PlaceRow key={l.id} onClick={() => router.push(`/verktyg/servicebilar?bil=${l.id}`)} badge={<span className="inline-flex items-center justify-center w-8 h-6 rounded-md bg-teal-100 text-teal-700"><Car className="w-3.5 h-3.5" /></span>}
                        title={l.name} sub={lk.person.get(l.driverId ?? '')?.name ?? 'Ingen förare'} value={rows.length} max={max} tone="bg-teal-400" worth={rows.reduce((s, t) => s + t.purchasePrice, 0)} />
                    ))}
                    {d.byProject.map(({ p, rows }) => (
                      <PlaceRow key={p.id} onClick={() => router.push(`/verktyg/projekt?projekt=${p.id}`)} badge={<ProjectTag project={p} className="w-8 justify-center py-1" />}
                        title={p.name || p.code} sub={p.place} value={rows.length} max={max} tone="bg-blue-500" worth={rows.reduce((s, t) => s + t.purchasePrice, 0)} />
                    ))}
                    {d.byProject.length === 0 && (
                      <li className="px-3 py-3 text-[12.5px] text-slate-400">Inga aktiva projekt. <Link href="/verktyg/projekt" className="text-blue-600 font-medium">Lägg upp projekt</Link></li>
                    )}
                  </ul>
                </Card>

                <Card>
                  <CardHead
                    title="Senaste händelser"
                    sub="Uppdateras automatiskt"
                    right={<Link href="/verktyg/handelser" className="flex items-center gap-1 text-[12px] font-medium text-blue-600 hover:text-blue-700">Visa alla <ChevronRight className="w-3 h-3" /></Link>}
                  />
                  {events.length === 0 ? (
                    <p className="px-5 py-8 text-center text-[13px] text-slate-400">Inget registrerat än.</p>
                  ) : (
                    <ul className="divide-y divide-slate-50">
                      {events.slice(0, 8).map((e) => <EventRow key={e.id} e={e} onTool={setToolId} compact />)}
                    </ul>
                  )}
                </Card>
              </div>

              {d.low.length > 0 && (
                <Card>
                  <CardHead title="Dags att beställa" sub="Förbrukningsartiklar som nått sin gräns" right={<Link href="/verktyg/forbrukning" className="flex items-center gap-1 text-[12px] font-medium text-blue-600">Förbrukning <ChevronRight className="w-3 h-3" /></Link>} />
                  <ul className="divide-y divide-slate-50">
                    {d.low.map((c) => (
                      <li key={c.id} className="flex items-center justify-between gap-3 px-5 py-3 text-[13px]">
                        <span className="font-medium text-slate-900">{c.name}</span>
                        <span className="text-amber-700 font-semibold tabular-nums">{formatQty(c.stock)} {c.unit} kvar <span className="text-slate-400 font-normal">(gräns {formatQty(c.reorderLevel)})</span></span>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}

              <Card>
                <CardHead title="Ute längst" sub="Verktyg som varit borta längst tid" right={<button onClick={() => go('?status=ute')} className="flex items-center gap-1 text-[12px] font-medium text-blue-600 hover:text-blue-700 cursor-pointer">Alla som är ute <ChevronRight className="w-3 h-3" /></button>} />
                <ToolTable tools={d.longest} onTool={setToolId} showDays empty="Inga verktyg är ute just nu." />
              </Card>
            </>
          )}
        </div>
      </main>
      {toolId && <ToolDrawer toolId={toolId} onClose={() => setToolId(null)} />}
      {creating && <ToolForm onClose={() => setCreating(false)} onSaved={(t) => setToolId(t.id)} />}
    </>
  );
}

function PlaceRow({ onClick, badge, title, sub, value, max, tone, worth }: { onClick: () => void; badge: React.ReactNode; title: string; sub: string; value: number; max: number; tone: string; worth: number }) {
  return (
    <li>
      <button onClick={onClick} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-50 text-left cursor-pointer">
        {badge}
        <span className="w-44 sm:w-56 min-w-0">
          <span className="block truncate text-[13px] font-medium text-slate-900">{title}</span>
          {sub && <span className="block truncate text-[11px] text-slate-400">{sub}</span>}
        </span>
        <Bar value={value} max={max} tone={tone} />
        <span className="w-10 text-right text-[13px] font-semibold tabular-nums text-slate-900">{value}</span>
        <span className="hidden sm:block w-20 text-right text-[12px] text-slate-400 tabular-nums">{formatKr(worth)}</span>
      </button>
    </li>
  );
}
