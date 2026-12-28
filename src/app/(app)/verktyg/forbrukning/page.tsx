'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus, PackagePlus, ClipboardCheck, Pencil, Package, Bell, Download, Minus } from 'lucide-react';
import Header from '@/components/layout/Header';
import { useCan, useMe, useVerktyg } from '@/lib/verktyg/store';
import { formatDateTime, formatQty } from '@/lib/verktyg/format';
import { exportToCsv } from '@/lib/csv';
import { DEFAULT_CATEGORIES, type Consumable } from '@/lib/verktyg/types';
import {
  Card, ErrorText, Field, Flash, GhostButton, Modal, PrimaryButton, ProjectTag, inputCls, useLookups,
} from '@/components/verktyg/ui';
import { EmptyRegister } from '@/components/verktyg/tables';
import { ConsumablePicker, lowStock, type Picked } from '@/components/verktyg/consumables';

type Tab = 'lager' | 'projekt' | 'historik';
type Period = '30' | 'manad' | 'forra' | 'ar' | 'allt';

const PERIODS: { id: Period; label: string }[] = [
  { id: '30', label: 'Senaste 30 dagarna' },
  { id: 'manad', label: 'Denna månad' },
  { id: 'forra', label: 'Förra månaden' },
  { id: 'ar', label: 'I år' },
  { id: 'allt', label: 'Allt' },
];

function periodRange(p: Period): [number, number] {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (p) {
    case '30': return [Date.now() - 30 * 86_400_000, Infinity];
    case 'manad': return [new Date(y, m, 1).getTime(), Infinity];
    case 'forra': return [new Date(y, m - 1, 1).getTime(), new Date(y, m, 1).getTime()];
    case 'ar': return [new Date(y, 0, 1).getTime(), Infinity];
    case 'allt': return [0, Infinity];
  }
}

export default function ForbrukningPage() {
  const { consumables } = useVerktyg();
  const manage = useCan('lager');
  const canSettings = useCan('installningar');
  const [tab, setTab] = useState<Tab>('lager');
  const [editing, setEditing] = useState<Consumable | 'new' | null>(null);
  const [stockFor, setStockFor] = useState<{ c: Consumable; mode: 'add' | 'set' } | null>(null);
  const [taking, setTaking] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  return (
    <>
      <Header
        title="Förbrukning"
        subtitle="Sågblad, borrar, kapskivor och annat som inte kommer tillbaka"
        actions={
          <>
            {consumables.length > 0 && (
              <button onClick={() => setTaking(true)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-[12.5px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer">
                <Minus className="w-3.5 h-3.5" /> Ta ut
              </button>
            )}
            {manage && (
              <button onClick={() => setEditing('new')} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-[12.5px] font-semibold hover:bg-blue-700 whitespace-nowrap cursor-pointer">
                <Plus className="w-3.5 h-3.5" /> Ny artikel
              </button>
            )}
          </>
        }
      />
      <main className="flex-1 overflow-y-auto bg-slate-50/60">
        <div className="p-3 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {([['lager', 'Lager'], ['projekt', 'Per projekt'], ['historik', 'Historik']] as const).map(([id, label]) => (
              <button key={id} onClick={() => setTab(id)} className={`px-3 py-1.5 rounded-full text-[12.5px] font-medium cursor-pointer ${tab === id ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                {label}
              </button>
            ))}
            {canSettings && (
              <Link href="/settings?tab=verktyg" className="ml-auto inline-flex items-center gap-1.5 text-[12.5px] font-medium text-slate-500 hover:text-slate-800">
                <Bell className="w-3.5 h-3.5" /> Vem får beställningsnotisen?
              </Link>
            )}
          </div>
          <Flash>{flash}</Flash>

          {consumables.length === 0 ? (
            <EmptyRegister
              title="Inga förbrukningsartiklar än"
              text="Lägg upp till exempel sågblad till sabelsågen med ett lagersaldo och en beställningsgräns. När saldot når gränsen kommer en notis."
              action={manage ? <PrimaryButton onClick={() => setEditing('new')}><Plus className="w-4 h-4" /> Ny artikel</PrimaryButton> : undefined}
            />
          ) : tab === 'lager' ? (
            <StockTable manage={manage} onEdit={setEditing} onStock={(c, mode) => setStockFor({ c, mode })} />
          ) : tab === 'projekt' ? <PerProject /> : <MovementLog />}
        </div>
      </main>
      {editing && <ConsumableForm item={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {stockFor && <StockModal item={stockFor.c} mode={stockFor.mode} onClose={() => setStockFor(null)} onDone={setFlash} />}
      {taking && <TakeModal onClose={() => setTaking(false)} onDone={setFlash} />}
    </>
  );
}

function StockTable({ manage, onEdit, onStock }: { manage: boolean; onEdit: (c: Consumable) => void; onStock: (c: Consumable, mode: 'add' | 'set') => void }) {
  const consumables = useVerktyg((s) => s.consumables);
  const rows = [...consumables].sort((a, b) => Number(lowStock(b)) - Number(lowStock(a)) || a.name.localeCompare(b.name, 'sv'));
  return (
    <Card>
      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-100">
              <th className="px-5 py-2.5">Artikel</th>
              <th className="px-3 py-2.5 text-right">I lager</th>
              <th className="px-3 py-2.5 text-right">Beställ vid</th>
              <th className="px-3 py-2.5">Föreslås till</th>
              <th className="px-5 py-2.5"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {rows.map((c) => {
              const low = lowStock(c);
              return (
                <tr key={c.id} className={low ? 'bg-amber-50/40' : ''}>
                  <td className="px-5 py-3">
                    <span className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center shrink-0"><Package className="w-4 h-4" /></span>
                      <span className="min-w-0">
                        <span className="block font-medium text-slate-900">{c.name}</span>
                        <span className="block text-[11.5px] text-slate-400">{[c.articleNumber, c.supplier].filter(Boolean).join(' · ') || '–'}</span>
                      </span>
                    </span>
                  </td>
                  <td className={`px-3 py-3 text-right tabular-nums whitespace-nowrap font-semibold ${c.stock <= 0 ? 'text-red-600' : low ? 'text-amber-700' : 'text-slate-900'}`}>
                    {formatQty(c.stock)} {c.unit}
                    {low && <span className="block text-[11px] font-medium">Dags att beställa</span>}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-500 whitespace-nowrap">{c.reorderLevel ? `${formatQty(c.reorderLevel)} ${c.unit}` : '–'}</td>
                  <td className="px-3 py-3 text-slate-500">{c.categories.join(', ') || '–'}</td>
                  <td className="px-5 py-3">
                    {manage && (
                      <span className="flex justify-end gap-1.5">
                        <button onClick={() => onStock(c, 'add')} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-[12px] font-semibold hover:bg-blue-700 whitespace-nowrap cursor-pointer"><PackagePlus className="w-3.5 h-3.5" /> Fyll på</button>
                        <button onClick={() => onStock(c, 'set')} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-[12px] font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap cursor-pointer" title="Räkna lagret och ange rätt saldo"><ClipboardCheck className="w-3.5 h-3.5" /> Inventera</button>
                        <button onClick={() => onEdit(c)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer" aria-label={`Redigera ${c.name}`}><Pencil className="w-3.5 h-3.5" /></button>
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function PerProject() {
  const { movements, consumables } = useVerktyg();
  const lk = useLookups();
  const [period, setPeriod] = useState<Period>('30');
  const byId = useMemo(() => new Map(consumables.map((c) => [c.id, c])), [consumables]);

  const groups = useMemo(() => {
    const [from, to] = periodRange(period);
    const map = new Map<string, Map<string, number>>();
    for (const m of movements) {
      if (m.type !== 'uttag' || m.ts < from || m.ts >= to) continue;
      const key = m.projectId ?? '';
      const inner = map.get(key) ?? new Map<string, number>();
      inner.set(m.consumableId, (inner.get(m.consumableId) ?? 0) - m.delta);
      map.set(key, inner);
    }
    return Array.from(map.entries())
      .map(([projectId, items]) => ({ project: lk.project.get(projectId), projectId, items: Array.from(items.entries()) }))
      .sort((a, b) => (a.project?.code ?? 'ö').localeCompare(b.project?.code ?? 'ö', 'sv', { numeric: true }));
  }, [movements, period, lk]);

  const name = (id: string) => byId.get(id)?.name ?? 'Borttagen artikel';
  const unit = (id: string) => byId.get(id)?.unit ?? 'st';

  const exportCsv = () => exportToCsv(`forbrukning-per-projekt-${new Date().toISOString().slice(0, 10)}.csv`,
    groups.flatMap((g) => g.items.map(([id, qty]) => ({
      Projekt: g.project?.code ?? 'Utan projekt',
      Projektnamn: g.project?.name ?? '',
      Artikel: name(id),
      Artikelnummer: byId.get(id)?.articleNumber ?? '',
      Antal: qty,
      Enhet: unit(id),
    }))));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <select value={period} onChange={(e) => setPeriod(e.target.value as Period)} aria-label="Period" className="px-3 py-2 text-[13px] bg-white border border-slate-200 rounded-lg">
          {PERIODS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
        <GhostButton onClick={exportCsv} disabled={!groups.length}><Download className="w-3.5 h-3.5" /> Exportera för fakturering</GhostButton>
      </div>
      {groups.length === 0 ? (
        <Card className="p-10 text-center text-[13px] text-slate-400">Inga uttag under perioden.</Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {groups.map((g) => (
            <Card key={g.projectId || 'none'}>
              <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-slate-100">
                {g.project ? <ProjectTag project={g.project} className="px-2 py-1" /> : null}
                <p className="text-[14px] font-semibold text-slate-900 truncate">{g.project ? g.project.name || g.project.code : 'Utan projekt'}</p>
              </div>
              <ul className="divide-y divide-slate-50">
                {g.items.sort((a, b) => b[1] - a[1]).map(([id, qty]) => (
                  <li key={id} className="flex items-center justify-between px-5 py-2.5 text-[13px]">
                    <span className="text-slate-700">{name(id)}</span>
                    <span className="font-semibold tabular-nums text-slate-900">{formatQty(qty)} {unit(id)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function MovementLog() {
  const { movements, consumables, accounts } = useVerktyg();
  const lk = useLookups();
  const [limit, setLimit] = useState(100);
  const byId = new Map(consumables.map((c) => [c.id, c]));
  const label = { uttag: 'Uttag', pafyllning: 'Påfyllning', justering: 'Inventering' };
  return (
    <Card>
      {movements.length === 0 ? <p className="px-5 py-10 text-center text-[13px] text-slate-400">Ingen historik än.</p> : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                  <th className="px-5 py-2.5">När</th><th className="px-3 py-2.5">Artikel</th><th className="px-3 py-2.5 text-right">Antal</th>
                  <th className="px-3 py-2.5">Vem</th><th className="px-3 py-2.5">Projekt</th><th className="px-5 py-2.5">Anteckning</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {movements.slice(0, limit).map((m) => {
                  const c = byId.get(m.consumableId);
                  return (
                    <tr key={m.id}>
                      <td className="px-5 py-2.5 text-slate-500 whitespace-nowrap">{formatDateTime(m.ts)}</td>
                      <td className="px-3 py-2.5"><span className="text-slate-900 font-medium">{c?.name ?? 'Borttagen artikel'}</span> <span className="text-slate-400 text-[11.5px]">{label[m.type]}</span></td>
                      <td className={`px-3 py-2.5 text-right tabular-nums font-semibold whitespace-nowrap ${m.delta < 0 ? 'text-slate-900' : 'text-emerald-700'}`}>{m.delta > 0 ? '+' : ''}{formatQty(m.delta)} {c?.unit ?? ''}</td>
                      <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">{lk.person.get(m.personId ?? '')?.name ?? (m.byUserId ? accounts[m.byUserId] : '') ?? '–'}</td>
                      <td className="px-3 py-2.5">{m.projectId ? <ProjectTag project={lk.project.get(m.projectId)} /> : <span className="text-slate-300">–</span>}</td>
                      <td className="px-5 py-2.5 text-slate-500">{m.note ?? ''}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {movements.length > limit && (
            <button onClick={() => setLimit(limit + 100)} className="w-full py-3 border-t border-slate-100 text-[13px] font-medium text-slate-600 hover:bg-slate-50 cursor-pointer">Visa fler</button>
          )}
        </>
      )}
    </Card>
  );
}

function ConsumableForm({ item, onClose }: { item?: Consumable; onClose: () => void }) {
  const { saveConsumable, archiveConsumable, tools } = useVerktyg();
  const [name, setName] = useState(item?.name ?? '');
  const [articleNumber, setArticleNumber] = useState(item?.articleNumber ?? '');
  const [unit, setUnit] = useState(item?.unit ?? 'st');
  const [reorder, setReorder] = useState(item ? String(item.reorderLevel || '') : '');
  const [stock, setStock] = useState('');
  const [supplier, setSupplier] = useState(item?.supplier ?? '');
  const [cats, setCats] = useState<string[]>(item?.categories ?? []);
  const [catInput, setCatInput] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const allCats = Array.from(new Set([...tools.map((t) => t.category).filter(Boolean), ...DEFAULT_CATEGORIES])).sort((a, b) => a.localeCompare(b, 'sv'));

  const addCat = () => {
    const v = catInput.trim();
    if (v && !cats.some((c) => c.toLowerCase() === v.toLowerCase())) setCats([...cats, v]);
    setCatInput('');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setError('Ge artikeln ett namn.'); return; }
    setBusy(true);
    const res = await saveConsumable({
      id: item?.id, name, articleNumber, unit, supplier,
      reorderLevel: Number(reorder.replace(',', '.')) || 0,
      categories: catInput.trim() ? [...cats, catInput.trim()] : cats,
    }, item ? undefined : Number(stock.replace(',', '.')) || 0);
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    onClose();
  };

  return (
    <Modal title={item ? `Redigera ${item.name}` : 'Ny förbrukningsartikel'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Namn *"><input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="t.ex. Sågblad sabelsåg 300 mm" maxLength={120} autoFocus={!item} /></Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Artikelnummer"><input value={articleNumber} onChange={(e) => setArticleNumber(e.target.value)} className={inputCls} maxLength={60} /></Field>
          <Field label="Enhet"><input value={unit} onChange={(e) => setUnit(e.target.value)} className={inputCls} maxLength={12} list="enheter" /><datalist id="enheter"><option value="st" /><option value="förp" /><option value="m" /><option value="l" /></datalist></Field>
          <Field label="Leverantör"><input value={supplier} onChange={(e) => setSupplier(e.target.value)} className={inputCls} maxLength={80} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {!item && <Field label="I lager nu"><input value={stock} onChange={(e) => setStock(e.target.value)} inputMode="decimal" className={inputCls} placeholder="t.ex. 100" /></Field>}
          <Field label="Beställ vid" hint="Notis när saldot når hit. 0 = ingen notis.">
            <input value={reorder} onChange={(e) => setReorder(e.target.value)} inputMode="decimal" className={inputCls} placeholder="t.ex. 10" />
          </Field>
        </div>
        <Field label="Föreslå vid uttag av" hint="Verktygskategorier. Tar någon ut en sabelsåg föreslås sågbladen direkt.">
          <div className="flex flex-wrap gap-1.5 mb-1.5">
            {cats.map((c) => (
              <button type="button" key={c} onClick={() => setCats(cats.filter((x) => x !== c))} className="px-2 py-1 rounded-md bg-slate-100 text-[12px] text-slate-700 cursor-pointer" title="Ta bort">
                {c} ×
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input value={catInput} onChange={(e) => setCatInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCat(); } }} list="forbrukning-kategorier" className={inputCls} placeholder="t.ex. Sabelsåg" />
            <datalist id="forbrukning-kategorier">{allCats.map((c) => <option key={c} value={c} />)}</datalist>
            <GhostButton type="button" onClick={addCat}>Lägg till</GhostButton>
          </div>
        </Field>
        <ErrorText>{error}</ErrorText>
        <div className="flex flex-wrap gap-2 pt-1">
          <PrimaryButton type="submit" disabled={busy}>{busy ? 'Sparar…' : item ? 'Spara' : 'Lägg till'}</PrimaryButton>
          <GhostButton type="button" onClick={onClose}>Avbryt</GhostButton>
          {item && (
            <button type="button" onClick={async () => { const r = await archiveConsumable(item.id); if (r.ok) onClose(); else setError(r.error); }} className="ml-auto text-[12.5px] text-slate-500 hover:text-red-600 cursor-pointer">
              Ta bort artikeln
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}

function StockModal({ item, mode, onClose, onDone }: { item: Consumable; mode: 'add' | 'set'; onClose: () => void; onDone: (msg: string) => void }) {
  const setStock = useVerktyg((s) => s.setStock);
  const [qty, setQty] = useState(mode === 'set' ? String(item.stock) : '');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const n = Number(qty.replace(',', '.'));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(n) || n < 0 || (mode === 'add' && n === 0)) { setError('Ange ett antal.'); return; }
    setBusy(true);
    const res = await setStock(item.id, n, mode, note || (mode === 'add' ? 'Leverans' : 'Inventering'));
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    onDone(mode === 'add' ? `${formatQty(n)} ${item.unit} ${item.name} påfyllt. Nytt saldo ${formatQty(item.stock + n)} ${item.unit}.` : `Saldot för ${item.name} är nu ${formatQty(n)} ${item.unit}.`);
    onClose();
  };

  return (
    <Modal title={mode === 'add' ? `Fyll på ${item.name}` : `Inventera ${item.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <p className="text-[13px] text-slate-600">I lager nu: <b>{formatQty(item.stock)} {item.unit}</b></p>
        <Field label={mode === 'add' ? 'Antal som kom in' : 'Rätt saldo efter räkning'}>
          <input value={qty} onChange={(e) => setQty(e.target.value)} inputMode="decimal" className={`${inputCls} text-[15px] font-semibold`} autoFocus />
        </Field>
        <Field label="Anteckning (valfritt)"><input value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} placeholder={mode === 'add' ? 't.ex. Leverans från Ahlsell' : ''} maxLength={500} /></Field>
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-2">
          <PrimaryButton type="submit" disabled={busy}>{busy ? 'Sparar…' : mode === 'add' ? 'Fyll på' : 'Spara saldo'}</PrimaryButton>
          <GhostButton type="button" onClick={onClose}>Avbryt</GhostButton>
        </div>
      </form>
    </Modal>
  );
}

function TakeModal({ onClose, onDone }: { onClose: () => void; onDone: (msg: string) => void }) {
  const { people, projects, takeConsumables } = useVerktyg();
  const forOthers = useCan('disk');
  const me = useMe();
  const [picked, setPicked] = useState<Picked>([]);
  // A technician takes for themselves; the store room registers for anyone.
  const [personId, setPersonId] = useState(forOthers ? '' : me?.id ?? '');
  const [projectId, setProjectId] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    const res = await takeConsumables(picked, personId || null, projectId || null, note);
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    onDone('Uttaget är registrerat.');
    onClose();
  };

  return (
    <Modal title="Ta ut förbrukning" onClose={onClose} wide>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Vem">
            {forOthers ? (
              <select value={personId} onChange={(e) => setPersonId(e.target.value)} className={inputCls}>
                <option value="">Välj person</option>
                {people.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            ) : (
              <p className={`${inputCls} bg-slate-50 text-slate-700`}>{me ? `${me.name} (du)` : 'Kontot är inte kopplat'}</p>
            )}
          </Field>
          <Field label="Projekt">
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={inputCls}>
              <option value="">Inget projekt</option>
              {projects.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.code}{p.name ? ` – ${p.name}` : ''}</option>)}
            </select>
          </Field>
        </div>
        <ConsumablePicker value={picked} onChange={setPicked} showAll />
        <Field label="Anteckning (valfritt)"><input value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} maxLength={500} /></Field>
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-2">
          <PrimaryButton onClick={submit} disabled={busy || picked.length === 0 || !personId}>{busy ? 'Sparar…' : 'Registrera uttag'}</PrimaryButton>
          <GhostButton onClick={onClose}>Avbryt</GhostButton>
        </div>
      </div>
    </Modal>
  );
}
