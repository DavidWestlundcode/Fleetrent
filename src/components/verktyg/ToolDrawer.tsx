'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import {
  X, Printer, PackageCheck, PackageOpen, Wrench, TriangleAlert, Pencil, Car, Phone, MessageSquareText, ArrowRight,
} from 'lucide-react';
import { useCanManage, useVerktyg } from '@/lib/verktyg/store';
import { daysSince, formatDate, formatKr, telHref, timeAgo, toolPageHref, toolQrUrl } from '@/lib/verktyg/format';
import type { EventType, Tool, ToolEvent } from '@/lib/verktyg/types';
import {
  Avatar, ErrorText, Field, Flash, ProjectTag, StatusBadge, ToolIcon, inputCls, useLookups, whereText,
} from './ui';
import { ToolHistory, latestNote } from './events';
import { PhotoPicker } from './photos';
import { ConsumablePicker, suggestedFor, type Picked } from './consumables';
import { ToolForm } from './tool-form';

type Action = 'ut' | 'retur' | 'flytt' | 'service' | 'saknas' | 'skada' | 'atgardad';

/** A tool's full history from the server, newest first, plus anything registered since it was loaded. */
export function useToolHistory(toolId: string) {
  const liveEvents = useVerktyg((s) => s.events);
  const loadToolHistory = useVerktyg((s) => s.loadToolHistory);
  const [older, setOlder] = useState<{ toolId: string; events: ToolEvent[] } | null>(null);

  useEffect(() => {
    let alive = true;
    loadToolHistory(toolId).then((events) => { if (alive) setOlder({ toolId, events }); });
    return () => { alive = false; };
  }, [toolId, loadToolHistory]);

  const loaded = older?.toolId === toolId;
  const history = useMemo(() => {
    const map = new Map<string, ToolEvent>();
    if (older?.toolId === toolId) for (const e of older.events) map.set(e.id, e);
    for (const e of liveEvents) if (e.toolId === toolId) map.set(e.id, e);
    return Array.from(map.values()).sort((a, b) => b.ts - a.ts);
  }, [older, liveEvents, toolId]);

  return { history, loaded };
}

/** Where the tool is right now, damage and latest note, and the buttons to register something. */
export function ToolNow({ tool, history }: { tool: Tool; history: ToolEvent[] }) {
  const now = useVerktyg((s) => s.now);
  const manage = useCanManage();
  const lk = useLookups();
  const [action, setAction] = useState<Action | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const holder = lk.person.get(tool.holderId ?? '');
  const project = lk.project.get(tool.projectId ?? '');
  const location = lk.location.get(tool.locationId ?? '');
  const home = lk.location.get(tool.homeLocationId ?? '');
  const driver = location?.kind === 'bil' ? lk.person.get(location.driverId ?? '') : null;
  const note = latestNote(history, tool.id);

  const done = (msg: string) => { setAction(null); setFlash(msg); };
  const open = (a: Action) => { setFlash(null); setAction(action === a ? null : a); };

  return (
    <>
      <StatusBadge tool={tool} size="md" />

      {tool.status === 'ute' && holder && (
        <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5">
          <div className="flex items-center gap-2.5">
            <Avatar person={holder} size="w-9 h-9 text-[12px]" />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold text-slate-900">{holder.name}</p>
              <p className="text-[12px] text-slate-500">{[holder.title, holder.phone].filter(Boolean).join(' · ')}</p>
            </div>
            {holder.phone && (
              <a href={telHref(holder.phone)} className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center" aria-label={`Ring ${holder.name}`}>
                <Phone className="w-4 h-4" />
              </a>
            )}
          </div>
          {project && (
            <p className="text-[13px] text-slate-600 flex items-center gap-2 flex-wrap">
              <ProjectTag project={project} /> {project.name}{project.place ? `, ${project.place}` : ''}
            </p>
          )}
          <p className="text-[12px] text-slate-500">
            Sedan {tool.since ? formatDate(tool.since) : '–'}
            {tool.outSince && daysSince(tool.outSince, now) > 0 && <> · ute i {daysSince(tool.outSince, now)} dagar</>}
            {home?.kind === 'bil' && <> · hör hemma i {home.name}</>}
          </p>
        </div>
      )}
      {tool.status === 'inne' && (
        <p className="text-[13px] text-slate-600">
          {whereText(tool, lk)}{tool.since ? `, sedan ${timeAgo(tool.since, now)}` : ''}.
          {driver && <> {driver.name.split(' ')[0]} ansvarar för det som ligger i bilen.</>}
        </p>
      )}
      {tool.status === 'service' && (
        <p className="text-[13px] text-slate-600">På service sedan {tool.since ? formatDate(tool.since) : '–'}. Kan inte lämnas ut förrän den är tillbaka.</p>
      )}
      {tool.status === 'saknas' && (
        <div className="rounded-xl bg-red-50 border border-red-100 p-3.5 text-[13px] text-red-800">
          Saknas sedan {tool.since ? formatDate(tool.since) : '–'}.
          {(holder || project) && <> Senast hos {holder?.name ?? 'okänd'}{project ? ` på ${project.code} ${project.name}` : ''}.</>}
        </div>
      )}

      {tool.damageNote && (
        <div className="rounded-xl bg-orange-50 border border-orange-200 p-3.5 text-[13px] text-orange-900 space-y-2">
          <p className="flex items-start gap-2">
            <TriangleAlert className="w-4 h-4 shrink-0 mt-0.5 text-orange-600" aria-hidden />
            <span><b>Skada anmäld</b>{tool.damageAt ? ` ${timeAgo(tool.damageAt, now)}` : ''}: {tool.damageNote}</span>
          </p>
          {manage && (
            <button onClick={() => open('atgardad')} className="text-[12.5px] font-semibold text-orange-800 underline underline-offset-2 cursor-pointer">
              Markera som åtgärdad
            </button>
          )}
        </div>
      )}

      {note && (
        <p className="flex gap-2 rounded-xl bg-amber-50/70 border border-amber-100 px-3 py-2.5 text-[12.5px] text-slate-700">
          <MessageSquareText className="w-4 h-4 shrink-0 text-amber-600" aria-hidden />
          <span><b>Senaste anteckning</b> ({timeAgo(note.ts, now)}): {note.note}</span>
        </p>
      )}

      <Flash>{flash}</Flash>

      {action ? (
        <ActionForm key={action} tool={tool} action={action} onDone={done} onCancel={() => setAction(null)} />
      ) : (
        <div className="flex flex-wrap gap-2 pt-1">
          {tool.status !== 'service' && (
            <ActionButton icon={PackageOpen} primary onClick={() => open('ut')}>
              {tool.status === 'ute' ? 'Flytta till person eller projekt' : 'Lämna ut'}
            </ActionButton>
          )}
          {(tool.status !== 'inne' || tool.locationId !== tool.homeLocationId) && (
            <ActionButton icon={PackageCheck} onClick={() => open('retur')}>
              {tool.status === 'service' ? 'Tillbaka från service' : 'Registrera retur'}
            </ActionButton>
          )}
          {manage && <ActionButton icon={Car} onClick={() => open('flytt')}>Lägg i bil eller förråd</ActionButton>}
          <ActionButton icon={TriangleAlert} onClick={() => open('skada')}>Rapportera skada</ActionButton>
          {manage && tool.status !== 'service' && <ActionButton icon={Wrench} onClick={() => open('service')}>Skicka på service</ActionButton>}
          {tool.status === 'ute' && <ActionButton icon={TriangleAlert} tone="red" onClick={() => open('saknas')}>Markera som saknad</ActionButton>}
        </div>
      )}
    </>
  );
}

/** Brand, model, serial number, purchase and home, plus the tool's own notes. */
export function ToolDetails({ tool }: { tool: Tool }) {
  const lk = useLookups();
  const home = lk.location.get(tool.homeLocationId ?? '');
  return (
    <>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
        <Detail label="Märke" value={tool.brand || '–'} />
        <Detail label="Modell" value={tool.model || '–'} />
        <Detail label="Serienummer" value={tool.serial || '–'} />
        <Detail label="Inköpt" value={tool.purchaseDate ? formatDate(new Date(tool.purchaseDate).getTime()) : '–'} />
        <Detail label="Inköpspris" value={tool.purchasePrice ? formatKr(tool.purchasePrice) : '–'} />
        <Detail label="Hör hemma i" value={home?.name ?? '–'} />
      </dl>
      {tool.notes && <p className="mt-3 text-[12.5px] text-slate-600 whitespace-pre-line">{tool.notes}</p>}
    </>
  );
}

/** The tool's QR code and a link to print its label. */
export function ToolQr({ tool }: { tool: Tool }) {
  return (
    <div className="flex items-center gap-4">
      <div className="p-2 rounded-xl border border-slate-200 bg-white shrink-0">
        <QRCodeSVG value={toolQrUrl(tool.id)} size={84} level="M" />
      </div>
      <div className="space-y-1.5 min-w-0">
        <p className="text-[13px] font-semibold text-slate-900">QR-etikett {tool.number}</p>
        <p className="text-[12px] text-slate-500 leading-snug">Skanna med mobilkameran för att ta ut, lämna över eller lämna tillbaka.</p>
        <Link href={`/verktyg/etiketter?id=${tool.id}`} target="_blank" className="inline-flex items-center gap-1.5 text-[12px] font-medium text-blue-600 hover:text-blue-700">
          <Printer className="w-3.5 h-3.5" aria-hidden /> Skriv ut etikett
        </Link>
      </div>
    </div>
  );
}

/** How many of the latest events the drawer shows; the tool's own page has them all. */
const DRAWER_EVENTS = 5;

export function ToolDrawer({ toolId, onClose }: { toolId: string; onClose: () => void }) {
  const tool = useVerktyg((s) => s.tools.find((t) => t.id === toolId));
  const manage = useCanManage();
  const { history } = useToolHistory(toolId);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !editing && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, editing]);

  if (!tool) {
    return (
      <Shell onClose={onClose} title="Verktyget finns inte">
        <p className="p-5 text-[13px] text-slate-500">Verktyget har tagits bort ur registret.</p>
      </Shell>
    );
  }

  const page = toolPageHref(tool.id);

  return (
    <Shell onClose={onClose} title={tool.name} head={
      <>
        <ToolIcon category={tool.category} className="w-11 h-11" iconClass="w-5 h-5" />
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider truncate">{tool.number}{tool.category ? ` · ${tool.category}` : ''}</p>
          <h2 className="text-[17px] font-bold text-slate-900 leading-snug">{tool.name}</h2>
          <Link href={page} className="mt-0.5 inline-flex items-center gap-1 text-[12px] font-semibold text-blue-600 hover:text-blue-700">
            Öppna verktygets sida <ArrowRight className="w-3.5 h-3.5" aria-hidden />
          </Link>
        </div>
        {manage && (
          <button onClick={() => setEditing(true)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer" aria-label="Redigera">
            <Pencil className="w-4 h-4" />
          </button>
        )}
      </>
    }>
      <div className="px-5 py-4 space-y-3">
        <ToolNow tool={tool} history={history} />
      </div>

      <div className="px-5 py-4 border-t border-slate-100">
        <ToolDetails tool={tool} />
      </div>

      <div className="px-5 py-4 border-t border-slate-100">
        <ToolQr tool={tool} />
      </div>

      <div className="px-5 py-4 border-t border-slate-100">
        <div className="flex items-baseline justify-between gap-3 mb-3">
          <h3 className="text-[13px] font-semibold text-slate-900">Senaste händelserna</h3>
          {history.length > 0 && (
            <Link href={page} className="text-[12px] font-semibold text-blue-600 hover:text-blue-700">Visa all historik</Link>
          )}
        </div>
        <ToolHistory events={history.slice(0, DRAWER_EVENTS)} />
        {history.length > DRAWER_EVENTS && (
          <Link href={page} className="mt-4 flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-[12.5px] font-semibold text-slate-700 hover:bg-slate-50">
            Visa alla {history.length} händelser <ArrowRight className="w-3.5 h-3.5" aria-hidden />
          </Link>
        )}
      </div>

      {editing && <ToolForm tool={tool} onClose={() => setEditing(false)} />}
    </Shell>
  );
}

function Shell({ onClose, title, head, children }: { onClose: () => void; title: string; head?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <button className="absolute inset-0 bg-slate-900/30 backdrop-blur-[1px] cursor-default" onClick={onClose} aria-label="Stäng" />
      <div className="relative w-full max-w-md h-full bg-white shadow-2xl flex flex-col animate-[vSlideIn_.22s_cubic-bezier(0.23,1,0.32,1)]">
        <style>{'@keyframes vSlideIn{from{transform:translateX(24px);opacity:.4}to{transform:none;opacity:1}}'}</style>
        <div className="flex items-start gap-3 px-5 py-4 border-b border-slate-100">
          {head ?? <h2 className="flex-1 text-[16px] font-bold text-slate-900">{title}</h2>}
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer" aria-label="Stäng">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

/** One registration from the management view: who/where as needed, plus note, photos and consumables. */
function ActionForm({ tool, action, onDone, onCancel }: { tool: Tool; action: Action; onDone: (msg: string) => void; onCancel: () => void }) {
  const { people, projects, locations, consumables, register, tools } = useVerktyg();
  const lk = useLookups();
  const isOut = tool.status === 'ute';
  const [personId, setPersonId] = useState(isOut ? tool.holderId ?? '' : '');
  const [projectId, setProjectId] = useState(isOut ? tool.projectId ?? '' : '');
  const [locationId, setLocationId] = useState(() => {
    if (action === 'retur') return tool.homeLocationId ?? locations.find((l) => l.kind === 'forrad' && l.active)?.id ?? '';
    return '';
  });
  const [note, setNote] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);
  const [picked, setPicked] = useState<Picked>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const activePeople = people.filter((p) => p.active).sort((a, b) => a.name.localeCompare(b.name, 'sv'));
  const activeProjects = projects.filter((p) => p.active).sort((a, b) => a.code.localeCompare(b.code, 'sv', { numeric: true }));
  const activeLocations = locations.filter((l) => l.active);

  // The project the person most likely works on: where they already have tools.
  const suggest = (pid: string) => tools.find((t) => t.status === 'ute' && t.holderId === pid && t.projectId)?.projectId ?? '';

  let type: EventType = action === 'ut' ? 'uttag' : action;
  if (action === 'ut' && isOut) type = personId !== tool.holderId ? 'overlamning' : 'byt_projekt';
  const changed = action !== 'ut' || !isOut || personId !== (tool.holderId ?? '') || projectId !== (tool.projectId ?? '');
  const showConsumables = (type === 'uttag' || type === 'overlamning') && consumables.length > 0;
  const hasSuggestions = suggestedFor(consumables, tool.category).length > 0;

  const valid = action === 'ut' ? !!personId && !!projectId && changed
    : action === 'retur' || action === 'flytt' ? !!locationId
    : action === 'skada' ? note.trim().length > 0
    : true;

  const first = lk.person.get(personId)?.name.split(' ')[0] ?? '';
  const code = lk.project.get(projectId)?.code ?? '';
  const label = {
    uttag: `Lämna ut till ${first}${code ? ` · ${code}` : ''}`,
    overlamning: `Lämna över till ${first}${code ? ` · ${code}` : ''}`,
    byt_projekt: `Flytta till ${code}`,
    retur: `Registrera retur${locationId ? ` till ${lk.location.get(locationId)?.name}` : ''}`,
    flytt: `Lägg i ${lk.location.get(locationId)?.name ?? '…'}`,
    service: 'Skicka på service',
    saknas: 'Markera som saknad',
    skada: 'Skicka skadeanmälan',
    atgardad: 'Markera som åtgärdad',
  }[type];

  const submit = async () => {
    setBusy(true);
    setError('');
    const res = await register({
      toolId: tool.id,
      type,
      personId: type === 'uttag' || type === 'overlamning' ? personId : null,
      projectId: type === 'uttag' || type === 'overlamning' || type === 'byt_projekt' ? projectId : null,
      locationId: action === 'retur' || action === 'flytt' ? locationId : null,
      note,
      photos,
      consumables: showConsumables ? picked : [],
    });
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    const who = lk.person.get(personId)?.name;
    const loc = lk.location.get(locationId)?.name;
    onDone({
      uttag: `Utlämnad till ${who}, projekt ${code}.`,
      overlamning: `Överlämnad till ${who}, projekt ${code}.`,
      byt_projekt: `Flyttad till projekt ${code}.`,
      retur: `Tillbaka i ${loc}.`,
      flytt: `Ligger nu i ${loc}.`,
      service: 'Skickad på service.',
      saknas: 'Markerad som saknad.',
      skada: 'Skadan är anmäld.',
      atgardad: 'Skadan är markerad som åtgärdad.',
    }[type]);
  };

  return (
    <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-3.5 space-y-3">
      {action === 'ut' && (
        <div className="grid grid-cols-2 gap-2">
          <Field label="Till vem">
            <select
              value={personId}
              onChange={(e) => {
                setPersonId(e.target.value);
                if (!isOut && e.target.value && !projectId) setProjectId(suggest(e.target.value));
              }}
              className={inputCls}
            >
              <option value="">Välj person</option>
              {activePeople.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <Field label="Projekt">
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={inputCls}>
              <option value="">Välj projekt</option>
              {activeProjects.map((p) => <option key={p.id} value={p.id}>{p.code}{p.name ? ` – ${p.name}` : ''}</option>)}
            </select>
          </Field>
          {activePeople.length === 0 && <p className="col-span-2 text-[12px] text-amber-700">Lägg upp personal under Personal först.</p>}
          {activeProjects.length === 0 && <p className="col-span-2 text-[12px] text-amber-700">Lägg upp ett projekt under Projekt först.</p>}
        </div>
      )}

      {(action === 'retur' || action === 'flytt') && (
        <Field label={action === 'retur' ? 'Tillbaka till' : 'Lägg i'} hint={action === 'flytt' ? 'Verktyget hör hemma där från och med nu.' : undefined}>
          <select value={locationId} onChange={(e) => setLocationId(e.target.value)} className={inputCls}>
            <option value="">Välj plats</option>
            {activeLocations.map((l) => {
              const d = l.kind === 'bil' ? lk.person.get(l.driverId ?? '')?.name : null;
              return <option key={l.id} value={l.id}>{l.name}{d ? ` (${d})` : ''}</option>;
            })}
          </select>
        </Field>
      )}

      {showConsumables && (
        <div>
          <p className="text-[11.5px] font-semibold text-slate-500 mb-1">Förbrukning som följer med{hasSuggestions ? '' : ' (valfritt)'}</p>
          <ConsumablePicker value={picked} onChange={setPicked} category={tool.category} />
        </div>
      )}

      <Field label={action === 'skada' ? 'Vad är skadat? *' : 'Intern anteckning (valfritt)'}>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          maxLength={2000}
          placeholder={action === 'skada' ? 't.ex. Sladden är trasig vid kontakten' : 't.ex. Saknar spetsmejsel'}
          className={inputCls}
        />
      </Field>

      {action !== 'atgardad' && action !== 'saknas' && (
        <div>
          <p className="text-[11.5px] font-semibold text-slate-500 mb-1">Bilder (valfritt)</p>
          <PhotoPicker files={photos} onChange={setPhotos} label="Lägg till bild" />
        </div>
      )}

      <ErrorText>{error}</ErrorText>
      <div className="flex gap-2">
        <button
          onClick={submit}
          disabled={!valid || busy}
          className={`flex-1 px-3 py-2.5 rounded-lg text-white text-[13.5px] font-semibold disabled:bg-slate-300 disabled:cursor-not-allowed cursor-pointer ${action === 'saknas' ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}`}
        >
          {busy ? 'Sparar…' : action === 'ut' && !(personId && projectId) ? 'Välj person och projekt' : label}
        </button>
        <button onClick={onCancel} className="px-3 py-2.5 rounded-lg text-[13px] font-medium text-slate-500 hover:bg-white cursor-pointer">Avbryt</button>
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">{label}</dt>
      <dd className="text-slate-900 font-medium mt-0.5 truncate">{value}</dd>
    </div>
  );
}

function ActionButton({ icon: Icon, onClick, children, tone = 'slate', primary = false }: { icon: React.ElementType; onClick: () => void; children: React.ReactNode; tone?: 'slate' | 'red'; primary?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12.5px] font-medium border transition-colors cursor-pointer ${
        primary ? 'border-blue-600 bg-blue-600 text-white hover:bg-blue-700'
          : tone === 'red' ? 'border-red-200 text-red-700 hover:bg-red-50' : 'border-slate-200 text-slate-700 hover:bg-slate-50'
      }`}
    >
      <Icon className="w-3.5 h-3.5" aria-hidden />
      {children}
    </button>
  );
}

