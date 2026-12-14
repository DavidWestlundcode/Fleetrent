'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowUp, Bell, Mail, Plus, Smartphone, Warehouse, X } from 'lucide-react';
import Header from '@/components/layout/Header';
import { useCanManage, useVerktyg } from '@/lib/verktyg/store';
import type { Location } from '@/lib/verktyg/types';
import { Card, CardHead, ErrorText, Flash, GhostButton, PrimaryButton, inputCls } from '@/components/verktyg/ui';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function InstallningarPage() {
  const manage = useCanManage();
  return (
    <>
      <Header title="Inställningar" subtitle="Förråd och beställningsnotiser för verktygsregistret" />
      <main className="flex-1 overflow-y-auto bg-slate-50/60">
        <div className="p-3 sm:p-6 space-y-6 max-w-3xl">
          {!manage && (
            <Card className="p-4 text-[13px] text-slate-600">Bara förrådet och admins kan ändra inställningarna.</Card>
          )}
          <Stores readOnly={!manage} />
          <ReorderEmails readOnly={!manage} />
          <Card>
            <CardHead title="Teknikerna" sub="Så kommer de åt sina verktyg" />
            <div className="p-5 space-y-2 text-[13px] text-slate-600">
              <p className="flex gap-2"><Smartphone className="w-4 h-4 mt-0.5 shrink-0 text-blue-600" /> En tekniker loggar in på fleetos.se och kommer direkt till sina egna verktyg, sin bil och förbrukningen. Ett verktyg öppnas genom att scanna QR-koden med kameran eller skriva numret.</p>
              <p className="pl-6">Personen behöver en inloggning med rollen Tekniker, kopplad under <Link href="/verktyg/personal" className="text-blue-600 hover:underline">Personal</Link>.</p>
            </div>
          </Card>
        </div>
      </main>
    </>
  );
}

function Stores({ readOnly }: { readOnly: boolean }) {
  const { locations, tools, saveLocation } = useVerktyg();
  const stores = locations.filter((l) => l.kind === 'forrad').sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, 'sv'));
  const active = stores.filter((s) => s.active);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  const count = (l: Location) => tools.filter((t) => t.homeLocationId === l.id || (t.status === 'inne' && t.locationId === l.id)).length;

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true); setError('');
    const res = await saveLocation({ kind: 'forrad', name, active: true, sort: (stores.at(-1)?.sort ?? 0) + 10 });
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    setName('');
  };

  const rename = async (l: Location) => {
    if (!draft.trim() || draft.trim() === l.name) { setEditing(null); return; }
    const res = await saveLocation({ id: l.id, name: draft });
    if (!res.ok) { setError(res.error); return; }
    setEditing(null);
  };

  const move = async (i: number, dir: -1 | 1) => {
    const a = active[i];
    const b = active[i + dir];
    if (!a || !b) return;
    setError('');
    // Spread the order out so the swap always changes something.
    const ordered = active.map((l, idx) => ({ l, sort: (idx + 1) * 10 }));
    ordered[i].sort = (i + dir + 1) * 10;
    ordered[i + dir].sort = (i + 1) * 10;
    for (const o of ordered) {
      if (o.l.sort !== o.sort) {
        const res = await saveLocation({ id: o.l.id, sort: o.sort });
        if (!res.ok) { setError(res.error); return; }
      }
    }
  };

  const toggle = async (l: Location) => {
    if (l.active) {
      if (active.length <= 1) { setError('Det måste finnas minst ett förråd.'); return; }
      if (count(l) > 0) { setError(`${l.name} har ${count(l)} verktyg. Flytta dem till ett annat förråd först.`); return; }
    }
    setError('');
    const res = await saveLocation({ id: l.id, active: !l.active });
    if (!res.ok) setError(res.error);
  };

  return (
    <Card>
      <CardHead title="Förråd" sub="Det översta är standard: dit lämnas verktyg utan eget hemförråd tillbaka." />
      <ul className="divide-y divide-slate-50">
        {stores.map((l) => {
          const i = active.indexOf(l);
          return (
            <li key={l.id} className={`flex items-center gap-3 px-5 py-3 ${l.active ? '' : 'opacity-60'}`}>
              <Warehouse className="w-4 h-4 text-slate-400 shrink-0" aria-hidden />
              {editing === l.id ? (
                <input
                  value={draft} autoFocus onChange={(e) => setDraft(e.target.value)}
                  onBlur={() => rename(l)} onKeyDown={(e) => { if (e.key === 'Enter') rename(l); if (e.key === 'Escape') setEditing(null); }}
                  className={`${inputCls} max-w-xs`} aria-label="Förrådets namn"
                />
              ) : (
                <button disabled={readOnly} onClick={() => { setEditing(l.id); setDraft(l.name); }} className="text-[13.5px] font-medium text-slate-900 hover:underline disabled:no-underline cursor-pointer disabled:cursor-default text-left">
                  {l.name}
                </button>
              )}
              {i === 0 && <span className="rounded-full bg-blue-50 text-blue-700 px-2 py-0.5 text-[11px] font-semibold">Standard</span>}
              {!l.active && <span className="text-[11.5px] text-slate-400">inaktivt</span>}
              <span className="ml-auto text-[12px] text-slate-400 tabular-nums">{count(l)} verktyg</span>
              {!readOnly && (
                <span className="flex items-center gap-1">
                  {l.active && (
                    <>
                      <button onClick={() => move(i, -1)} disabled={i <= 0} className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30 cursor-pointer" aria-label={`Flytta ${l.name} upp`}><ArrowUp className="w-3.5 h-3.5" /></button>
                      <button onClick={() => move(i, 1)} disabled={i >= active.length - 1} className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30 cursor-pointer" aria-label={`Flytta ${l.name} ner`}><ArrowDown className="w-3.5 h-3.5" /></button>
                    </>
                  )}
                  <button onClick={() => toggle(l)} className="px-2 py-1 rounded-md text-[12px] text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer">{l.active ? 'Inaktivera' : 'Aktivera'}</button>
                </span>
              )}
            </li>
          );
        })}
        {stores.length === 0 && <li className="px-5 py-6 text-[13px] text-slate-400">Inga förråd än. Lägg till det första nedan.</li>}
      </ul>
      {!readOnly && (
        <form onSubmit={add} className="flex gap-2 px-5 py-4 border-t border-slate-100">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nytt förråd, t.ex. Förråd Uppsala" className={inputCls} maxLength={80} aria-label="Nytt förråd" />
          <PrimaryButton type="submit" disabled={busy || !name.trim()} className="whitespace-nowrap"><Plus className="w-4 h-4" /> Lägg till</PrimaryButton>
        </form>
      )}
      {error && <div className="px-5 pb-4"><ErrorText>{error}</ErrorText></div>}
      <p className="px-5 pb-4 text-[12px] text-slate-400">Servicebilarna hanteras under <Link href="/verktyg/servicebilar" className="text-blue-600 hover:underline">Servicebilar</Link>.</p>
    </Card>
  );
}

function ReorderEmails({ readOnly }: { readOnly: boolean }) {
  const { settings, saveSettings } = useVerktyg();
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [flash, setFlash] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async (emails: string[]) => {
    setBusy(true); setError(''); setFlash('');
    const res = await saveSettings({ ...settings, reorderEmails: emails });
    setBusy(false);
    if (!res.ok) { setError(res.error); return false; }
    setFlash('Sparat.');
    return true;
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const list = value.split(/[\s,;]+/).map((v) => v.trim().toLowerCase()).filter(Boolean);
    if (!list.length) return;
    const bad = list.find((v) => !EMAIL_RE.test(v));
    if (bad) { setError(`${bad} är ingen giltig e-postadress.`); return; }
    const next = Array.from(new Set([...settings.reorderEmails, ...list])).slice(0, 10);
    if (await save(next)) setValue('');
  };

  return (
    <Card>
      <CardHead title="Beställningsnotis" sub="När en förbrukningsartikel når sin beställningsgräns" />
      <div className="p-5 space-y-4">
        <div className="flex gap-3 text-[13px] text-slate-600">
          <Bell className="w-4 h-4 mt-0.5 shrink-0 text-amber-500" aria-hidden />
          <p>Förrådet och admins ser alltid artiklar som behöver beställas i klockan uppe till höger och på översikten. Lägg till e-post nedan om någon dessutom ska få ett mejl.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {settings.reorderEmails.map((m) => (
            <span key={m} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 pl-3 pr-1 py-1 text-[12.5px] text-slate-700">
              <Mail className="w-3.5 h-3.5 text-slate-400" aria-hidden /> {m}
              {!readOnly && (
                <button onClick={() => save(settings.reorderEmails.filter((x) => x !== m))} disabled={busy} className="p-0.5 rounded-full hover:bg-slate-200 cursor-pointer" aria-label={`Ta bort ${m}`}>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </span>
          ))}
          {settings.reorderEmails.length === 0 && <span className="text-[12.5px] text-slate-400">Ingen får mejl än.</span>}
        </div>
        {!readOnly && (
          <form onSubmit={add} className="flex gap-2">
            <input value={value} onChange={(e) => setValue(e.target.value)} type="text" inputMode="email" placeholder="inkop@foretag.se" className={inputCls} aria-label="E-post för beställningsnotis" />
            <GhostButton type="submit" disabled={busy || !value.trim()} className="whitespace-nowrap"><Plus className="w-4 h-4" /> Lägg till</GhostButton>
          </form>
        )}
        <Flash>{flash}</Flash>
        <ErrorText>{error}</ErrorText>
      </div>
    </Card>
  );
}
