'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Warehouse, PackageOpen, Car, TriangleAlert, Clock, Wrench, ChevronRight, Package, Plus, CircleCheck, Circle, X,
} from 'lucide-react';
import Header from '@/components/layout/Header';
import { useCanManage, useVerktyg } from '@/lib/verktyg/store';
import { DAY, formatKr, formatQty, timeAgo } from '@/lib/verktyg/format';
import { Avatar, Card, CardHead, ProjectTag, useLookups } from '@/components/verktyg/ui';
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
  const setup = useSetup();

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
  const showSetup = manage && !setup.complete && !setup.hidden;

  return (
    <>
      <Header
        title="Verktyg"
        subtitle={orgName ? `${orgName} · var finns verktygen just nu?` : 'Var finns verktygen just nu?'}
        actions={
          <>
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
          {showSetup && <GettingStarted setup={setup} />}

          {tools.length === 0 ? (
            <>
              {!showSetup && (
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
              )}
              {projects.some((p) => p.active) && <RecentProjects />}
            </>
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

              <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
                <RecentProjects className="xl:col-span-2" />
                <LastWeek />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <PeopleOut />
                <ConsumptionMonth />
                <RegisterSummary />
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

/* ── Kom igång ─────────────────────────────────────────────────────── */

type SetupStep = { id: string; title: string; text: string; href: string; done: boolean; optional?: boolean };

function useSetup() {
  const { orgId, tools, people, projects, locations, consumables, events, accountRoles } = useVerktyg();
  const key = `fleetos-verktyg-kom-igang:${orgId ?? ''}`;
  const [hidden, setHidden] = useState(() => typeof window !== 'undefined' && window.localStorage.getItem(key) === 'dold');
  const steps: SetupStep[] = [
    { id: 'forrad', title: 'Lägg upp förråden', text: 'Var verktygen hör hemma när de är inne.', href: '/settings?tab=verktyg', done: locations.some((l) => l.kind === 'forrad' && l.active) },
    { id: 'personal', title: 'Lägg in personalen', text: 'Alla som tar ut verktyg, med telefonnummer.', href: '/verktyg/personal', done: people.some((p) => p.active) },
    { id: 'bilar', title: 'Lägg in servicebilarna', text: 'Med vem som kör. Verktygen i bilen följer bilen.', href: '/verktyg/servicebilar', done: locations.some((l) => l.kind === 'bil' && l.active) },
    { id: 'projekt', title: 'Lägg upp projekten', text: 'För hand, eller hämta dem från Fortnox under Inställningar.', href: '/verktyg/projekt', done: projects.length > 0 },
    { id: 'verktyg', title: 'Lägg in verktygen', text: 'Klistra in listan från Excel med era egna nummer.', href: '/verktyg/lista?importera=1', done: tools.length > 0 },
    { id: 'etiketter', title: 'Skriv ut QR-etiketter', text: 'Klart när det första verktyget har tagits ut.', href: '/verktyg/etiketter', done: events.length > 0 },
    { id: 'inlogg', title: 'Ge teknikerna inloggning', text: 'Under Personal, med rollen Tekniker.', href: '/verktyg/personal', done: people.some((p) => p.userId && accountRoles[p.userId] === 'tekniker') },
    { id: 'forbrukning', title: 'Lägg upp förbrukningsartiklar', text: 'Till exempel sågblad och borr, med beställningsgräns.', href: '/verktyg/forbrukning', done: consumables.length > 0, optional: true },
  ];
  const required = steps.filter((s) => !s.optional);
  return {
    steps,
    doneCount: steps.filter((s) => s.done).length,
    complete: required.every((s) => s.done),
    hidden,
    hide: () => { window.localStorage.setItem(key, 'dold'); setHidden(true); },
  };
}

function GettingStarted({ setup }: { setup: ReturnType<typeof useSetup> }) {
  const { steps, doneCount, hide } = setup;
  const next = steps.find((s) => !s.done && !s.optional) ?? steps.find((s) => !s.done);
  return (
    <Card>
      <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-100">
        <div className="min-w-0">
          <h2 className="text-[14px] font-semibold text-slate-900">Kom igång med verktygsregistret</h2>
          <p className="text-[12px] text-slate-500 mt-0.5">{doneCount} av {steps.length} klara{next ? ` · nästa: ${next.title.toLowerCase()}` : ''}</p>
        </div>
        <button onClick={hide} className="flex items-center gap-1 px-2 py-1 rounded-md text-[12px] text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer" aria-label="Dölj kom igång-listan">
          <X className="w-3.5 h-3.5" /> Dölj
        </button>
      </div>
      <div className="px-5 pt-3">
        <span className="block h-1.5 rounded-full bg-slate-100 overflow-hidden">
          <span className="block h-full rounded-full bg-blue-500 transition-[width] duration-500" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
        </span>
      </div>
      <ol className="grid grid-cols-1 md:grid-cols-2 gap-x-4 p-2">
        {steps.map((s) => (
          <li key={s.id}>
            <Link href={s.href} className={`flex items-start gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-50 ${s === next ? 'bg-blue-50/60' : ''}`}>
              {s.done
                ? <CircleCheck className="w-[18px] h-[18px] mt-px shrink-0 text-emerald-500" aria-label="Klar" />
                : <Circle className="w-[18px] h-[18px] mt-px shrink-0 text-slate-300" aria-label="Inte klar" />}
              <span className="min-w-0 flex-1">
                <span className={`block text-[13px] font-medium ${s.done ? 'text-slate-400 line-through decoration-slate-300' : 'text-slate-900'}`}>
                  {s.title}{s.optional && <span className="ml-1.5 text-[11px] font-normal text-slate-400 no-underline">valfritt</span>}
                </span>
                {!s.done && <span className="block text-[12px] text-slate-500">{s.text}</span>}
              </span>
              {!s.done && <ChevronRight className="w-4 h-4 mt-0.5 shrink-0 text-slate-300" aria-hidden />}
            </Link>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/* ── Senaste projekt ───────────────────────────────────────────────── */

function RecentProjects({ className = '' }: { className?: string }) {
  const { projects, tools, events, movements, now } = useVerktyg();
  const rows = useMemo(() => {
    const last = new Map<string, number>();
    const bump = (id: string | null, ts: number) => { if (id && ts > (last.get(id) ?? 0)) last.set(id, ts); };
    for (const e of events) bump(e.projectId, e.ts);
    for (const m of movements) bump(m.projectId, m.ts);
    return projects.filter((p) => p.active).map((p) => {
      const out = tools.filter((t) => t.status === 'ute' && t.projectId === p.id);
      return {
        p,
        last: last.get(p.id) ?? p.createdAt,
        used: last.has(p.id),
        out: out.length,
        people: new Set(out.map((t) => t.holderId).filter(Boolean)).size,
        taken: movements.filter((m) => m.type === 'uttag' && m.projectId === p.id).length,
      };
    }).sort((a, b) => b.last - a.last).slice(0, 6);
  }, [projects, tools, events, movements]);
  const activeCount = projects.filter((p) => p.active).length;

  return (
    <Card className={className}>
      <CardHead
        title="Senaste projekt"
        sub={`${activeCount} aktiva · senast använda först`}
        right={<Link href="/verktyg/projekt" className="flex items-center gap-1 text-[12px] font-medium text-blue-600 hover:text-blue-700">Alla projekt <ChevronRight className="w-3 h-3" /></Link>}
      />
      {rows.length === 0 ? (
        <p className="px-5 py-8 text-center text-[13px] text-slate-400">Inga aktiva projekt. <Link href="/verktyg/projekt" className="text-blue-600 font-medium">Lägg upp projekt</Link></p>
      ) : (
        <ul className="p-2">
          {rows.map(({ p, last, used, out, people, taken }) => (
            <li key={p.id}>
              <Link href={`/verktyg/projekt?projekt=${p.id}`} className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-50">
                <ProjectTag project={p} className="min-w-[3.5rem] justify-center py-1 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-slate-900">{p.name || p.code}</span>
                  <span className="block truncate text-[11.5px] text-slate-400">
                    {[p.place, used ? `senast ${timeAgo(last, Math.max(now, last))}` : `upplagt ${timeAgo(last, Math.max(now, last))}`].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <span className="hidden sm:flex items-center gap-4 text-[12px] text-slate-500 tabular-nums">
                  <span title="Verktyg ute på projektet"><span className="font-semibold text-slate-900">{out}</span> verktyg</span>
                  <span title="Personer med verktyg på projektet"><span className="font-semibold text-slate-900">{people}</span> pers.</span>
                  <span title="Uttag av förbrukning till projektet"><span className="font-semibold text-slate-900">{taken}</span> uttag förbr.</span>
                </span>
                <span className="sm:hidden text-[12px] font-semibold text-slate-900 tabular-nums">{out}</span>
                <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/* ── Senaste 7 dagarna ─────────────────────────────────────────────── */

function LastWeek() {
  const { events, movements, now } = useVerktyg();
  const rows = useMemo(() => {
    const week = now - 7 * DAY;
    const prev = now - 14 * DAY;
    const count = (types: string[], from: number, to: number) => events.filter((e) => types.includes(e.type) && e.ts >= from && e.ts < to).length;
    const taken = (from: number, to: number) => movements.filter((m) => m.type === 'uttag' && m.ts >= from && m.ts < to).length;
    const row = (label: string, types: string[]) => ({ label, now: count(types, week, Infinity), before: count(types, prev, week) });
    return [
      row('Uttag', ['uttag']),
      row('Tillbakalämnade', ['retur']),
      row('Överlämningar och flyttar', ['overlamning', 'byt_projekt', 'flytt']),
      row('Skadeanmälningar', ['skada']),
      row('Anmälda som saknade', ['saknas']),
      { label: 'Uttag av förbrukning', now: taken(week, Infinity), before: taken(prev, week) },
    ];
  }, [events, movements, now]);

  return (
    <Card>
      <CardHead title="Senaste 7 dagarna" sub="Jämfört med veckan innan" right={<Link href="/verktyg/handelser" className="flex items-center gap-1 text-[12px] font-medium text-blue-600 hover:text-blue-700">Händelser <ChevronRight className="w-3 h-3" /></Link>} />
      <ul className="divide-y divide-slate-50">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center justify-between gap-3 px-5 py-2.5 text-[13px]">
            <span className="text-slate-600">{r.label}</span>
            <span className="flex items-baseline gap-2 tabular-nums">
              <span className="font-semibold text-slate-900">{r.now}</span>
              <span className="w-16 text-right text-[11.5px] text-slate-400">förra {r.before}</span>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/* ── Vem har verktyg ute? ──────────────────────────────────────────── */

function PeopleOut() {
  const { tools, now } = useVerktyg();
  const lk = useLookups();
  const rows = useMemo(() => {
    const by = new Map<string, { count: number; oldest: number }>();
    for (const t of tools) {
      if (t.status !== 'ute' || !t.holderId) continue;
      const cur = by.get(t.holderId) ?? { count: 0, oldest: Infinity };
      cur.count++;
      if (t.outSince && t.outSince < cur.oldest) cur.oldest = t.outSince;
      by.set(t.holderId, cur);
    }
    return [...by.entries()].map(([id, v]) => ({ person: lk.person.get(id), id, ...v }))
      .sort((a, b) => b.count - a.count || a.oldest - b.oldest).slice(0, 6);
  }, [tools, lk]);

  return (
    <Card>
      <CardHead title="Vem har verktyg ute?" sub="Flest först" right={<Link href="/verktyg/personal" className="flex items-center gap-1 text-[12px] font-medium text-blue-600 hover:text-blue-700">Personal <ChevronRight className="w-3 h-3" /></Link>} />
      {rows.length === 0 ? (
        <p className="px-5 py-8 text-center text-[13px] text-slate-400">Ingen har verktyg ute just nu.</p>
      ) : (
        <ul className="p-2">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={`/verktyg/personal?person=${r.id}`} className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-slate-50">
                <Avatar person={r.person} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-slate-900">{r.person?.name ?? 'Okänd'}</span>
                  {Number.isFinite(r.oldest) && (
                    <span className="block text-[11.5px] text-slate-400">längst ute {Math.max(0, Math.floor((now - r.oldest) / DAY))} dagar</span>
                  )}
                </span>
                <span className="text-[13px] font-semibold text-slate-900 tabular-nums">{r.count}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/* ── Förbrukning, 30 dagar ─────────────────────────────────────────── */

function ConsumptionMonth() {
  const { movements, consumables, now } = useVerktyg();
  const rows = useMemo(() => {
    const from = now - 30 * DAY;
    const by = new Map<string, { qty: number; projects: Set<string> }>();
    for (const m of movements) {
      if (m.type !== 'uttag' || m.ts < from) continue;
      const cur = by.get(m.consumableId) ?? { qty: 0, projects: new Set<string>() };
      cur.qty += -m.delta;
      if (m.projectId) cur.projects.add(m.projectId);
      by.set(m.consumableId, cur);
    }
    const byId = new Map(consumables.map((c) => [c.id, c]));
    return [...by.entries()]
      .map(([id, v]) => ({ c: byId.get(id), id, qty: v.qty, projects: v.projects.size }))
      .filter((r) => r.c && r.qty > 0)
      .sort((a, b) => b.qty - a.qty).slice(0, 6);
  }, [movements, consumables, now]);

  return (
    <Card>
      <CardHead title="Förbrukning, 30 dagar" sub="Mest uttaget" right={<Link href="/verktyg/forbrukning" className="flex items-center gap-1 text-[12px] font-medium text-blue-600 hover:text-blue-700">Förbrukning <ChevronRight className="w-3 h-3" /></Link>} />
      {rows.length === 0 ? (
        <p className="px-5 py-8 text-center text-[13px] text-slate-400">
          {consumables.length ? 'Inget uttaget de senaste 30 dagarna.' : 'Inga förbrukningsartiklar upplagda.'}
        </p>
      ) : (
        <ul className="divide-y divide-slate-50">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-[13px]">
              <span className="min-w-0">
                <span className="block truncate font-medium text-slate-900">{r.c!.name}</span>
                <span className="block text-[11.5px] text-slate-400">{r.projects} projekt · {formatQty(r.c!.stock)} {r.c!.unit} kvar</span>
              </span>
              <span className="font-semibold text-slate-900 tabular-nums whitespace-nowrap">{formatQty(r.qty)} {r.c!.unit}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/* ── Registret ─────────────────────────────────────────────────────── */

function RegisterSummary() {
  const { tools, people, projects, locations, consumables } = useVerktyg();
  const s = useMemo(() => {
    const cats = new Map<string, number>();
    for (const t of tools) if (t.category) cats.set(t.category, (cats.get(t.category) ?? 0) + 1);
    const top = [...cats.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
    const activePeople = people.filter((p) => p.active);
    return {
      worth: tools.reduce((sum, t) => sum + t.purchasePrice, 0),
      categories: cats.size,
      top,
      people: activePeople.length,
      logins: activePeople.filter((p) => p.userId).length,
      cars: locations.filter((l) => l.kind === 'bil' && l.active).length,
      stores: locations.filter((l) => l.kind === 'forrad' && l.active).length,
      projects: projects.filter((p) => p.active).length,
      consumables: consumables.length,
    };
  }, [tools, people, projects, locations, consumables]);

  const rows: { label: string; value: string; href: string }[] = [
    { label: 'Verktyg och maskiner', value: String(tools.length), href: '/verktyg/lista' },
    { label: 'Inköpsvärde', value: formatKr(s.worth), href: '/verktyg/lista' },
    { label: 'Kategorier', value: String(s.categories), href: '/verktyg/lista' },
    { label: 'Personal', value: `${s.people} (${s.logins} med inlogg)`, href: '/verktyg/personal' },
    { label: 'Förråd och servicebilar', value: `${s.stores} + ${s.cars}`, href: '/verktyg/servicebilar' },
    { label: 'Aktiva projekt', value: String(s.projects), href: '/verktyg/projekt' },
    { label: 'Förbrukningsartiklar', value: String(s.consumables), href: '/verktyg/forbrukning' },
  ];

  return (
    <Card>
      <CardHead title="Registret" sub={s.top.length ? `Mest: ${s.top.map(([c, n]) => `${c} (${n})`).join(', ')}` : 'Allt som finns upplagt'} />
      <ul className="divide-y divide-slate-50">
        {rows.map((r) => (
          <li key={r.label}>
            <Link href={r.href} className="flex items-center justify-between gap-3 px-5 py-2.5 text-[13px] hover:bg-slate-50">
              <span className="text-slate-600">{r.label}</span>
              <span className="font-semibold text-slate-900 tabular-nums">{r.value}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
