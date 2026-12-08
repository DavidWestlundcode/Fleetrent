'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import { X, Printer, PackageCheck, PackageOpen, Wrench, TriangleAlert, ArrowLeftRight, CircleCheck } from 'lucide-react';
import { useDemo } from './store';
import { Avatar, ProjectTag, StatusBadge, ToolIcon, EventIcon, describeEvent } from './ui';
import {
  MANAGER_ID, ORG, PEOPLE, PROJECTS, STORE_PERSON_ID, toolById, personById, projectById,
  formatDate, formatDateTime, formatKr, timeAgo, daysSince, type ToolState,
} from '@/lib/demo-verktyg/data';

export function toolUrl(code: string) {
  return `${window.location.origin}/demo/verktyg/v/${code}`;
}

export function ToolDrawer({ toolId, onClose }: { toolId: string; onClose: () => void }) {
  const { state, events, now, act } = useDemo();
  const tool = toolById.get(toolId);
  const s = state.get(toolId);
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!tool || !s) return null;
  const history = events.filter((e) => e.toolId === toolId).reverse();
  const holder = s.holderId ? personById.get(s.holderId) : null;
  const project = s.projectId ? projectById.get(s.projectId) : null;
  const lastProject = s.lastProjectId ? projectById.get(s.lastProjectId) : null;
  const lastHolder = s.lastHolderId ? personById.get(s.lastHolderId) : null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={tool.name}>
      <button className="absolute inset-0 bg-slate-900/30 backdrop-blur-[1px] cursor-default" onClick={onClose} aria-label="Stäng" />
      <div className="relative w-full max-w-md h-full bg-white shadow-2xl flex flex-col animate-[slideIn_.22s_cubic-bezier(0.23,1,0.32,1)]">
        <style>{'@keyframes slideIn{from{transform:translateX(24px);opacity:.4}to{transform:none;opacity:1}}'}</style>
        <div className="flex items-start gap-3 px-5 py-4 border-b border-slate-100">
          <ToolIcon category={tool.category} className="w-11 h-11" iconClass="w-5 h-5" />
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">{tool.code} · {tool.category}</p>
            <h2 className="text-[17px] font-bold text-slate-900 leading-snug">{tool.name}</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer" aria-label="Stäng">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Where is it */}
          <div className="px-5 py-4 space-y-3">
            <StatusBadge status={s.status} size="md" />
            {s.status === 'ute' && holder && (
              <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <Avatar personId={holder.id} size="w-9 h-9 text-[12px]" />
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-slate-900">{holder.name}</p>
                    <p className="text-[12px] text-slate-500">{holder.role} · {holder.phone}</p>
                  </div>
                </div>
                {project && (
                  <p className="text-[13px] text-slate-600 flex items-center gap-2 flex-wrap">
                    <ProjectTag projectId={project.id} /> {project.name}, {project.place}
                  </p>
                )}
                <p className="text-[12px] text-slate-500">
                  Hos {holder.name.split(' ')[0]} sedan {s.since ? timeAgo(s.since, now) : '–'}
                  {s.outSince && daysSince(s.outSince, now) > 0 && <> · ute från förrådet i {daysSince(s.outSince, now)} dagar</>}
                </p>
              </div>
            )}
            {s.status === 'forrad' && (
              <p className="text-[13px] text-slate-600">Står i {ORG.store}{s.since ? ` sedan ${timeAgo(s.since, now)}` : ''}.</p>
            )}
            {s.status === 'service' && (
              <p className="text-[13px] text-slate-600">På service sedan {s.since ? formatDate(s.since) : '–'}{s.note ? ` – ${s.note}` : ''}.</p>
            )}
            {s.status === 'saknas' && (
              <div className="rounded-xl bg-red-50 border border-red-100 p-3.5 text-[13px] text-red-800 space-y-1">
                <p className="font-semibold">{s.note ?? 'Saknas'}</p>
                <p>Senast hos {lastHolder?.name ?? 'okänd'}{lastProject ? ` på ${lastProject.code} ${lastProject.name}` : ''}.</p>
              </div>
            )}

            {flash && (
              <p className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-[13px] text-emerald-800">
                <CircleCheck className="w-4 h-4 shrink-0" /> {flash}
              </p>
            )}

            <AssignForm
              key={`${toolId}-${s.status}-${s.holderId}-${s.projectId}`}
              toolId={toolId}
              s={s}
              onDone={setFlash}
            />

            <div className="flex flex-wrap gap-2 pt-1">
              {s.status !== 'forrad' && (
                <ActionButton icon={PackageCheck} onClick={() => { setFlash(null); act({ toolId, type: 'retur', personId: null, projectId: null, fromId: s.holderId ?? s.lastHolderId, byId: MANAGER_ID, note: null }); }}>
                  Registrera retur
                </ActionButton>
              )}
              {(s.status === 'forrad' || s.status === 'ute') && (
                <ActionButton icon={Wrench} onClick={() => { setFlash(null); act({ toolId, type: 'service', personId: null, projectId: null, fromId: s.holderId, byId: MANAGER_ID, note: 'Skickad på service av ledningen' }); }}>
                  Skicka på service
                </ActionButton>
              )}
              {s.status === 'ute' && (
                <ActionButton icon={TriangleAlert} tone="red" onClick={() => { setFlash(null); act({ toolId, type: 'saknas', personId: null, projectId: null, fromId: s.holderId, byId: MANAGER_ID, note: 'Markerad som saknad av ledningen' }); }}>
                  Markera som saknad
                </ActionButton>
              )}
            </div>
          </div>

          {/* Details */}
          <div className="px-5 py-4 border-t border-slate-100">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
              <Detail label="Märke" value={tool.brand || '–'} />
              <Detail label="Modell" value={tool.model} />
              <Detail label="Serienummer" value={tool.serial} />
              <Detail label="Inköpt" value={String(tool.purchased)} />
              <Detail label="Inköpspris" value={formatKr(tool.value)} />
              <Detail label="Hemvist" value={ORG.store} />
            </dl>
          </div>

          {/* Label */}
          <div className="px-5 py-4 border-t border-slate-100 flex items-center gap-4">
            <div className="p-2 rounded-xl border border-slate-200 bg-white">
              <QRCodeSVG value={toolUrl(tool.code)} size={84} level="M" />
            </div>
            <div className="space-y-1.5">
              <p className="text-[13px] font-semibold text-slate-900">QR-etikett {tool.code}</p>
              <p className="text-[12px] text-slate-500 leading-snug">Skanna med mobilkameran för att ta ut eller lämna tillbaka.</p>
              <Link
                href={`/demo/verktyg/etiketter?kod=${tool.code}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-blue-600 hover:text-blue-700"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden /> Skriv ut etikett
              </Link>
            </div>
          </div>

          {/* History */}
          <div className="px-5 py-4 border-t border-slate-100">
            <h3 className="text-[13px] font-semibold text-slate-900 mb-3">Historik</h3>
            {history.length === 0 ? (
              <p className="text-[13px] text-slate-500">Ingen historik ännu.</p>
            ) : (
              <ol className="relative space-y-4 before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-px before:bg-slate-100">
                {history.map((e) => {
                  const d = describeEvent(e, false);
                  return (
                    <li key={e.id} className="relative flex gap-3">
                      <EventIcon type={e.type} />
                      <div className="min-w-0 pt-0.5">
                        <p className="text-[13px] text-slate-700 leading-snug">{d.title}</p>
                        <p className="text-[11.5px] text-slate-400 mt-0.5">{formatDateTime(e.ts)} · {d.meta}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Hand a tool out (or move one that is already out) straight from the management view,
 * without scanning: pick a person and a project.
 */
function AssignForm({ toolId, s, onDone }: { toolId: string; s: ToolState; onDone: (msg: string) => void }) {
  const { act, state } = useDemo();
  const isOut = s.status === 'ute';
  const [open, setOpen] = useState(!isOut);
  const [personId, setPersonId] = useState(isOut ? s.holderId ?? '' : '');
  const [projectId, setProjectId] = useState(isOut ? s.projectId ?? '' : '');
  const [busy, setBusy] = useState(false);

  if (s.status === 'service') return null;

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-slate-200 text-[13px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
      >
        <ArrowLeftRight className="w-4 h-4" aria-hidden /> Flytta till annan person eller projekt
      </button>
    );
  }

  // The project the person most likely works on: where they already have tools, else their team.
  const suggest = (pid: string) => {
    for (const st of state.values()) if (st.holderId === pid && st.projectId) return st.projectId;
    return PROJECTS.find((p) => p.active && p.team.includes(pid))?.id ?? '';
  };

  const personChanged = personId !== (s.holderId ?? '');
  const changed = !isOut || personChanged || projectId !== (s.projectId ?? '');
  const first = personById.get(personId)?.name.split(' ')[0] ?? '';
  const code = projectById.get(projectId)?.code ?? '';
  const label = !isOut ? `Lämna ut till ${first} · ${code}` : personChanged ? `Lämna över till ${first} · ${code}` : `Flytta till ${code}`;

  const submit = async () => {
    if (!personId || !projectId) return;
    setBusy(true);
    const name = personById.get(personId)?.name;
    if (!isOut) {
      await act({ toolId, type: 'uttag', personId, projectId, fromId: null, byId: MANAGER_ID, note: null });
      onDone(`Utlämnad till ${name}, projekt ${code}.`);
    } else if (personChanged) {
      await act({ toolId, type: 'overlamning', personId, projectId, fromId: s.holderId, byId: MANAGER_ID, note: null });
      onDone(`Överlämnad till ${name}, projekt ${code}.`);
    } else {
      await act({ toolId, type: 'byt_projekt', personId, projectId, fromId: null, byId: MANAGER_ID, note: null });
      onDone(`Flyttad till projekt ${code}.`);
    }
    setBusy(false);
  };

  const field = 'w-full px-2.5 py-2 text-[13px] bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400';

  return (
    <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5 space-y-3">
      <p className="flex items-center gap-2 text-[13px] font-semibold text-slate-900">
        <PackageOpen className="w-4 h-4 text-blue-600" aria-hidden />
        {isOut ? 'Flytta verktyget' : s.status === 'saknas' ? 'Hittad? Lämna ut den' : 'Lämna ut'}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="block text-[11px] font-semibold text-slate-500 mb-1">Till vem</span>
          <select
            value={personId}
            onChange={(e) => {
              const v = e.target.value;
              setPersonId(v);
              if (!isOut && v) setProjectId(suggest(v) || projectId);
            }}
            className={field}
          >
            <option value="">Välj person</option>
            {PEOPLE.filter((p) => p.id !== STORE_PERSON_ID).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="block text-[11px] font-semibold text-slate-500 mb-1">Projekt</span>
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={field}>
            <option value="">Välj projekt</option>
            {PROJECTS.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.code} – {p.name}</option>)}
          </select>
        </label>
      </div>
      <div className="flex gap-2">
        <button
          onClick={submit}
          disabled={!personId || !projectId || !changed || busy}
          className="flex-1 px-3 py-2.5 rounded-lg bg-blue-600 text-white text-[13.5px] font-semibold hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed cursor-pointer"
        >
          {personId && projectId ? label : isOut ? 'Välj ny person eller projekt' : 'Välj person och projekt'}
        </button>
        {isOut && (
          <button onClick={() => setOpen(false)} className="px-3 py-2.5 rounded-lg text-[13px] font-medium text-slate-500 hover:bg-white cursor-pointer">Avbryt</button>
        )}
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">{label}</dt>
      <dd className="text-slate-900 font-medium mt-0.5">{value}</dd>
    </div>
  );
}

function ActionButton({ icon: Icon, onClick, children, tone = 'slate' }: { icon: React.ElementType; onClick: () => void; children: React.ReactNode; tone?: 'slate' | 'red' }) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12.5px] font-medium border transition-colors cursor-pointer ${
        tone === 'red' ? 'border-red-200 text-red-700 hover:bg-red-50' : 'border-slate-200 text-slate-700 hover:bg-slate-50'
      }`}
    >
      <Icon className="w-3.5 h-3.5" aria-hidden />
      {children}
    </button>
  );
}
