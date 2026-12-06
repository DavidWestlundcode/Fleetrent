'use client';

import { useMemo, useRef, useState } from 'react';
import { Warehouse, ScanLine, X, PackageOpen, PackageCheck, CircleCheck, TriangleAlert, Keyboard } from 'lucide-react';
import { useDemo } from './store';
import { Avatar, EventIcon, ProjectTag, StatusBadge, SyncDot, ToolIcon, describeEvent } from './ui';
import {
  ORG, PEOPLE, PROJECTS, STORE_PERSON_ID, TOOLS, findToolByCode, personById, projectById, toolById,
  daysSince, timeAgo, type Tool,
} from '@/lib/demo-verktyg/data';

type Mode = 'ut' | 'in';

export function ForradView() {
  const { state, events, now, sync, act } = useDemo();
  const [mode, setMode] = useState<Mode>('ut');
  const [personId, setPersonId] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [basket, setBasket] = useState<string[]>([]);
  const [serviceFor, setServiceFor] = useState<Set<string>>(() => new Set());
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const store = personById.get(STORE_PERSON_ID)!;
  const workers = PEOPLE.filter((p) => p.id !== STORE_PERSON_ID);
  const activeProjects = PROJECTS.filter((p) => p.active);

  const counts = useMemo(() => {
    const c = { forrad: 0, ute: 0, service: 0, saknas: 0 };
    state.forEach((s) => { c[s.status]++; });
    return c;
  }, [state]);

  const startOfDay = new Date(new Date(now).setHours(0, 0, 0, 0)).getTime();
  const today = events.filter((e) => e.ts >= startOfDay && e.byId === STORE_PERSON_ID).slice(-8).reverse();

  const switchMode = (m: Mode) => {
    setMode(m);
    setBasket([]);
    setServiceFor(new Set());
    setDone(null);
  };

  const choosePerson = (id: string) => {
    setPersonId(id);
    setDone(null);
    // Suggest the project the person already has tools on.
    const current = TOOLS.map((t) => state.get(t.id)!).find((s) => s.holderId === id && s.projectId);
    if (current?.projectId) setProjectId(current.projectId);
  };

  const add = (tool: Tool) => {
    setDone(null);
    setBasket((b) => (b.includes(tool.id) ? b : [...b, tool.id]));
  };

  const submit = async () => {
    setBusy(true);
    const n = basket.length;
    if (mode === 'ut' && personId && projectId) {
      for (const id of basket) {
        const s = state.get(id)!;
        if (s.status === 'ute' && s.holderId && s.holderId !== personId) {
          await act({ toolId: id, type: 'overlamning', personId, projectId, fromId: s.holderId, byId: STORE_PERSON_ID, note: null });
        } else {
          await act({ toolId: id, type: 'uttag', personId, projectId, fromId: null, byId: STORE_PERSON_ID, note: null });
        }
      }
      const p = personById.get(personId)!;
      setDone(`${n} verktyg registrerade på ${p.name}, projekt ${projectById.get(projectId)?.code}.`);
      setPersonId(null);
      setProjectId(null);
    } else if (mode === 'in') {
      const back = basket.filter((id) => state.get(id)!.status !== 'forrad');
      for (const id of back) {
        const s = state.get(id)!;
        const from = s.holderId ?? s.lastHolderId;
        if (serviceFor.has(id)) {
          await act({ toolId: id, type: 'service', personId: null, projectId: null, fromId: from, byId: STORE_PERSON_ID, note: 'Lämnad till service vid retur' });
        } else {
          await act({ toolId: id, type: 'retur', personId: null, projectId: null, fromId: from, byId: STORE_PERSON_ID, note: null });
        }
      }
      setDone(`${back.length} verktyg tillbaka i förrådet${serviceFor.size ? `, varav ${serviceFor.size} till service` : ''}.`);
      setServiceFor(new Set());
    }
    setBasket([]);
    setBusy(false);
  };

  const canSubmit = basket.length > 0 && (mode === 'in' || (personId && projectId));
  const person = personId ? personById.get(personId) : null;
  const project = projectId ? projectById.get(projectId) : null;

  return (
    <div>
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center"><Warehouse className="w-5 h-5" /></span>
          <div className="flex-1 min-w-0">
            <h1 className="text-[17px] font-bold text-slate-900">{ORG.store}</h1>
            <p className="text-[12.5px] text-slate-500">Inloggad: {store.name}, {store.role.toLowerCase()}</p>
          </div>
          <span className="text-[12px] text-slate-500"><SyncDot sync={sync} /></span>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-200/60 max-w-md" role="tablist">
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

          {done && (
            <div className="flex items-center gap-3 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-[14px] text-emerald-800">
              <CircleCheck className="w-5 h-5 shrink-0" /> <span><b>Klart!</b> {done} Ledningen ser det direkt.</span>
            </div>
          )}

          {mode === 'ut' && (
            <>
              <Step n={1} title="Vem hämtar?">
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2">
                  {workers.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => choosePerson(p.id)}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${personId === p.id ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500' : 'border-slate-200 bg-white hover:border-slate-300'}`}
                    >
                      <Avatar personId={p.id} size="w-8 h-8 text-[11px]" />
                      <span className="min-w-0">
                        <span className="block text-[13px] font-semibold text-slate-900 truncate">{p.name}</span>
                        <span className="block text-[11px] text-slate-400">{p.role}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </Step>

              <Step n={2} title="Till vilket projekt?">
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                  {activeProjects.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setProjectId(p.id)}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${projectId === p.id ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500' : 'border-slate-200 bg-white hover:border-slate-300'}`}
                    >
                      <ProjectTag projectId={p.id} className="px-2 py-1 text-[12px]" />
                      <span className="min-w-0">
                        <span className="block text-[13px] font-semibold text-slate-900 truncate">{p.name}</span>
                        <span className="block text-[11px] text-slate-400">{p.place}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </Step>
            </>
          )}

          <Step n={mode === 'ut' ? 3 : 1} title={mode === 'ut' ? 'Skanna verktygen' : 'Skanna det som lämnas tillbaka'}>
            <ScanBox onAdd={add} mode={mode} />
            {basket.length > 0 && (
              <ul className="mt-3 rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
                {basket.map((id) => {
                  const tool = toolById.get(id)!;
                  const s = state.get(id)!;
                  const holder = s.holderId ? personById.get(s.holderId) : null;
                  return (
                    <li key={id} className="flex items-start gap-3 px-3.5 py-3">
                      <ToolIcon category={tool.category} />
                      <div className="flex-1 min-w-0">
                        <p className="text-[14px] font-semibold text-slate-900">{tool.name} <span className="text-slate-400 font-medium text-[12px]">{tool.code}</span></p>
                        {mode === 'ut' && s.status === 'ute' && holder && holder.id !== personId && (
                          <p className="text-[12px] text-amber-700 mt-0.5 flex items-center gap-1"><TriangleAlert className="w-3.5 h-3.5" /> Står på {holder.name} ({projectById.get(s.projectId!)?.code}). Registreras som överlämning.</p>
                        )}
                        {mode === 'ut' && s.status === 'service' && (
                          <p className="text-[12px] text-amber-700 mt-0.5 flex items-center gap-1"><TriangleAlert className="w-3.5 h-3.5" /> Står som på service{s.note ? ` (${s.note})` : ''}.</p>
                        )}
                        {mode === 'ut' && s.status === 'saknas' && (
                          <p className="text-[12px] text-emerald-700 mt-0.5">Var markerad som saknad, nu hittad.</p>
                        )}
                        {mode === 'in' && (
                          <>
                            <p className="text-[12px] text-slate-500 mt-0.5">
                              {s.status === 'ute' && holder ? <>Från {holder.name} · {projectById.get(s.projectId!)?.code} · ute i {daysSince(s.outSince ?? s.since ?? now, now)} dagar</>
                                : s.status === 'forrad' ? 'Står redan i förrådet.'
                                : s.status === 'saknas' ? 'Var markerad som saknad, nu hittad.'
                                : 'Tillbaka från service.'}
                            </p>
                            {s.status !== 'forrad' && (
                              <label className="mt-1.5 inline-flex items-center gap-2 text-[12.5px] text-slate-700 cursor-pointer select-none">
                                <input
                                  type="checkbox"
                                  checked={serviceFor.has(id)}
                                  onChange={(e) => {
                                    const next = new Set(serviceFor);
                                    if (e.target.checked) next.add(id); else next.delete(id);
                                    setServiceFor(next);
                                  }}
                                  className="w-4 h-4 accent-amber-500"
                                />
                                Trasig, skicka på service
                              </label>
                            )}
                          </>
                        )}
                      </div>
                      <StatusBadge status={s.status} />
                      <button onClick={() => setBasket(basket.filter((b) => b !== id))} className="p-1 rounded text-slate-300 hover:text-slate-600 cursor-pointer" aria-label={`Ta bort ${tool.name}`}>
                        <X className="w-4 h-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Step>

          <button
            onClick={submit}
            disabled={!canSubmit || busy}
            className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-blue-600 text-white text-[15px] font-semibold shadow-sm hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {mode === 'ut'
              ? basket.length && person && project
                ? `Lämna ut ${basket.length} verktyg till ${person.name.split(' ')[0]} · ${project.code}`
                : 'Lämna ut'
              : basket.length ? `Ta emot ${basket.length} verktyg` : 'Ta emot'}
          </button>
        </div>

        <aside className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4">
            <p className="text-[12px] font-semibold text-slate-400 uppercase tracking-wider mb-3">Just nu</p>
            <div className="grid grid-cols-2 gap-3">
              <Count label="I förrådet" value={counts.forrad} tone="text-emerald-600" />
              <Count label="Ute" value={counts.ute} tone="text-blue-600" />
              <Count label="Service" value={counts.service} tone="text-amber-600" />
              <Count label="Saknas" value={counts.saknas} tone="text-red-600" />
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm">
            <p className="px-4 pt-4 pb-2 text-[12px] font-semibold text-slate-400 uppercase tracking-wider">Registrerat i förrådet idag</p>
            {today.length === 0 ? (
              <p className="px-4 pb-4 text-[13px] text-slate-400">Inget ännu idag.</p>
            ) : (
              <ul className="divide-y divide-slate-50 pb-1">
                {today.map((e) => {
                  const d = describeEvent(e);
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
          </div>
          <div className="rounded-2xl border border-dashed border-slate-300 p-4 text-[12.5px] text-slate-500 leading-relaxed flex gap-2.5">
            <Keyboard className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" />
            <span>Tips: en vanlig handskanner (USB eller Bluetooth) fungerar direkt. Den skriver in numret i fältet, precis som tangentbordet.</span>
          </div>
        </aside>
      </div>
    </div>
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

function ScanBox({ onAdd, mode }: { onAdd: (t: Tool) => void; mode: Mode }) {
  const { state } = useDemo();
  const [q, setQ] = useState('');
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const term = q.trim().toLowerCase();
  const suggestions = term.length >= 2 && !findToolByCode(q)
    ? TOOLS.filter((t) => [t.name, t.category, t.brand].some((v) => v.toLowerCase().includes(term)))
        .sort((a, b) => {
          // When handing out, list what is in the store room first; when taking back, what is out.
          const want = mode === 'ut' ? 'forrad' : 'ute';
          return Number(state.get(b.id)!.status === want) - Number(state.get(a.id)!.status === want);
        })
        .slice(0, 6)
    : [];

  const pick = (t: Tool) => {
    onAdd(t);
    setQ('');
    setError(null);
    input.current?.focus();
  };

  return (
    <div className="relative">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const tool = findToolByCode(q) ?? (suggestions.length === 1 ? suggestions[0] : undefined);
          if (tool) pick(tool);
          else if (q.trim()) setError(`Hittar inget verktyg med nummer "${q.trim()}".`);
        }}
        className="flex items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-white px-3.5 py-3 focus-within:border-blue-500 focus-within:border-solid"
      >
        <ScanLine className="w-5 h-5 text-slate-400 shrink-0" aria-hidden />
        <input
          ref={input}
          value={q}
          onChange={(e) => { setQ(e.target.value); setError(null); }}
          placeholder="Skanna QR-koden eller skriv nummer, t.ex. 12 eller SC-012"
          aria-label="Skanna eller skriv verktygsnummer"
          className="flex-1 min-w-0 text-[15px] bg-transparent placeholder:text-slate-400 focus:outline-none"
          autoComplete="off"
        />
        <button type="submit" className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-[13px] font-semibold cursor-pointer">Lägg till</button>
      </form>
      {error && <p className="mt-1.5 text-[12.5px] text-red-600">{error}</p>}
      {suggestions.length > 0 && (
        <ul className="absolute z-10 left-0 right-0 mt-1 rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden">
          {suggestions.map((t) => {
            const s = state.get(t.id)!;
            return (
              <li key={t.id}>
                <button onClick={() => pick(t)} className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-slate-50 cursor-pointer">
                  <ToolIcon category={t.category} className="w-8 h-8" iconClass="w-4 h-4" />
                  <span className="flex-1 min-w-0">
                    <span className="block text-[13.5px] font-medium text-slate-900">{t.name}</span>
                    <span className="block text-[11.5px] text-slate-400">{t.code}</span>
                  </span>
                  <StatusBadge status={s.status} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
