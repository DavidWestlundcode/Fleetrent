'use client';

import { useMemo, useState } from 'react';
import { Package } from 'lucide-react';
import { useCanManage, useMe, useVerktyg } from '@/lib/verktyg/store';
import { firstName, formatQty } from '@/lib/verktyg/format';
import { ConsumablePicker, type Picked } from '../consumables';
import { BigButton, CancelButton, Done, HOME, MobileError, NotLinked, Shell, StickyActions } from './shell';

/** Take consumables without a tool: saw blades, cutting discs … booked on a project. */
export function MobileConsumption() {
  const me = useMe();
  const manage = useCanManage();
  const { consumables, projects, people, tools, events, takeConsumables } = useVerktyg();
  const [take, setTake] = useState<Picked>([]);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [personId, setPersonId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const back = { href: HOME, label: 'Start' };

  // The person's current projects first, so the usual one is a single tap away.
  const myProjects = useMemo(() => {
    if (!me) return [] as string[];
    const out = tools.filter((t) => t.status === 'ute' && t.holderId === me.id && t.projectId)
      .sort((a, b) => (b.since ?? 0) - (a.since ?? 0)).map((t) => t.projectId as string);
    const recent = events.filter((e) => e.personId === me.id && e.projectId).slice(0, 40).map((e) => e.projectId as string);
    return Array.from(new Set([...out, ...recent]));
  }, [me, tools, events]);
  const active = projects.filter((p) => p.active)
    .sort((a, b) => {
      const ra = myProjects.includes(a.id) ? myProjects.indexOf(a.id) : 999;
      const rb = myProjects.includes(b.id) ? myProjects.indexOf(b.id) : 999;
      return ra - rb || a.code.localeCompare(b.code, 'sv', { numeric: true });
    });
  const project = projectId ?? myProjects.find((id) => active.some((p) => p.id === id)) ?? null;
  const actor = me?.id ?? personId;
  const count = take.filter((t) => t.quantity > 0).length;

  if (!me && !manage) return <Shell back={back}><NotLinked /></Shell>;
  if (done) {
    return <Shell back={back}><Done title="Registrerat" detail={done} extra="Det är draget från lagret." /></Shell>;
  }

  const submit = async () => {
    if (!actor) { setError('Välj vem som hämtar.'); return; }
    if (!project) { setError('Välj projekt.'); return; }
    if (!count) { setError('Välj minst en artikel.'); return; }
    setBusy(true); setError('');
    const res = await takeConsumables(take, actor, project, note);
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    const code = projects.find((p) => p.id === project)?.code ?? '';
    const text = take.filter((t) => t.quantity > 0).map((t) => {
      const c = consumables.find((x) => x.id === t.id);
      return c ? `${formatQty(t.quantity)} ${c.unit} ${c.name}` : '';
    }).filter(Boolean).join(', ');
    const who = actor !== me?.id ? `${firstName(people.find((p) => p.id === actor)?.name)} · ` : '';
    window.scrollTo({ top: 0 });
    setDone(`${who}${text} · Projekt ${code}`);
  };

  return (
    <Shell back={back}>
      <div className="flex items-center gap-3">
        <span className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center"><Package className="w-6 h-6" /></span>
        <div>
          <h1 className="text-[21px] font-bold text-slate-900 leading-tight">Hämta förbrukning</h1>
          <p className="text-[13px] text-slate-500">Det som tas går inte tillbaka till lagret.</p>
        </div>
      </div>

      {!me && (
        <div className="mt-5">
          <label htmlFor="who" className="block text-[15px] font-semibold text-slate-900 mb-2">Vem hämtar?</label>
          <select id="who" value={personId ?? ''} onChange={(e) => setPersonId(e.target.value || null)} className="w-full h-12 px-3 rounded-xl border border-slate-200 bg-white text-[15px]">
            <option value="">Välj person…</option>
            {people.filter((p) => p.active).sort((a, b) => a.name.localeCompare(b.name, 'sv')).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
      )}

      <div className="mt-5">
        <label htmlFor="proj" className="block text-[15px] font-semibold text-slate-900 mb-2">Till vilket projekt?</label>
        <select id="proj" value={project ?? ''} onChange={(e) => setProjectId(e.target.value || null)} className="w-full h-12 px-3 rounded-xl border border-slate-200 bg-white text-[15px]">
          <option value="">Välj projekt…</option>
          {active.map((p) => <option key={p.id} value={p.id}>{p.code} {p.name}{myProjects.includes(p.id) ? ' (ditt)' : ''}</option>)}
        </select>
      </div>

      <div className="mt-5">
        <h2 className="text-[15px] font-semibold text-slate-900 mb-2">Vad tar du?</h2>
        <ConsumablePicker value={take} onChange={setTake} big showAll />
      </div>

      <div className="mt-5">
        <label htmlFor="cnote" className="block text-[12.5px] font-semibold text-slate-500 mb-1">Anteckning (frivilligt)</label>
        <textarea id="cnote" value={note} onChange={(e) => setNote(e.target.value.slice(0, 2000))} rows={2} className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-[15px] focus:outline-none focus:ring-2 focus:ring-blue-500/30" />
      </div>

      <StickyActions>
        <MobileError>{error}</MobileError>
        <BigButton icon={Package} disabled={busy || !count || !project || !actor} onClick={submit}>
          {busy ? 'Sparar…' : count ? `Ta ${count} ${count === 1 ? 'artikel' : 'artiklar'}` : 'Välj artiklar'}
        </BigButton>
        <CancelButton href={HOME} />
      </StickyActions>
    </Shell>
  );
}
