'use client';

import { useMemo, useState } from 'react';
import { Archive } from 'lucide-react';
import { useVerktyg } from '@/lib/verktyg/store';
import { normalizeNumber } from '@/lib/verktyg/format';
import { DEFAULT_CATEGORIES, type Tool } from '@/lib/verktyg/types';
import { ErrorText, Field, GhostButton, Modal, PrimaryButton, inputCls } from './ui';

/** Next free number when the register uses plain numbers ("1042" → "1043"), else empty. */
function suggestNumber(tools: Tool[]): string {
  let max = 0;
  let width = 0;
  for (const t of tools) {
    if (/^\d+$/.test(t.number.trim())) {
      const n = Number(t.number);
      if (n > max) { max = n; width = t.number.trim().length; }
    }
  }
  return max ? String(max + 1).padStart(width, '0') : '';
}

export function ToolForm({ tool, onClose, onSaved }: { tool?: Tool; onClose: () => void; onSaved?: (t: Tool) => void }) {
  const { tools, locations, saveTool, archiveTool } = useVerktyg();
  const [form, setForm] = useState(() => ({
    number: tool?.number ?? suggestNumber(tools),
    name: tool?.name ?? '',
    category: tool?.category ?? '',
    brand: tool?.brand ?? '',
    model: tool?.model ?? '',
    serial: tool?.serial ?? '',
    purchasePrice: tool?.purchasePrice ? String(tool.purchasePrice) : '',
    purchaseDate: tool?.purchaseDate ?? '',
    homeLocationId: tool?.homeLocationId ?? locations.find((l) => l.kind === 'forrad' && l.active)?.id ?? '',
    notes: tool?.notes ?? '',
  }));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);

  const categories = useMemo(
    () => Array.from(new Set([...tools.map((t) => t.category).filter(Boolean), ...DEFAULT_CATEGORIES])).sort((a, b) => a.localeCompare(b, 'sv')),
    [tools],
  );
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const duplicate = form.number.trim() && tools.some((t) => t.id !== tool?.id && normalizeNumber(t.number) === normalizeNumber(form.number));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.number.trim() || !form.name.trim()) { setError('Nummer och namn behövs.'); return; }
    if (duplicate) { setError('Det finns redan ett verktyg med det numret.'); return; }
    setBusy(true);
    setError('');
    const res = await saveTool({
      id: tool?.id,
      number: form.number,
      name: form.name,
      category: form.category,
      brand: form.brand,
      model: form.model,
      serial: form.serial,
      purchasePrice: Number(form.purchasePrice.replace(/\s/g, '').replace(',', '.')) || 0,
      purchaseDate: form.purchaseDate || null,
      homeLocationId: form.homeLocationId || null,
      notes: form.notes,
    });
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    onSaved?.(res.data);
    onClose();
  };

  return (
    <Modal title={tool ? `Redigera ${tool.number}` : 'Nytt verktyg'} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label="Internnummer *" hint={tool ? 'QR-etiketten fortsätter att fungera om du ändrar numret.' : 'Numret som står på etiketten.'}>
            <input value={form.number} onChange={set('number')} className={`${inputCls} font-semibold`} autoFocus={!tool} maxLength={40} />
          </Field>
          <Field label="Namn *" className="sm:col-span-2">
            <input value={form.name} onChange={set('name')} className={inputCls} placeholder="t.ex. Hilti TE 3000-AVR" maxLength={120} />
          </Field>
          <Field label="Kategori" hint="Styr ikonen och vilka förbrukningsartiklar som föreslås.">
            <input value={form.category} onChange={set('category')} list="verktyg-kategorier" className={inputCls} maxLength={60} />
            <datalist id="verktyg-kategorier">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          </Field>
          <Field label="Märke"><input value={form.brand} onChange={set('brand')} className={inputCls} maxLength={60} /></Field>
          <Field label="Modell"><input value={form.model} onChange={set('model')} className={inputCls} maxLength={60} /></Field>
          <Field label="Serienummer"><input value={form.serial} onChange={set('serial')} className={inputCls} maxLength={80} /></Field>
          <Field label="Inköpspris (kr)"><input value={form.purchasePrice} onChange={set('purchasePrice')} inputMode="decimal" className={inputCls} /></Field>
          <Field label="Inköpsdatum"><input type="date" value={form.purchaseDate} onChange={set('purchaseDate')} className={inputCls} /></Field>
          <Field label="Hör hemma i" hint="Dit verktyget går tillbaka vid retur." className="sm:col-span-3">
            <select value={form.homeLocationId} onChange={set('homeLocationId')} className={inputCls}>
              <option value="">Inget valt</option>
              {locations.filter((l) => l.active).map((l) => <option key={l.id} value={l.id}>{l.kind === 'bil' ? `Servicebil: ${l.name}` : l.name}</option>)}
            </select>
          </Field>
          <Field label="Anteckning om verktyget" className="sm:col-span-3">
            <textarea value={form.notes} onChange={set('notes')} rows={2} className={inputCls} maxLength={1000} />
          </Field>
        </div>
        {duplicate && <ErrorText>Det finns redan ett verktyg med numret {form.number.trim()}.</ErrorText>}
        <ErrorText>{error}</ErrorText>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <PrimaryButton type="submit" disabled={busy}>{busy ? 'Sparar…' : tool ? 'Spara' : 'Lägg till'}</PrimaryButton>
          <GhostButton type="button" onClick={onClose}>Avbryt</GhostButton>
          {tool && (
            confirmArchive ? (
              <span className="ml-auto flex items-center gap-2 text-[12.5px] text-slate-600">
                Ta bort ur registret? Historiken sparas.
                <button
                  type="button"
                  onClick={async () => {
                    setBusy(true);
                    const res = await archiveTool(tool.id);
                    setBusy(false);
                    if (res.ok) onClose(); else setError(res.error);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-semibold cursor-pointer"
                >
                  Ta bort
                </button>
                <button type="button" onClick={() => setConfirmArchive(false)} className="px-2 py-1.5 cursor-pointer">Nej</button>
              </span>
            ) : (
              <button type="button" onClick={() => setConfirmArchive(true)} className="ml-auto inline-flex items-center gap-1.5 text-[12.5px] text-slate-500 hover:text-red-600 cursor-pointer">
                <Archive className="w-3.5 h-3.5" /> Ta bort ur registret
              </button>
            )
          )}
        </div>
      </form>
    </Modal>
  );
}
