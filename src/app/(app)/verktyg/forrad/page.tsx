'use client';

import { useMemo, useState } from 'react';
import { PackageOpen, PackageCheck, X, TriangleAlert, Keyboard, Camera, Search } from 'lucide-react';
import Header from '@/components/layout/Header';
import { useCanManage, useVerktyg, defaultStore } from '@/lib/verktyg/store';
import { daysSince, timeAgo, firstName } from '@/lib/verktyg/format';
import {
  Avatar, Card, ErrorText, EventIcon, Flash, ProjectTag, StatusBadge, ToolIcon, describeEvent, inputCls, useLookups,
} from '@/components/verktyg/ui';
import { ScanBox } from '@/components/verktyg/ScanBox';
import { ConsumablePicker, type Picked } from '@/components/verktyg/consumables';
import type { Tool } from '@/lib/verktyg/types';

type Mode = 'ut' | 'in';

export default function ForradPage() {
  const { tools, people, projects, locations, events, consumables, userId, now, register } = useVerktyg();
  const manage = useCanManage();
  const lk = useLookups();
  const stores = locations.filter((l) => l.active && l.kind === 'forrad');
  const [storeId, setStoreId] = useState(() => defaultStore(locations)?.id ?? '');
  const [mode, setMode] = useState<Mode>('ut');
  const [personId, setPersonId] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [basket, setBasket] = useState<string[]>([]);
  const [photos, setPhotos] = useState<Record<string, File[]>>({});
  const [serviceFor, setServiceFor] = useState<Set<string>>(() => new Set());
  const [picked, setPicked] = useState<Picked>([]);
  const [note, setNote] = useState('');
  const [personQ, setPersonQ] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const workers = people.filter((p) => p.active).sort((a, b) => a.name.localeCompare(b.name, 'sv'));
  const shownWorkers = personQ.trim() ? workers.filter((p) => p.name.toLowerCase().includes(personQ.trim().toLowerCase())) : workers;
  const activeProjects = projects.filter((p) => p.active).sort((a, b) => a.code.localeCompare(b.code, 'sv', { numeric: true }));
  const basketTools = basket.map((id) => lk.tool.get(id)).filter(Boolean) as Tool[];
  const basketCategories = useMemo(() => Array.from(new Set(basketTools.map((t) => t.category).filter(Boolean))), [basketTools]);

  const counts = useMemo(() => ({
    inne: tools.filter((t) => t.status === 'inne' && t.locationId === storeId).length,
    ute: tools.filter((t) => t.status === 'ute').length,
    service: tools.filter((t) => t.status === 'service').length,
    saknas: tools.filter((t) => t.status === 'saknas').length,
  }), [tools, storeId]);

  const startOfDay = new Date(new Date(now).setHours(0, 0, 0, 0)).getTime();
  const today = events.filter((e) => e.ts >= startOfDay && e.byUserId === userId).slice(0, 8);

  const reset = () => { setBasket([]); setPhotos({}); setServiceFor(new Set()); setPicked([]); setNote(''); setError(''); };
  const switchMode = (m: Mode) => { setMode(m); reset(); setDone(null); };

  const choosePerson = (id: string) => {
    setPersonId(id);
    setDone(null);
    const current = tools.find((t) => t.status === 'ute' && t.holderId === id && t.projectId);
    if (current?.projectId && lk.project.get(current.projectId)?.active) setProjectId(current.projectId);
  };

  const add = (tool: Tool) => {
    setDone(null);
    setBasket((b) => (b.includes(tool.id) ? b : [...b, tool.id]));
  };

  const submit = async () => {
    setBusy(true);
    setError('');
    const failures: string[] = [];
    const succeeded = new Set<string>();
    let n = 0;
    if (mode === 'ut' && personId && projectId) {
      let consumablesDone = picked.length === 0;
      for (const tool of basketTools) {
        const type = tool.status === 'ute' && tool.holderId && tool.holderId !== personId ? 'overlamning' : 'uttag';
        const res = await register({
          toolId: tool.id, type, personId, projectId, note,
          photos: photos[tool.id] ?? [],
          // Consumables are recorded once, with the first tool that goes through.
          consumables: consumablesDone ? [] : picked,
        });
        if (res.ok) { n++; consumablesDone = true; succeeded.add(tool.id); } else failures.push(`${tool.number}: ${res.error}`);
      }
      // No tools in the basket: consumables only. (If every tool failed they are left for the retry.)
      if (!consumablesDone && basketTools.length === 0) {
        const res = await useVerktyg.getState().takeConsumables(picked, personId, projectId, note);
        if (!res.ok) failures.push(res.error);
      }
      const p = lk.person.get(personId);
      if (n || (!basketTools.length && !failures.length)) {
        setDone(`${n ? `${n} verktyg` : 'Förbrukning'} registrerat på ${p?.name}, projekt ${lk.project.get(projectId)?.code}.`);
      }
      if (!failures.length) {
        setPersonId(null);
        setProjectId(null);
      } else if (consumablesDone) {
        setPicked([]);
      }
    } else if (mode === 'in') {
      for (const tool of basketTools.filter((t) => !(t.status === 'inne' && t.locationId === storeId))) {
        const res = await register({
          toolId: tool.id,
          type: serviceFor.has(tool.id) ? 'service' : 'retur',
          locationId: serviceFor.has(tool.id) ? null : storeId,
          note,
          photos: photos[tool.id] ?? [],
        });
        if (res.ok) { n++; succeeded.add(tool.id); } else failures.push(`${tool.number}: ${res.error}`);
      }
      if (n) setDone(`${n} verktyg mottagna${serviceFor.size ? `, varav ${serviceFor.size} till service` : ''}.`);
    }
    if (failures.length) {
      // Keep only what failed, so a retry doesn't register the rest twice.
      setError(failures.join(' · '));
      setBasket((b) => b.filter((id) => !succeeded.has(id)));
    } else reset();
    setBusy(false);
  };

  const canSubmit = (basket.length > 0 || (mode === 'ut' && picked.length > 0)) && (mode === 'in' || (personId && projectId));
  const person = lk.person.get(personId ?? '');
  const project = lk.project.get(projectId ?? '');

  return (
    <>
      <Header title="Förråd" subtitle="Lämna ut och ta emot vid disken" />
      <main className="flex-1 overflow-y-auto bg-slate-50/60">
        <div className="p-3 sm:p-6 grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
          <div className="space-y-5 min-w-0">
            {!manage && (
              <p className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-[13px] text-amber-800">Du kan registrera här, men bara ledning och förråd kan skicka verktyg på service.</p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-200/60 w-full max-w-md" role="tablist">
                {([['ut', 'Lämna ut', PackageOpen], ['in', 'Ta emot', PackageCheck]] as const).map(([m, label, Icon]) => (
                  <button
                    key={m}
                    role="tab"
                    aria-selected={mode === m}
                    onClick={() => switchMode(m)}
                    className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-[14px] font-semibold transition-colors cursor-pointer ${mode === m ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    <Icon className="w-4 h-4" /> {label}
                  </button>
                ))}
              </div>
              {stores.length > 1 && (
                <select value={storeId} onChange={(e) => setStoreId(e.target.value)} aria-label="Förråd" className="px-3 py-2 text-[13px] bg-white border border-slate-200 rounded-lg">
                  {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              )}
            </div>

            {done && <Flash><b>Klart!</b> {done}</Flash>}

            {mode === 'ut' && (
              <>
                <Step n={1} title="Vem hämtar?">
                  {workers.length > 12 && (
                    <div className="relative mb-2 max-w-xs">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" aria-hidden />
                      <input value={personQ} onChange={(e) => setPersonQ(e.target.value)} placeholder="Sök person" className={`${inputCls} pl-8`} />
                    </div>
                  )}
                  {workers.length === 0 ? <p className="text-[13px] text-slate-500">Lägg upp personal under Personal först.</p> : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2">
                      {shownWorkers.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => choosePerson(p.id)}
                          className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${personId === p.id ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500' : 'border-slate-200 bg-white hover:border-slate-300'}`}
                        >
                          <Avatar person={p} size="w-8 h-8 text-[11px]" />
                          <span className="min-w-0">
                            <span className="block text-[13px] font-semibold text-slate-900 truncate">{p.name}</span>
                            <span className="block text-[11px] text-slate-400 truncate">{p.title}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </Step>

                <Step n={2} title="Till vilket projekt?">
                  {activeProjects.length === 0 ? <p className="text-[13px] text-slate-500">Lägg upp projekt under Projekt först.</p> : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                      {activeProjects.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => setProjectId(p.id)}
                          className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${projectId === p.id ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500' : 'border-slate-200 bg-white hover:border-slate-300'}`}
                        >
                          <ProjectTag project={p} className="px-2 py-1 text-[12px]" />
                          <span className="min-w-0">
                            <span className="block text-[13px] font-semibold text-slate-900 truncate">{p.name || p.code}</span>
                            <span className="block text-[11px] text-slate-400 truncate">{p.place}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </Step>
              </>
            )}

            <Step n={mode === 'ut' ? 3 : 1} title={mode === 'ut' ? 'Skanna verktygen' : 'Skanna det som lämnas tillbaka'}>
              <ScanBox
                onAdd={add}
                prefer={(t) => (mode === 'ut' ? t.status === 'inne' : t.status !== 'inne')}
                marked={(t) => basket.includes(t.id) && 'Tillagd'}
              />
              {basketTools.length > 0 && (
                <ul className="mt-3 rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
                  {basketTools.map((tool) => {
                    const holder = lk.person.get(tool.holderId ?? '');
                    const home = lk.location.get(tool.homeLocationId ?? '');
                    const files = photos[tool.id] ?? [];
                    return (
                      <li key={tool.id} className="flex items-start gap-3 px-3.5 py-3">
                        <ToolIcon category={tool.category} />
                        <div className="flex-1 min-w-0">
                          <p className="text-[14px] font-semibold text-slate-900">{tool.name} <span className="text-slate-400 font-medium text-[12px]">{tool.number}</span></p>
                          {mode === 'ut' && tool.status === 'ute' && holder && holder.id !== personId && (
                            <p className="text-[12px] text-amber-700 mt-0.5 flex items-center gap-1"><TriangleAlert className="w-3.5 h-3.5" /> Står på {holder.name}. Registreras som överlämning.</p>
                          )}
                          {mode === 'ut' && tool.status === 'service' && (
                            <p className="text-[12px] text-red-700 mt-0.5 flex items-center gap-1"><TriangleAlert className="w-3.5 h-3.5" /> Är på service och kan inte lämnas ut.</p>
                          )}
                          {mode === 'ut' && tool.status === 'saknas' && <p className="text-[12px] text-emerald-700 mt-0.5">Var markerad som saknad, nu hittad.</p>}
                          {tool.damageNote && <p className="text-[12px] text-orange-700 mt-0.5">Skada anmäld: {tool.damageNote}</p>}
                          {mode === 'in' && (
                            <>
                              <p className="text-[12px] text-slate-500 mt-0.5">
                                {tool.status === 'ute' && holder ? <>Från {holder.name} · {lk.project.get(tool.projectId ?? '')?.code} · ute i {daysSince(tool.outSince ?? tool.since ?? now, now)} dagar</>
                                  : tool.status === 'inne' && tool.locationId === storeId ? 'Står redan här.'
                                  : tool.status === 'saknas' ? 'Var markerad som saknad, nu hittad.'
                                  : tool.status === 'service' ? 'Tillbaka från service.'
                                  : `Låg i ${lk.location.get(tool.locationId ?? '')?.name ?? 'okänd plats'}.`}
                                {home?.kind === 'bil' && <> Hör hemma i {home.name}.</>}
                              </p>
                              {manage && tool.status !== 'service' && !(tool.status === 'inne' && tool.locationId === storeId) && (
                                <label className="mt-1.5 inline-flex items-center gap-2 text-[12.5px] text-slate-700 cursor-pointer select-none">
                                  <input
                                    type="checkbox"
                                    checked={serviceFor.has(tool.id)}
                                    onChange={(e) => {
                                      const next = new Set(serviceFor);
                                      if (e.target.checked) next.add(tool.id); else next.delete(tool.id);
                                      setServiceFor(next);
                                    }}
                                    className="w-4 h-4 accent-amber-500"
                                  />
                                  Trasig, skicka på service
                                </label>
                              )}
                            </>
                          )}
                          <label className="mt-1.5 ml-0 inline-flex items-center gap-1.5 text-[12px] font-medium text-blue-600 cursor-pointer mr-3">
                            <Camera className="w-3.5 h-3.5" /> {files.length ? `${files.length} bild${files.length > 1 ? 'er' : ''}` : 'Ta bild på skicket'}
                            <input
                              type="file" accept="image/*" capture="environment" multiple className="hidden"
                              onChange={(e) => {
                                const list = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith('image/'));
                                if (list.length) setPhotos((ph) => ({ ...ph, [tool.id]: [...(ph[tool.id] ?? []), ...list].slice(0, 6) }));
                                e.target.value = '';
                              }}
                            />
                          </label>
                          {files.length > 0 && (
                            <button onClick={() => setPhotos((ph) => ({ ...ph, [tool.id]: [] }))} className="text-[12px] text-slate-400 hover:text-slate-600 cursor-pointer">Ta bort bilder</button>
                          )}
                        </div>
                        <StatusBadge tool={tool} />
                        <button onClick={() => setBasket(basket.filter((b) => b !== tool.id))} className="p-1 rounded text-slate-300 hover:text-slate-600 cursor-pointer" aria-label={`Ta bort ${tool.name}`}>
                          <X className="w-4 h-4" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Step>

            {mode === 'ut' && consumables.length > 0 && (
              <Step n={4} title="Förbrukning som följer med (valfritt)">
                <div className="max-w-xl">
                  <ConsumablePicker value={picked} onChange={setPicked} category={basketCategories} />
                </div>
              </Step>
            )}

            <div className="max-w-xl">
              <label className="block text-[12.5px] font-semibold text-slate-500 mb-1">Intern anteckning (valfritt)</label>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={2000} className={inputCls} placeholder="Syns för alla i systemet, i verktygens historik" />
            </div>

            <ErrorText>{error}</ErrorText>
            <button
              onClick={submit}
              disabled={!canSubmit || busy || (mode === 'ut' && basketTools.some((t) => t.status === 'service'))}
              className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-blue-600 text-white text-[15px] font-semibold shadow-sm hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {busy ? 'Registrerar…' : mode === 'ut'
                ? person && project
                  ? basket.length ? `Lämna ut ${basket.length} verktyg till ${firstName(person.name)} · ${project.code}` : `Registrera förbrukning på ${firstName(person.name)} · ${project.code}`
                  : 'Välj person och projekt'
                : basket.length ? `Ta emot ${basket.length} verktyg` : 'Ta emot'}
            </button>
          </div>

          <aside className="space-y-4">
            <Card className="p-4">
              <p className="text-[12px] font-semibold text-slate-400 uppercase tracking-wider mb-3">Just nu</p>
              <div className="grid grid-cols-2 gap-3">
                <Count label={stores.length > 1 ? 'Här' : 'I förrådet'} value={counts.inne} tone="text-emerald-600" />
                <Count label="Ute" value={counts.ute} tone="text-blue-600" />
                <Count label="Service" value={counts.service} tone="text-amber-600" />
                <Count label="Saknas" value={counts.saknas} tone="text-red-600" />
              </div>
            </Card>
            <Card>
              <p className="px-4 pt-4 pb-2 text-[12px] font-semibold text-slate-400 uppercase tracking-wider">Du har registrerat idag</p>
              {today.length === 0 ? <p className="px-4 pb-4 text-[13px] text-slate-400">Inget ännu idag.</p> : (
                <ul className="divide-y divide-slate-50 pb-1">
                  {today.map((e) => {
                    const d = describeEvent(e, lk);
                    return (
                      <li key={e.id} className="flex items-start gap-2.5 px-4 py-2.5">
                        <EventIcon type={e.type} className="w-7 h-7" />
                        <div className="min-w-0">
                          <p className="text-[12.5px] text-slate-600 leading-snug">{d.title}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">{timeAgo(e.ts, Math.max(now, e.ts))}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
            <div className="rounded-2xl border border-dashed border-slate-300 p-4 text-[12.5px] text-slate-500 leading-relaxed flex gap-2.5">
              <Keyboard className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" />
              <span>Tips: en vanlig handskanner (USB eller Bluetooth) fungerar direkt. Den läser QR-koden och skriver in den i fältet, precis som ett tangentbord.</span>
            </div>
          </aside>
        </div>
      </main>
    </>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="flex items-center gap-2 text-[14px] font-semibold text-slate-900 mb-2.5">
        <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-[12px] font-bold flex items-center justify-center">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Count({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2.5">
      <p className={`text-[22px] font-bold tabular-nums leading-none ${tone}`}>{value}</p>
      <p className="text-[11.5px] text-slate-500 mt-1">{label}</p>
    </div>
  );
}
