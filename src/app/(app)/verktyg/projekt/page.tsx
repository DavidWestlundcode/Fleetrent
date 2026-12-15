'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ChevronLeft, CircleCheck, Loader2, Plus, RotateCcw, Trash2, TriangleAlert, Pencil } from 'lucide-react';
import Header from '@/components/layout/Header';
import { useCanManage, useVerktyg } from '@/lib/verktyg/store';
import { formatKr, formatQty, telHref } from '@/lib/verktyg/format';
import type { Project, Tool } from '@/lib/verktyg/types';
import type { ProjectUsage } from '@/lib/verktyg/store';
import {
  Avatar, Card, ErrorText, Field, GhostButton, Modal, PrimaryButton, ProjectTag, inputCls, useLookups,
} from '@/components/verktyg/ui';
import { EmptyRegister, ToolTable } from '@/components/verktyg/tables';
import { ToolDrawer } from '@/components/verktyg/ToolDrawer';

export default function ProjektPage() {
  return (
    <Suspense fallback={null}>
      <Projekt />
    </Suspense>
  );
}

function Projekt() {
  const router = useRouter();
  const params = useSearchParams();
  const id = params.get('projekt');
  const { projects, tools } = useVerktyg();
  const manage = useCanManage();
  const lk = useLookups();
  const [editing, setEditing] = useState<Project | 'new' | null>(null);
  const [toolId, setToolId] = useState<string | null>(null);
  const project = id ? lk.project.get(id) : null;

  const active = projects.filter((p) => p.active).sort((a, b) => a.code.localeCompare(b.code, 'sv', { numeric: true }));
  const closed = projects.filter((p) => !p.active).sort((a, b) => b.createdAt - a.createdAt);

  return (
    <>
      <Header
        title={project ? `${project.code} ${project.name}` : 'Projekt'}
        subtitle={project ? project.place || 'Projekt' : 'Vad som finns ute på varje projekt'}
        actions={manage ? (
          project ? (
            <button onClick={() => setEditing(project)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-[12.5px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer">
              <Pencil className="w-3.5 h-3.5" /> Redigera
            </button>
          ) : (
            <button onClick={() => setEditing('new')} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-[12.5px] font-semibold hover:bg-blue-700 whitespace-nowrap cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Nytt projekt
            </button>
          )
        ) : undefined}
      />
      <main className="flex-1 overflow-y-auto bg-slate-50/60">
        <div className="p-3 sm:p-6 space-y-6">
          {project ? (
            <ProjectDetail project={project} onBack={() => router.push('/verktyg/projekt')} onTool={setToolId} />
          ) : projects.length === 0 ? (
            <EmptyRegister
              title="Inga projekt än"
              text="Lägg upp projekten, till exempel A4 Rivning kontorshus. När någon tar ut ett verktyg väljer de projekt, så ser ni vad som finns var."
              action={manage ? <PrimaryButton onClick={() => setEditing('new')}><Plus className="w-4 h-4" /> Nytt projekt</PrimaryButton> : undefined}
            />
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {active.map((p) => {
                  const rows = tools.filter((t) => t.status === 'ute' && t.projectId === p.id);
                  const people = Array.from(new Set(rows.map((r) => r.holderId).filter(Boolean))) as string[];
                  return (
                    <button key={p.id} onClick={() => router.push(`/verktyg/projekt?projekt=${p.id}`)} className="text-left bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <ProjectTag project={p} className="text-[12px] px-2 py-1" />
                          <p className="text-[15px] font-semibold text-slate-900 mt-2 leading-snug">{p.name || p.code}</p>
                          {p.place && <p className="text-[12px] text-slate-400 mt-0.5">{p.place}</p>}
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-[24px] font-bold text-slate-900 leading-none tabular-nums">{rows.length}</p>
                          <p className="text-[11px] text-slate-400 mt-1">verktyg</p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-100">
                        <span className="flex -space-x-1.5">
                          {people.slice(0, 6).map((pid) => <span key={pid} className="ring-2 ring-white rounded-full"><Avatar person={lk.person.get(pid)} /></span>)}
                          {people.length === 0 && <span className="text-[12px] text-slate-400">Inga verktyg ute</span>}
                        </span>
                        <span className="text-[12px] text-slate-500 tabular-nums">{formatKr(rows.reduce((s, r) => s + r.purchasePrice, 0))}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {closed.length > 0 && (
                <div>
                  <h3 className="text-[12px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Avslutade projekt</h3>
                  <div className="space-y-2">
                    {closed.map((p) => {
                      const stillOut = tools.filter((t) => (t.status === 'ute' || t.status === 'saknas') && t.projectId === p.id);
                      return (
                        <Card key={p.id} className="p-4 flex flex-wrap items-center gap-3">
                          <ProjectTag project={p} />
                          <button onClick={() => router.push(`/verktyg/projekt?projekt=${p.id}`)} className="text-[13.5px] font-medium text-slate-900 hover:underline cursor-pointer">{p.name}{p.place ? `, ${p.place}` : ''}</button>
                          {stillOut.length === 0 ? (
                            <span className="ml-auto inline-flex items-center gap-1.5 text-[12.5px] text-emerald-700"><CircleCheck className="w-4 h-4" /> Alla verktyg tillbaka</span>
                          ) : (
                            <span className="ml-auto inline-flex flex-wrap items-center gap-1.5 text-[12.5px] text-red-700">
                              <TriangleAlert className="w-4 h-4" /> {stillOut.length} inte tillbaka:
                              {stillOut.map((t) => <button key={t.id} onClick={() => setToolId(t.id)} className="underline underline-offset-2 hover:text-red-900 cursor-pointer">{t.number}</button>)}
                            </span>
                          )}
                        </Card>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </main>
      {editing && <ProjectForm project={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {toolId && <ToolDrawer toolId={toolId} onClose={() => setToolId(null)} />}
    </>
  );
}

function ProjectDetail({ project, onBack, onTool }: { project: Project; onBack: () => void; onTool: (id: string) => void }) {
  const { tools, movements, consumables } = useVerktyg();
  const manage = useCanManage();
  const lk = useLookups();
  const rows = tools.filter((t) => (t.status === 'ute' || t.status === 'saknas') && t.projectId === project.id);
  const people = Array.from(new Set(rows.map((r) => r.holderId).filter(Boolean))) as string[];
  const used = new Map<string, number>();
  for (const m of movements) if (m.type === 'uttag' && m.projectId === project.id) used.set(m.consumableId, (used.get(m.consumableId) ?? 0) - m.delta);
  const cById = new Map(consumables.map((c) => [c.id, c]));

  return (
    <div className="space-y-4">
      <button onClick={onBack} className="inline-flex items-center gap-1 text-[13px] font-medium text-slate-500 hover:text-slate-900 cursor-pointer">
        <ChevronLeft className="w-4 h-4" /> Alla projekt
      </button>
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2"><ProjectTag project={project} className="text-[13px] px-2 py-1" /><h2 className="text-[18px] font-bold text-slate-900">{project.name}</h2></div>
            <p className="text-[13px] text-slate-500 mt-1">{project.place || 'Ingen plats angiven'}{!project.active && ' · avslutat'}</p>
          </div>
          <div className="flex gap-6 text-right">
            <div><p className="text-[22px] font-bold text-slate-900 tabular-nums">{rows.length}</p><p className="text-[11px] text-slate-400 uppercase tracking-wider font-semibold">Verktyg</p></div>
            <div><p className="text-[22px] font-bold text-slate-900 tabular-nums">{formatKr(rows.reduce((s, r) => s + r.purchasePrice, 0))}</p><p className="text-[11px] text-slate-400 uppercase tracking-wider font-semibold">Värde</p></div>
            <div><p className="text-[22px] font-bold text-slate-900 tabular-nums">{people.length}</p><p className="text-[11px] text-slate-400 uppercase tracking-wider font-semibold">Personer</p></div>
          </div>
        </div>
        {manage && <ProjectActions project={project} toolsOut={rows} onDeleted={onBack} />}
      </Card>
      {people.length === 0 && <Card className="p-10 text-center text-[13px] text-slate-400">Inga verktyg ute på projektet just nu.</Card>}
      {people.map((pid) => {
        const person = lk.person.get(pid);
        const mine = rows.filter((r) => r.holderId === pid);
        return (
          <Card key={pid}>
            <div className="flex items-center gap-3 px-5 py-3.5 border-b border-slate-100">
              <Avatar person={person} size="w-8 h-8 text-[11px]" />
              <div className="flex-1 min-w-0">
                <p className="text-[13.5px] font-semibold text-slate-900">{person?.name ?? 'Okänd'}</p>
                <p className="text-[11.5px] text-slate-400">
                  {person?.title}{person?.title && person?.phone ? ' · ' : ''}{person?.phone && <a href={telHref(person.phone)} className="hover:text-blue-600">{person.phone}</a>}
                </p>
              </div>
              <span className="text-[12px] text-slate-500">{mine.length} st</span>
            </div>
            <ToolTable tools={mine} onTool={onTool} showDays />
          </Card>
        );
      })}
      {used.size > 0 && (
        <Card>
          <div className="px-5 py-3.5 border-b border-slate-100"><p className="text-[14px] font-semibold text-slate-900">Förbrukning på projektet</p></div>
          <ul className="divide-y divide-slate-50">
            {Array.from(used.entries()).map(([id, qty]) => (
              <li key={id} className="flex justify-between px-5 py-2.5 text-[13px]">
                <span className="text-slate-700">{cById.get(id)?.name ?? 'Borttagen artikel'}</span>
                <span className="font-semibold tabular-nums">{formatQty(qty)} {cById.get(id)?.unit ?? ''}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

/** End, reopen or delete a project. A project with history can only be ended, so nothing is lost. */
function ProjectActions({ project, toolsOut, onDeleted }: { project: Project; toolsOut: Tool[]; onDeleted: () => void }) {
  const { saveProject, projectUsage, deleteProject, projects } = useVerktyg();
  const [dialog, setDialog] = useState<'avsluta' | 'ta-bort' | null>(null);
  const [usage, setUsage] = useState<ProjectUsage | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const label = `${project.code}${project.name ? ` ${project.name}` : ''}`;
  const used = !!usage && (usage.events > 0 || usage.movements > 0 || usage.tools > 0);
  const sameCodeActive = projects.some((p) => p.id !== project.id && p.active && p.code.toLowerCase() === project.code.toLowerCase());

  const close = () => { if (!busy) { setDialog(null); setError(''); } };

  const setActive = async (active: boolean) => {
    setBusy(true); setError('');
    const res = await saveProject({ id: project.id, active });
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    setDialog(null);
  };

  const openDelete = async () => {
    setError(''); setUsage(null); setDialog('ta-bort');
    const res = await projectUsage(project.id);
    if (!res.ok) { setError(res.error); return; }
    setUsage(res.data);
  };

  const remove = async () => {
    setBusy(true); setError('');
    const res = await deleteProject(project.id);
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    setDialog(null);
    onDeleted();
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 mt-4 pt-4 border-t border-slate-100">
        {project.active ? (
          <GhostButton onClick={() => { setError(''); setDialog('avsluta'); }}><CircleCheck className="w-4 h-4" /> Avsluta projekt</GhostButton>
        ) : (
          <GhostButton onClick={() => setActive(true)} disabled={busy}><RotateCcw className="w-4 h-4" /> Återöppna projekt</GhostButton>
        )}
        <button onClick={openDelete} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-[13px] font-medium text-red-600 hover:bg-red-50 cursor-pointer">
          <Trash2 className="w-4 h-4" /> Ta bort
        </button>
        {!project.active && sameCodeActive && (
          <span className="text-[12px] text-amber-700">Det finns ett annat aktivt projekt med koden {project.code}.</span>
        )}
        {!dialog && error && <ErrorText>{error}</ErrorText>}
      </div>

      {dialog === 'avsluta' && (
        <Modal title={`Avsluta ${label}?`} onClose={close}>
          <div className="space-y-4 text-[13.5px] text-slate-600">
            <p>Projektet går inte längre att välja när någon tar ut verktyg eller förbrukning. Historiken finns kvar, och du kan återöppna projektet när som helst.</p>
            {toolsOut.length > 0 && (
              <div className="flex gap-2.5 rounded-xl bg-amber-50 border border-amber-200/70 p-3 text-[13px] text-amber-900">
                <TriangleAlert className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" aria-hidden />
                <p>
                  {toolsOut.length} verktyg är fortfarande ute på projektet ({toolsOut.slice(0, 8).map((t) => t.number).join(', ')}{toolsOut.length > 8 ? ' …' : ''}).
                  De står kvar på projektet tills de lämnas tillbaka, och syns under Avslutade projekt så att inget glöms.
                </p>
              </div>
            )}
            <ErrorText>{error}</ErrorText>
            <div className="flex gap-2">
              <PrimaryButton onClick={() => setActive(false)} disabled={busy}>{busy ? 'Avslutar…' : 'Avsluta projektet'}</PrimaryButton>
              <GhostButton onClick={close} disabled={busy}>Avbryt</GhostButton>
            </div>
          </div>
        </Modal>
      )}

      {dialog === 'ta-bort' && (
        <Modal title={`Ta bort ${label}?`} onClose={close}>
          <div className="space-y-4 text-[13.5px] text-slate-600">
            {!usage && !error && (
              <p className="flex items-center gap-2 text-slate-500"><Loader2 className="w-4 h-4 animate-spin" /> Kontrollerar om projektet har använts…</p>
            )}
            {usage && !used && <p>Projektet har aldrig använts och tas bort helt. Det går inte att ångra.</p>}
            {usage && used && (
              <>
                <p>
                  Projektet kan inte tas bort, eftersom det har historik:{' '}
                  {[
                    usage.events ? `${usage.events} ${usage.events === 1 ? 'händelse' : 'händelser'}` : '',
                    usage.movements ? `${usage.movements} uttag av förbrukning` : '',
                    usage.tools ? `${usage.tools} verktyg kopplade till projektet` : '',
                  ].filter(Boolean).join(', ')}.
                </p>
                <p>{project.active ? 'Avsluta det i stället. Då går det inte att välja längre, men historiken finns kvar.' : 'Projektet är redan avslutat och kan inte väljas längre. Historiken finns kvar.'}</p>
              </>
            )}
            <ErrorText>{error}</ErrorText>
            <div className="flex gap-2">
              {usage && !used && (
                <button onClick={remove} disabled={busy} className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 text-white text-[13px] font-semibold hover:bg-red-700 disabled:opacity-60 cursor-pointer">
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />} Ta bort projektet
                </button>
              )}
              {usage && used && project.active && (
                <PrimaryButton onClick={() => { setError(''); setDialog('avsluta'); }}>Avsluta i stället</PrimaryButton>
              )}
              <GhostButton onClick={close} disabled={busy}>{usage && used ? 'Stäng' : 'Avbryt'}</GhostButton>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

function ProjectForm({ project, onClose }: { project?: Project; onClose: () => void }) {
  const { saveProject, projects } = useVerktyg();
  const [code, setCode] = useState(project?.code ?? '');
  const [name, setName] = useState(project?.name ?? '');
  const [place, setPlace] = useState(project?.place ?? '');
  const [active, setActive] = useState(project?.active ?? true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const dup = code.trim() && projects.some((p) => p.id !== project?.id && p.active && p.code.toLowerCase() === code.trim().toLowerCase());

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) { setError('Projektet behöver ett nummer eller en kod, t.ex. A4.'); return; }
    setBusy(true);
    const res = await saveProject({ id: project?.id, code, name, place, active });
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    onClose();
  };

  return (
    <Modal title={project ? `Redigera ${project.code}` : 'Nytt projekt'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-3 gap-3">
          <Field label="Kod *"><input value={code} onChange={(e) => setCode(e.target.value)} className={`${inputCls} font-semibold`} placeholder="A4" maxLength={20} autoFocus={!project} /></Field>
          <Field label="Namn" className="col-span-2"><input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="Rivning kontorshus" maxLength={120} /></Field>
        </div>
        <Field label="Plats"><input value={place} onChange={(e) => setPlace(e.target.value)} className={inputCls} placeholder="Kungsholmen" maxLength={120} /></Field>
        {project && (
          <label className="flex items-center gap-2 text-[13px] text-slate-700">
            <input type="checkbox" checked={!active} onChange={(e) => setActive(!e.target.checked)} className="w-4 h-4" /> Projektet är avslutat (går inte att välja vid uttag)
          </label>
        )}
        {dup && <p className="text-[12px] text-amber-700">Det finns redan ett aktivt projekt med koden {code.trim()}.</p>}
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-2 pt-1">
          <PrimaryButton type="submit" disabled={busy}>{busy ? 'Sparar…' : project ? 'Spara' : 'Lägg till'}</PrimaryButton>
          <GhostButton type="button" onClick={onClose}>Avbryt</GhostButton>
        </div>
      </form>
    </Modal>
  );
}
