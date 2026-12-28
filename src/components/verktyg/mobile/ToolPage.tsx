'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight, Car, CircleCheck, FolderKanban, MessageSquareText, PackageCheck, PackageOpen, Phone,
  Search, TriangleAlert, Wrench,
} from 'lucide-react';
import { useCan, useCanManage, useMe, useVerktyg, defaultStore } from '@/lib/verktyg/store';
import { daysSince, findTool, firstName, formatQty, telHref, timeAgo } from '@/lib/verktyg/format';
import type { Tool, ToolEvent } from '@/lib/verktyg/types';
import { Avatar, ProjectTag, StatusBadge, ToolIcon, useLookups } from '../ui';
import { ToolHistory, latestNote } from '../events';
import { ConsumablePicker, suggestedFor, type Picked } from '../consumables';
import {
  BigButton, CancelButton, Done, Extras, HOME, MobileError, NO_EXTRAS, NotLinked, SecondaryButton, Shell, StickyActions,
  type ExtrasValue,
} from './shell';

type ProjectAction = 'uttag' | 'overta' | 'byt' | 'hittad';
type Flow =
  | { step: 'idle' }
  | { step: 'project'; action: ProjectAction }
  | { step: 'handover' }
  | { step: 'retur' }
  | { step: 'move'; toId: string }
  | { step: 'damage' }
  | { step: 'found' }
  | { step: 'done'; title: string; detail: string; extra?: string };

const DAMAGE_REASONS = ['Trasig, fungerar inte', 'Behöver service', 'Saknar tillbehör', 'Skadad sladd eller slang'];

export function MobileTool({ idOrNumber }: { idOrNumber: string }) {
  const tools = useVerktyg((s) => s.tools);
  const tool = findTool(tools, decodeURIComponent(idOrNumber));
  const me = useMe();
  const manage = useCanManage();
  const back = { href: HOME, label: 'Mina verktyg' };

  if (!me && !manage) return <Shell back={back}><NotLinked /></Shell>;
  if (!tool) {
    return (
      <Shell back={back}>
        <div className="text-center py-16">
          <TriangleAlert className="w-10 h-10 text-amber-500 mx-auto" />
          <p className="text-[16px] font-semibold text-slate-900 mt-3">Hittar inget verktyg</p>
          <p className="text-[13.5px] text-slate-500 mt-1">Verktyget finns inte i registret, eller så har det tagits bort.</p>
        </div>
      </Shell>
    );
  }
  return <ToolScreen key={tool.id} tool={tool} />;
}

function ToolScreen({ tool }: { tool: Tool }) {
  const me = useMe();
  const forOthers = useCan('disk');
  const canReport = useCan('avvikelser');
  const lk = useLookups();
  const { register, loadToolHistory, events, tools, projects, people, locations, consumables, now } = useVerktyg();
  const [flow, setFlow] = useState<Flow>({ step: 'idle' });
  const [picked, setPicked] = useState<string | null>(null);
  const [personId, setPersonId] = useState<string | null>(null);
  const [extras, setExtras] = useState<ExtrasValue>(NO_EXTRAS);
  const [take, setTake] = useState<Picked>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [older, setOlder] = useState<ToolEvent[]>([]);

  useEffect(() => {
    let alive = true;
    void loadToolHistory(tool.id).then((list) => { if (alive) setOlder(list); });
    return () => { alive = false; };
  }, [loadToolHistory, tool.id]);

  const history = useMemo(() => {
    const map = new Map<string, ToolEvent>();
    for (const e of older) map.set(e.id, e);
    for (const e of events) if (e.toolId === tool.id) map.set(e.id, e);
    return Array.from(map.values()).sort((a, b) => b.ts - a.ts);
  }, [older, events, tool.id]);

  const holder = lk.person.get(tool.holderId ?? '');
  const project = lk.project.get(tool.projectId ?? '');
  const location = lk.location.get(tool.locationId ?? '');
  const home = lk.location.get(tool.homeLocationId ?? '');
  const returnTo = home?.active ? home : defaultStore(locations);
  const mineNow = !!me && tool.status === 'ute' && tool.holderId === me.id;
  const myCars = me ? locations.filter((l) => l.kind === 'bil' && l.active && l.driverId === me.id) : [];
  const carTarget = myCars.find((c) => !(tool.status === 'inne' && tool.locationId === c.id)) ?? null;
  const store = defaultStore(locations);
  const note = latestNote(history, tool.id);
  const suggestions = suggestedFor(consumables, tool.category);

  // Projects ranked for this person: where their tools are now (latest first), then recent registrations.
  const myProjects = useMemo(() => {
    if (!me) return [] as string[];
    const out = tools.filter((t) => t.status === 'ute' && t.holderId === me.id && t.projectId)
      .sort((a, b) => (b.since ?? 0) - (a.since ?? 0)).map((t) => t.projectId as string);
    const recent = events.filter((e) => e.personId === me.id && e.projectId).slice(0, 40).map((e) => e.projectId as string);
    return Array.from(new Set([...out, ...recent])).filter((id) => lk.project.get(id)?.active);
  }, [me, tools, events, lk]);
  const rank = (id: string) => (myProjects.includes(id) ? myProjects.indexOf(id) : myProjects.length);

  const direct = flow.step === 'idle' && tool.status === 'inne';
  const action: ProjectAction | null = flow.step === 'project' ? flow.action : direct ? 'uttag' : null;
  const currentProject = project?.active ? project.id : null;
  const suggestedProject = action === 'byt' ? null : (action === 'overta' && currentProject) || myProjects[0] || null;
  const projectId = picked ?? suggestedProject;
  const actor = me?.id ?? personId;

  const go = (next: Flow) => {
    setError('');
    setPicked(null);
    setExtras(NO_EXTRAS);
    setTake([]);
    setFlow(next);
  };

  const run = async (input: Parameters<typeof register>[0], done: { title: string; detail: string; extra?: string }) => {
    setBusy(true);
    setError('');
    const res = await register({ ...input, note: extras.note, photos: extras.photos });
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    window.scrollTo({ top: 0 });
    setFlow({ step: 'done', ...done });
  };

  if (flow.step === 'done') {
    return <Shell back={{ href: HOME, label: 'Mina verktyg' }}><Done title={flow.title} detail={flow.detail} extra={flow.extra} /></Shell>;
  }

  const takenText = () => {
    const parts = take.filter((t) => t.quantity > 0).map((t) => {
      const c = consumables.find((x) => x.id === t.id);
      return c ? `${formatQty(t.quantity)} ${c.unit} ${c.name}` : '';
    }).filter(Boolean);
    return parts.length ? `Förbrukning: ${parts.join(', ')}` : undefined;
  };

  const confirmProject = () => {
    if (!action || !projectId) return;
    const code = lk.project.get(projectId)?.code ?? '';
    // Pin the step: the tool's new status shows up in the store before the confirmation
    // replaces this screen, and the direct path would otherwise flash the "out" view.
    setFlow({ step: 'project', action });
    if (action === 'uttag' || action === 'hittad') {
      if (!actor) { setError('Välj vem som tar ut verktyget.'); return; }
      const who = actor === me?.id ? null : lk.person.get(actor)?.name;
      void run(
        { toolId: tool.id, type: 'uttag', personId: actor, projectId, consumables: take },
        {
          title: who ? `Registrerat på ${firstName(who)}` : action === 'hittad' ? 'Tack! Nu står den på dig' : 'Registrerat på dig',
          detail: `${tool.name} · Projekt ${code}`,
          extra: takenText(),
        },
      );
    } else if (action === 'overta') {
      if (!me) return;
      void run(
        { toolId: tool.id, type: 'overlamning', personId: me.id, projectId },
        { title: 'Nu står den på dig', detail: `Övertagen från ${firstName(holder?.name) || 'kollega'} · Projekt ${code}` },
      );
    } else {
      void run({ toolId: tool.id, type: 'byt_projekt', projectId }, { title: 'Projekt bytt', detail: `${tool.name} · nu på ${code}` });
    }
  };

  const back = { href: HOME, label: 'Mina verktyg' };

  return (
    <Shell back={back}>
      {/* Tool card */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4">
        <div className="flex items-start gap-3.5">
          <ToolIcon category={tool.category} className="w-14 h-14 rounded-2xl" iconClass="w-7 h-7" />
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold text-slate-400 tracking-wider">{tool.number}{tool.category ? ` · ${tool.category.toUpperCase()}` : ''}</p>
            <h1 className="text-[19px] font-bold text-slate-900 leading-snug">{tool.name}</h1>
            <div className="mt-1.5"><StatusBadge tool={tool} size="md" /></div>
          </div>
        </div>
        <div className="mt-4 pt-3.5 border-t border-slate-100 text-[14px] text-slate-600">
          {tool.status === 'inne' && (
            <p>
              Står i {location?.name ?? 'förrådet'}
              {location?.kind === 'bil' && lk.person.get(location.driverId ?? '') ? ` · ${lk.person.get(location.driverId ?? '')?.name}` : ''}.
            </p>
          )}
          {tool.status === 'ute' && (
            mineNow ? (
              <p>Står på <b className="text-slate-900">dig</b> · <ProjectTag project={project} /> {project?.name} · sedan {tool.since ? timeAgo(tool.since, now) : ''}</p>
            ) : (
              <div className="flex items-center gap-3">
                <Avatar person={holder} size="w-10 h-10 text-[13px]" />
                <p className="flex-1 min-w-0">
                  Hos <b className="text-slate-900">{holder?.name ?? 'okänd'}</b><br />
                  <span className="text-[13px] text-slate-500"><ProjectTag project={project} /> {project?.name} · {tool.since ? timeAgo(tool.since, now) : ''}</span>
                </p>
                {holder?.phone && (
                  <a href={telHref(holder.phone)} className="w-11 h-11 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center" aria-label={`Ring ${holder.name}`}>
                    <Phone className="w-5 h-5" />
                  </a>
                )}
              </div>
            )
          )}
          {tool.status === 'service' && <p>På service sedan {tool.since ? timeAgo(tool.since, now) : ''}. Kan inte tas ut förrän den är tillbaka.</p>}
          {tool.status === 'saknas' && (
            <p className="text-red-700">Markerad som saknad{holder ? `. Senast hos ${holder.name}${project ? ` på ${project.code}` : ''}` : ''}.</p>
          )}
        </div>
        {tool.damageNote && (
          <div className="mt-3 flex gap-2 rounded-xl bg-orange-50 border border-orange-200 px-3 py-2.5 text-[13.5px] text-orange-900">
            <TriangleAlert className="w-4 h-4 mt-0.5 shrink-0 text-orange-600" aria-hidden />
            <span>Skadeanmäld{tool.damageAt ? ` ${timeAgo(tool.damageAt, now)}` : ''}: {tool.damageNote}</span>
          </div>
        )}
        {note && (
          <div className="mt-3 flex gap-2 rounded-xl bg-amber-50/70 border border-amber-100 px-3 py-2.5 text-[13.5px] text-slate-700">
            <MessageSquareText className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" aria-hidden />
            <span className="min-w-0 break-words">
              ”{note.note}”
              <span className="block text-[12px] text-slate-400 mt-0.5">{lk.person.get(note.byPersonId ?? '')?.name ?? lk.accounts[note.byUserId ?? ''] ?? ''} · {timeAgo(note.ts, now)}</span>
            </span>
          </div>
        )}
      </div>

      {/* Pick a project: take out, take over, change project, found */}
      {action && (
        <div className="mt-5">
          {!me && (action === 'uttag' || action === 'hittad') && (
            <div className="mb-4">
              <label htmlFor="who" className="block text-[16px] font-semibold text-slate-900 mb-2">Vem tar ut den?</label>
              <select
                id="who"
                value={personId ?? ''}
                onChange={(e) => setPersonId(e.target.value || null)}
                className="w-full h-12 px-3 rounded-xl border border-slate-200 bg-white text-[15px]"
              >
                <option value="">Välj person…</option>
                {people.filter((p) => p.active).sort((a, b) => a.name.localeCompare(b.name, 'sv')).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          )}
          <h2 className="text-[16px] font-semibold text-slate-900 mb-2.5">
            {action === 'byt' ? 'Vilket projekt flyttar den till?' : action === 'overta' ? 'Till vilket projekt?' : 'Vilket projekt ska den till?'}
          </h2>
          {projects.filter((p) => p.active).length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-300 p-5 text-center text-[13.5px] text-slate-500">Inga projekt finns upplagda. Be förrådet lägga upp projektet.</p>
          ) : (
            <ul className="space-y-2">
              {projects.filter((p) => p.active && !(action === 'byt' && p.id === tool.projectId))
                .sort((a, b) => rank(a.id) - rank(b.id) || a.code.localeCompare(b.code, 'sv', { numeric: true }))
                .map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => setPicked(p.id)}
                      aria-pressed={projectId === p.id}
                      className={`w-full flex items-center gap-3 p-3.5 rounded-2xl border text-left cursor-pointer ${projectId === p.id ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500' : 'border-slate-200 bg-white'}`}
                    >
                      <ProjectTag project={p} className="text-[13px] px-2 py-1.5" />
                      <span className="flex-1 min-w-0">
                        <span className="block text-[15px] font-semibold text-slate-900 truncate">{p.name || p.code}</span>
                        <span className="block text-[12.5px] text-slate-500">{p.place}{myProjects.includes(p.id) ? `${p.place ? ' · ' : ''}ditt projekt` : ''}</span>
                      </span>
                      <span className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${projectId === p.id ? 'border-blue-600 bg-blue-600' : 'border-slate-300'}`}>
                        {projectId === p.id && <span className="w-2 h-2 rounded-full bg-white" />}
                      </span>
                    </button>
                  </li>
                ))}
            </ul>
          )}

          {(action === 'uttag' || action === 'hittad') && suggestions.length > 0 && (
            <div className="mt-5">
              <h3 className="text-[15px] font-semibold text-slate-900 mb-1">Behöver du något mer?</h3>
              <p className="text-[12.5px] text-slate-500 mb-2.5">Förbrukning som brukar gå åt till {tool.category.toLowerCase()}. Den dras från lagret.</p>
              <ConsumablePicker value={take} onChange={setTake} category={tool.category} big />
            </div>
          )}

          <div className="mt-4"><Extras value={extras} onChange={setExtras} /></div>

          <StickyActions>
            <MobileError>{error}</MobileError>
            <BigButton
              icon={action === 'byt' ? FolderKanban : action === 'overta' ? ArrowLeftRight : PackageOpen}
              disabled={!projectId || busy || ((action === 'uttag' || action === 'hittad') && !actor)}
              onClick={confirmProject}
            >
              {busy ? 'Sparar…' : <>{action === 'byt' ? 'Flytta' : action === 'overta' ? 'Ta över' : 'Ta ut'}{projectId ? ` till ${lk.project.get(projectId)?.code}` : ''}</>}
            </BigButton>
            {direct ? <CancelButton href={HOME} /> : <CancelButton onClick={() => go({ step: 'idle' })} />}
          </StickyActions>

          {direct && (
            <div className="mt-4 space-y-2.5">
              <p className="text-[12px] font-semibold text-slate-400 uppercase tracking-wider">Annat</p>
              {carTarget && (
                <SecondaryButton icon={Car} onClick={() => go({ step: 'move', toId: carTarget.id })} sub="Verktyget hör hemma i bilen från och med nu">Lägg i min bil</SecondaryButton>
              )}
              {location?.kind === 'bil' && store && (forOthers || (!!me && location.driverId === me.id)) && (
                <SecondaryButton icon={PackageCheck} onClick={() => go({ step: 'move', toId: store.id })} sub="Plockas ur bilen och hör hemma i förrådet">Till {store.name}</SecondaryButton>
              )}
              <SecondaryButton icon={TriangleAlert} onClick={() => go({ step: 'damage' })}>Rapportera skada</SecondaryButton>
            </div>
          )}
        </div>
      )}

      {flow.step === 'handover' && (
        <Handover
          tool={tool}
          meId={me?.id ?? null}
          extras={extras}
          setExtras={setExtras}
          busy={busy}
          error={error}
          onCancel={() => go({ step: 'idle' })}
          onConfirm={(target) => {
            const p = lk.person.get(target);
            void run(
              { toolId: tool.id, type: 'overlamning', personId: target, projectId: tool.projectId },
              { title: `Överlämnad till ${firstName(p?.name)}`, detail: `${tool.name}${project ? ` · Projekt ${project.code}` : ''}`, extra: `Nu står den på ${firstName(p?.name)}.` },
            );
          }}
        />
      )}

      {flow.step === 'retur' && (
        <div className="mt-5">
          <h2 className="text-[16px] font-semibold text-slate-900">Lämna tillbaka</h2>
          <p className="text-[14px] text-slate-600 mt-1 mb-3">
            {tool.name} lämnas tillbaka till <b className="text-slate-900">{returnTo?.name ?? 'förrådet'}</b>{returnTo?.kind === 'bil' ? ', bilen den hör hemma i' : ''}.
          </p>
          <Extras value={extras} onChange={setExtras} open photoLabel="Ta bild på skicket (frivilligt)" />
          <StickyActions>
            <MobileError>{error}</MobileError>
            <BigButton icon={PackageCheck} disabled={busy} onClick={() => run(
              { toolId: tool.id, type: 'retur' },
              { title: `Tillbaka i ${returnTo?.name ?? 'förrådet'}`, detail: `${tool.name} · ${tool.number}` },
            )}>
              {busy ? 'Sparar…' : 'Lämna tillbaka'}
            </BigButton>
            <CancelButton onClick={() => go({ step: 'idle' })} />
          </StickyActions>
        </div>
      )}

      {flow.step === 'move' && (() => {
        const to = lk.location.get(flow.toId);
        if (!to) return null;
        const isCar = to.kind === 'bil';
        return (
          <div className="mt-5">
            <h2 className="text-[16px] font-semibold text-slate-900">{isCar ? `Lägg i ${to.name}` : `Till ${to.name}`}</h2>
            <p className="text-[14px] text-slate-600 mt-1 mb-3">
              {tool.name} hör hemma i {to.name} från och med nu.{isCar ? ' När den lämnas tillbaka hamnar den i bilen.' : ''}
            </p>
            <Extras value={extras} onChange={setExtras} />
            <StickyActions>
              <MobileError>{error}</MobileError>
              <BigButton icon={isCar ? Car : PackageCheck} disabled={busy} onClick={() => run(
                { toolId: tool.id, type: 'flytt', locationId: to.id },
                { title: `Ligger i ${to.name}`, detail: `${tool.name} · ${tool.number}`, extra: isCar ? 'Den hör hemma i bilen från och med nu.' : undefined },
              )}>
                {busy ? 'Sparar…' : isCar ? `Lägg i ${to.name}` : `Flytta till ${to.name}`}
              </BigButton>
              <CancelButton onClick={() => go({ step: 'idle' })} />
            </StickyActions>
          </div>
        );
      })()}

      {flow.step === 'damage' && (
        <div className="mt-5">
          <h2 className="text-[16px] font-semibold text-slate-900 mb-2.5">Vad är fel?</h2>
          <div className="flex flex-wrap gap-2 mb-3">
            {DAMAGE_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setExtras({ ...extras, note: extras.note.includes(r) ? extras.note : (extras.note ? `${extras.note.trim()}. ${r}` : r) })}
                className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-[13.5px] font-medium text-slate-700 active:bg-slate-50 cursor-pointer"
              >
                {r}
              </button>
            ))}
          </div>
          <Extras value={extras} onChange={setExtras} open photoLabel="Ta bild på skadan" notePlaceholder="Beskriv skadan" />
          <StickyActions>
            <MobileError>{error}</MobileError>
            <BigButton tone="orange" icon={TriangleAlert} disabled={busy || !extras.note.trim()} onClick={() => run(
              { toolId: tool.id, type: 'skada' },
              { title: 'Skadan är rapporterad', detail: `${tool.name} · ${tool.number}`, extra: 'Förrådet ser anmälan direkt.' },
            )}>
              {busy ? 'Skickar…' : 'Skicka skadeanmälan'}
            </BigButton>
            <CancelButton onClick={() => go({ step: 'idle' })} />
          </StickyActions>
        </div>
      )}

      {flow.step === 'found' && (
        <div className="mt-5 space-y-2.5">
          <h2 className="text-[16px] font-semibold text-slate-900">Var bra att du hittade den!</h2>
          <BigButton icon={PackageOpen} onClick={() => go({ step: 'project', action: 'hittad' })}>Jag tar den</BigButton>
          <SecondaryButton icon={PackageCheck} onClick={() => go({ step: 'retur' })}>Lämna den i {returnTo?.name ?? 'förrådet'}</SecondaryButton>
          <CancelButton onClick={() => go({ step: 'idle' })} />
        </div>
      )}

      {/* What can be done right now */}
      {flow.step === 'idle' && !direct && (
        <div className="mt-5 space-y-2.5">
          {mineNow && (
            <>
              <BigButton icon={PackageCheck} onClick={() => go({ step: 'retur' })}>Lämna tillbaka</BigButton>
              <SecondaryButton icon={ArrowLeftRight} onClick={() => go({ step: 'handover' })}>Lämna över till kollega</SecondaryButton>
              <SecondaryButton icon={FolderKanban} onClick={() => go({ step: 'project', action: 'byt' })}>Byt projekt</SecondaryButton>
              {carTarget && <SecondaryButton icon={Car} onClick={() => go({ step: 'move', toId: carTarget.id })}>Lägg i {carTarget.name}</SecondaryButton>}
              <SecondaryButton icon={TriangleAlert} onClick={() => go({ step: 'damage' })}>Rapportera skada</SecondaryButton>
            </>
          )}
          {tool.status === 'ute' && !mineNow && (
            <>
              {me && <BigButton icon={ArrowLeftRight} onClick={() => go({ step: 'project', action: 'overta' })}>Jag har tagit över den</BigButton>}
              {forOthers && <SecondaryButton icon={PackageCheck} onClick={() => go({ step: 'retur' })}>Lämna tillbaka åt {firstName(holder?.name) || 'personen'}</SecondaryButton>}
              <SecondaryButton icon={TriangleAlert} onClick={() => go({ step: 'damage' })}>Rapportera skada</SecondaryButton>
            </>
          )}
          {tool.status === 'saknas' && (
            <BigButton icon={CircleCheck} onClick={() => go({ step: 'found' })}>Jag har hittat den</BigButton>
          )}
          {tool.status === 'service' && (
            <>
              {(forOthers || canReport) && <BigButton icon={Wrench} onClick={() => go({ step: 'retur' })}>Tillbaka från service</BigButton>}
              <SecondaryButton icon={TriangleAlert} onClick={() => go({ step: 'damage' })}>Rapportera skada</SecondaryButton>
            </>
          )}
        </div>
      )}

      {flow.step === 'idle' && !direct && history.length > 0 && (
        <section className="mt-7">
          <h2 className="text-[13px] font-semibold text-slate-500 uppercase tracking-wider mb-3">Senaste händelser</h2>
          <div className="rounded-2xl bg-white border border-slate-200 p-4">
            <ToolHistory events={history.slice(0, 6)} />
          </div>
          {tool.status === 'ute' && tool.outSince && (
            <p className="text-[12px] text-slate-400 mt-2">Har varit ute i {daysSince(tool.outSince, now)} dagar.</p>
          )}
        </section>
      )}
    </Shell>
  );
}

function Handover({ tool, meId, extras, setExtras, busy, error, onCancel, onConfirm }: {
  tool: Tool;
  meId: string | null;
  extras: ExtrasValue;
  setExtras: (v: ExtrasValue) => void;
  busy: boolean;
  error: string;
  onCancel: () => void;
  onConfirm: (personId: string) => void;
}) {
  const { people, tools } = useVerktyg();
  const [target, setTarget] = useState<string | null>(null);
  const [q, setQ] = useState('');
  // Colleagues with tools on the same project first: they are most likely the ones taking over.
  const sameProject = new Set(tools.filter((t) => t.status === 'ute' && t.projectId && t.projectId === tool.projectId).map((t) => t.holderId));
  const term = q.trim().toLowerCase();
  const list = people
    .filter((p) => p.active && p.id !== meId && p.id !== tool.holderId)
    .filter((p) => !term || p.name.toLowerCase().includes(term))
    .sort((a, b) => Number(sameProject.has(b.id)) - Number(sameProject.has(a.id)) || a.name.localeCompare(b.name, 'sv'));
  const chosen = people.find((p) => p.id === target);

  return (
    <div className="mt-5">
      <h2 className="text-[16px] font-semibold text-slate-900 mb-2.5">Vem tar över den?</h2>
      {people.length > 10 && (
        <div className="relative mb-2.5">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Sök kollega" aria-label="Sök kollega" className="w-full h-12 pl-10 pr-3 rounded-xl bg-white border border-slate-200 text-[15px] focus:outline-none focus:ring-2 focus:ring-blue-500/30" />
        </div>
      )}
      <ul className="space-y-2">
        {list.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => setTarget(p.id)}
              aria-pressed={target === p.id}
              className={`w-full flex items-center gap-3 p-3 rounded-2xl border text-left cursor-pointer ${target === p.id ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500' : 'border-slate-200 bg-white'}`}
            >
              <Avatar person={p} size="w-10 h-10 text-[13px]" />
              <span className="flex-1 min-w-0">
                <span className="block text-[15px] font-semibold text-slate-900">{p.name}</span>
                <span className="block text-[12.5px] text-slate-500">{p.title}{sameProject.has(p.id) ? `${p.title ? ' · ' : ''}på samma projekt` : ''}</span>
              </span>
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="text-[13.5px] text-slate-500 p-3">Ingen kollega matchar.</li>}
      </ul>
      <div className="mt-4"><Extras value={extras} onChange={setExtras} photoLabel="Ta bild på skicket vid överlämningen" /></div>
      <StickyActions>
        <MobileError>{error}</MobileError>
        <BigButton icon={ArrowLeftRight} disabled={!target || busy} onClick={() => target && onConfirm(target)}>
          {busy ? 'Sparar…' : chosen ? `Lämna över till ${firstName(chosen.name)}` : 'Välj kollega'}
        </BigButton>
        <CancelButton onClick={onCancel} />
      </StickyActions>
    </div>
  );
}
