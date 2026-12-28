'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Car, ChevronLeft, Plus, Pencil, Warehouse, PackageOpen } from 'lucide-react';
import Header from '@/components/layout/Header';
import { defaultStore, useCan, useMe, useVerktyg } from '@/lib/verktyg/store';
import { formatKr } from '@/lib/verktyg/format';
import {
  Avatar, Card, CardHead, ErrorText, Field, Flash, GhostButton, Modal, PrimaryButton, inputCls, useLookups,
} from '@/components/verktyg/ui';
import { EmptyRegister, ToolTable } from '@/components/verktyg/tables';
import { ScanBox } from '@/components/verktyg/ScanBox';
import { ToolDrawer } from '@/components/verktyg/ToolDrawer';
import type { Location, Tool } from '@/lib/verktyg/types';

export default function ServicebilarPage() {
  return (
    <Suspense fallback={null}>
      <Servicebilar />
    </Suspense>
  );
}

function Servicebilar() {
  const router = useRouter();
  const params = useSearchParams();
  const carId = params.get('bil');
  const { locations, tools } = useVerktyg();
  const manage = useCan('bilar');
  const lk = useLookups();
  const [editing, setEditing] = useState<Location | 'new' | null>(null);
  const cars = locations.filter((l) => l.kind === 'bil').sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, 'sv', { numeric: true }));
  const car = carId ? lk.location.get(carId) : null;

  return (
    <>
      <Header
        title={car ? car.name : 'Servicebilar'}
        subtitle={car ? [car.regNumber, lk.person.get(car.driverId ?? '')?.name].filter(Boolean).join(' · ') || 'Servicebil' : 'Verktyg som ligger i bilarna, och vem som ansvarar för dem'}
        actions={manage && !car ? (
          <button onClick={() => setEditing('new')} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-[12.5px] font-semibold hover:bg-blue-700 whitespace-nowrap cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Ny servicebil
          </button>
        ) : undefined}
      />
      <main className="flex-1 overflow-y-auto bg-slate-50/60">
        <div className="p-3 sm:p-6 space-y-5">
          {car ? (
            <CarDetail car={car} onBack={() => router.push('/verktyg/servicebilar')} onEdit={() => setEditing(car)} />
          ) : cars.length === 0 ? (
            <EmptyRegister
              title="Inga servicebilar än"
              text="Lägg upp bilarna, till exempel Bil 1 med registreringsnummer och förare. Sedan kan föraren lägga in verktygen i sin bil."
              action={manage ? <PrimaryButton onClick={() => setEditing('new')}><Plus className="w-4 h-4" /> Ny servicebil</PrimaryButton> : undefined}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {cars.map((c) => {
                const inside = tools.filter((t) => t.status === 'inne' && t.locationId === c.id);
                const lent = tools.filter((t) => t.homeLocationId === c.id && t.status === 'ute');
                const driver = lk.person.get(c.driverId ?? '');
                return (
                  <button key={c.id} onClick={() => router.push(`/verktyg/servicebilar?bil=${c.id}`)} className={`text-left bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer ${c.active ? '' : 'opacity-60'}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-teal-700"><Car className="w-4 h-4" /> {c.regNumber || 'Servicebil'}{!c.active && ' · inaktiv'}</span>
                        <p className="text-[16px] font-semibold text-slate-900 mt-1">{c.name}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-[24px] font-bold text-slate-900 leading-none tabular-nums">{inside.length}</p>
                        <p className="text-[11px] text-slate-400 mt-1">verktyg i bilen</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-100 text-[12.5px]">
                      <span className="flex items-center gap-2 text-slate-700 min-w-0">
                        {driver ? <><Avatar person={driver} size="w-6 h-6 text-[10px]" /> <span className="truncate">{driver.name}</span></> : <span className="text-amber-700">Ingen förare</span>}
                      </span>
                      <span className="text-slate-400 tabular-nums">{lent.length ? `${lent.length} utlånade · ` : ''}{formatKr(inside.reduce((s, t) => s + t.purchasePrice, 0))}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </main>
      {editing && <CarForm car={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onSaved={(c) => router.push(`/verktyg/servicebilar?bil=${c.id}`)} />}
    </>
  );
}

function CarDetail({ car, onBack, onEdit }: { car: Location; onBack: () => void; onEdit: () => void }) {
  const { tools, locations, register, saveLocation, people } = useVerktyg();
  const manage = useCan('bilar');
  const me = useMe();
  const lk = useLookups();
  const [toolId, setToolId] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const driver = lk.person.get(car.driverId ?? '');
  const forOthers = useCan('disk');
  const isDriver = !!me && me.id === car.driverId;
  const canLoad = forOthers || isDriver;
  const store = defaultStore(locations);

  const inside = tools.filter((t) => t.status === 'inne' && t.locationId === car.id);
  const lent = tools.filter((t) => t.homeLocationId === car.id && t.status !== 'inne');

  const put = async (tool: Tool) => {
    setFlash(null);
    setError('');
    if (tool.status === 'inne' && tool.locationId === car.id) { setFlash(`${tool.number} ligger redan i ${car.name}.`); return; }
    if (tool.status === 'service') { setError(`${tool.number} är på service.`); return; }
    setBusy(true);
    const res = await register({ toolId: tool.id, type: 'flytt', locationId: car.id });
    setBusy(false);
    if (res.ok) setFlash(`${tool.name} (${tool.number}) ligger nu i ${car.name}${driver ? ` · ${driver.name}` : ''}.`);
    else setError(res.error);
  };

  const takeOut = async (tool: Tool) => {
    if (!store) { setError('Det finns inget förråd att flytta till.'); return; }
    setBusy(true);
    setError('');
    const res = await register({ toolId: tool.id, type: 'flytt', locationId: store.id });
    setBusy(false);
    if (res.ok) setFlash(`${tool.number} flyttad till ${store.name}.`);
    else setError(res.error);
  };

  const changeDriver = async (driverId: string) => {
    setBusy(true);
    const res = await saveLocation({ id: car.id, driverId: driverId || null });
    setBusy(false);
    if (res.ok) {
      const d = lk.person.get(driverId);
      setFlash(d ? `${d.name} är ny förare. Alla ${inside.length} verktyg i bilen står nu på ${d.name.split(' ')[0]}.` : 'Bilen har ingen förare nu.');
    } else setError(res.error);
  };

  return (
    <div className="space-y-5">
      <button onClick={onBack} className="inline-flex items-center gap-1 text-[13px] font-medium text-slate-500 hover:text-slate-900 cursor-pointer">
        <ChevronLeft className="w-4 h-4" /> Alla servicebilar
      </button>

      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center"><Car className="w-6 h-6" /></span>
            <div>
              <h2 className="text-[18px] font-bold text-slate-900">{car.name}{!car.active && <span className="ml-2 text-[12px] font-medium text-slate-400">inaktiv</span>}</h2>
              <p className="text-[13px] text-slate-500">{car.regNumber || 'Inget registreringsnummer'}</p>
            </div>
          </div>
          <div className="flex items-center gap-6 text-right">
            <div><p className="text-[22px] font-bold text-slate-900 tabular-nums">{inside.length}</p><p className="text-[11px] text-slate-400 uppercase tracking-wider font-semibold">I bilen</p></div>
            <div><p className="text-[22px] font-bold text-slate-900 tabular-nums">{lent.length}</p><p className="text-[11px] text-slate-400 uppercase tracking-wider font-semibold">Utlånade</p></div>
            <div><p className="text-[22px] font-bold text-slate-900 tabular-nums">{formatKr(inside.reduce((s, t) => s + t.purchasePrice, 0))}</p><p className="text-[11px] text-slate-400 uppercase tracking-wider font-semibold">Värde</p></div>
          </div>
        </div>
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-end gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar person={driver} size="w-9 h-9 text-[12px]" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Förare, ansvarar för verktygen</p>
              {manage ? (
                <select value={car.driverId ?? ''} onChange={(e) => changeDriver(e.target.value)} disabled={busy} className={`${inputCls} mt-1 w-64`} aria-label="Förare">
                  <option value="">Ingen förare</option>
                  {people.filter((p) => p.active || p.id === car.driverId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              ) : <p className="text-[14px] font-semibold text-slate-900">{driver?.name ?? 'Ingen förare'}</p>}
            </div>
          </div>
          {manage && <GhostButton onClick={onEdit} className="ml-auto"><Pencil className="w-3.5 h-3.5" /> Redigera bil</GhostButton>}
        </div>
      </Card>

      <Flash>{flash}</Flash>
      <ErrorText>{error}</ErrorText>

      {canLoad && car.active && (
        <Card className="p-5">
          <h3 className="text-[14px] font-semibold text-slate-900 mb-1">Lägg in verktyg i bilen</h3>
          <p className="text-[12.5px] text-slate-500 mb-3">Skanna eller sök. Verktyget hör hemma i {car.name} från och med nu och går tillbaka hit vid retur.</p>
          <ScanBox
            onAdd={put}
            prefer={(t) => t.status === 'inne' && t.locationId !== car.id}
            marked={(t) => t.status === 'inne' && t.locationId === car.id && 'I bilen'}
          />
        </Card>
      )}

      <Card>
        <CardHead title="I bilen" sub={driver ? `${driver.name} ansvarar för dem` : 'Bilen har ingen förare'} />
        {inside.length === 0 ? <p className="px-5 py-8 text-center text-[13px] text-slate-400">Bilen är tom.</p> : (
          <ul className="divide-y divide-slate-50">
            {inside.map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-5 py-2.5">
                <button onClick={() => setToolId(t.id)} className="flex-1 min-w-0 text-left cursor-pointer">
                  <span className="block text-[13.5px] font-medium text-slate-900 truncate">{t.name}</span>
                  <span className="block text-[11.5px] text-slate-400">{t.number}{t.category ? ` · ${t.category}` : ''}</span>
                </button>
                {t.damageNote && <span className="text-[11.5px] text-orange-700">Skada anmäld</span>}
                {canLoad && store && (
                  <button onClick={() => takeOut(t)} disabled={busy} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-[12px] font-medium text-slate-600 hover:bg-slate-50 cursor-pointer">
                    <Warehouse className="w-3.5 h-3.5" /> Till förrådet
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {lent.length > 0 && (
        <Card>
          <CardHead title="Hör hemma i bilen men är inte där" sub="Går tillbaka till bilen vid retur" right={<PackageOpen className="w-4 h-4 text-slate-300" />} />
          <ToolTable tools={lent} onTool={setToolId} />
        </Card>
      )}

      {toolId && <ToolDrawer toolId={toolId} onClose={() => setToolId(null)} />}
    </div>
  );
}

function CarForm({ car, onClose, onSaved }: { car?: Location; onClose: () => void; onSaved: (c: Location) => void }) {
  const { people, tools, saveLocation, locations } = useVerktyg();
  const [name, setName] = useState(car?.name ?? `Bil ${locations.filter((l) => l.kind === 'bil').length + 1}`);
  const [regNumber, setRegNumber] = useState(car?.regNumber ?? '');
  const [driverId, setDriverId] = useState(car?.driverId ?? '');
  const [active, setActive] = useState(car?.active ?? true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const loaded = car ? tools.filter((t) => t.status === 'inne' && t.locationId === car.id).length : 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setError('Ge bilen ett namn.'); return; }
    if (car && !active && loaded > 0) { setError(`Töm bilen först. Det ligger ${loaded} verktyg i den.`); return; }
    setBusy(true);
    const res = await saveLocation({ id: car?.id, kind: 'bil', name, regNumber, driverId: driverId || null, active });
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    onClose();
    if (!car) onSaved(res.data);
  };

  return (
    <Modal title={car ? `Redigera ${car.name}` : 'Ny servicebil'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Namn *"><input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} maxLength={60} autoFocus /></Field>
          <Field label="Registreringsnummer"><input value={regNumber} onChange={(e) => setRegNumber(e.target.value)} className={`${inputCls} uppercase`} maxLength={12} /></Field>
        </div>
        <Field label="Förare" hint="Föraren ansvarar för verktygen i bilen. Byts föraren följer verktygen med.">
          <select value={driverId} onChange={(e) => setDriverId(e.target.value)} className={inputCls}>
            <option value="">Ingen förare</option>
            {people.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
        {car && (
          <label className="flex items-center gap-2 text-[13px] text-slate-700">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="w-4 h-4" /> Bilen används
          </label>
        )}
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-2 pt-1">
          <PrimaryButton type="submit" disabled={busy}>{busy ? 'Sparar…' : car ? 'Spara' : 'Lägg till'}</PrimaryButton>
          <GhostButton type="button" onClick={onClose}>Avbryt</GhostButton>
        </div>
      </form>
    </Modal>
  );
}
