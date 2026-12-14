'use client';

import { useMemo, useState } from 'react';
import { Minus, Plus, Search, Package } from 'lucide-react';
import { useVerktyg } from '@/lib/verktyg/store';
import { formatQty } from '@/lib/verktyg/format';
import type { Consumable } from '@/lib/verktyg/types';

export type Picked = { id: string; quantity: number }[];

/** Consumables that belong with a tool category, e.g. saw blades for a reciprocating saw. */
export function suggestedFor(consumables: Consumable[], category: string | string[] | null | undefined): Consumable[] {
  const cats = (Array.isArray(category) ? category : [category ?? '']).map((c) => c.trim().toLowerCase()).filter(Boolean);
  if (!cats.length) return [];
  return consumables.filter((c) => c.categories.some((x) => cats.includes(x.trim().toLowerCase())));
}

export function lowStock(c: Consumable) {
  return c.reorderLevel > 0 && c.stock <= c.reorderLevel;
}

/**
 * Quantity steppers for consumables taken along with a registration. Shows the articles that
 * belong with the tool first; any other article can be searched for and added.
 */
export function ConsumablePicker({
  value,
  onChange,
  category,
  big = false,
  showAll = false,
}: {
  value: Picked;
  onChange: (v: Picked) => void;
  category?: string | string[] | null;
  big?: boolean;
  /** List every article at once (the stand-alone withdrawal page). */
  showAll?: boolean;
}) {
  const consumables = useVerktyg((s) => s.consumables);
  const [q, setQ] = useState('');
  const [extra, setExtra] = useState<string[]>([]);

  const catKey = Array.isArray(category) ? category.join('|') : category ?? '';
  // catKey stands for category (an array prop would change identity on every render).
  const suggested = useMemo(() => suggestedFor(consumables, catKey.split('|')), [consumables, catKey]);
  const shown = useMemo(() => {
    if (showAll) return [...consumables].sort((a, b) => a.name.localeCompare(b.name, 'sv'));
    const ids = new Set([...suggested.map((c) => c.id), ...extra, ...value.map((v) => v.id)]);
    return consumables.filter((c) => ids.has(c.id));
  }, [consumables, suggested, extra, value, showAll]);

  const term = q.trim().toLowerCase();
  const results = !showAll && term.length >= 1
    ? consumables.filter((c) => !shown.some((s) => s.id === c.id) && [c.name, c.articleNumber].some((v) => v.toLowerCase().includes(term))).slice(0, 6)
    : [];
  const filtered = showAll && term ? shown.filter((c) => [c.name, c.articleNumber].some((v) => v.toLowerCase().includes(term))) : shown;

  const qty = (id: string) => value.find((v) => v.id === id)?.quantity ?? 0;
  const setQty = (id: string, n: number) => {
    const clean = Math.max(0, Math.min(100000, Math.round(n * 100) / 100));
    const rest = value.filter((v) => v.id !== id);
    onChange(clean > 0 ? [...rest, { id, quantity: clean }] : rest);
  };

  if (consumables.length === 0) {
    return <p className="text-[13px] text-slate-500">Inga förbrukningsartiklar finns i registret än.</p>;
  }

  const btn = big ? 'w-11 h-11' : 'w-8 h-8';
  return (
    <div className="space-y-2">
      {(showAll || consumables.length > shown.length) && (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={showAll ? 'Sök artikel' : 'Lägg till annan artikel, t.ex. kapskiva'}
            aria-label="Sök förbrukningsartikel"
            className={`w-full pl-9 pr-3 rounded-xl bg-white border border-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 ${big ? 'h-12 text-[15px]' : 'h-9 text-[13px]'}`}
          />
          {results.length > 0 && (
            <ul className="absolute z-20 left-0 right-0 mt-1 rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden">
              {results.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => { setExtra((x) => [...x, c.id]); setQty(c.id, 1); setQ(''); }}
                    className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-slate-50 cursor-pointer"
                  >
                    <span className="text-[13.5px] font-medium text-slate-900">{c.name}</span>
                    <span className="text-[12px] text-slate-400 tabular-nums">{formatQty(c.stock)} {c.unit} i lager</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {filtered.length > 0 && (
        <ul className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
          {filtered.map((c) => {
            const n = qty(c.id);
            const low = lowStock(c);
            return (
              <li key={c.id} className={`flex items-center gap-3 ${big ? 'px-3.5 py-3' : 'px-3 py-2'}`}>
                <Package className="w-4 h-4 text-slate-400 shrink-0" aria-hidden />
                <span className="flex-1 min-w-0">
                  <span className={`block font-semibold text-slate-900 truncate ${big ? 'text-[15px]' : 'text-[13px]'}`}>{c.name}</span>
                  <span className={`block text-[11.5px] tabular-nums ${low ? 'text-amber-700' : 'text-slate-400'}`}>
                    {formatQty(c.stock)} {c.unit} i lager{low ? ' · snart slut' : ''}
                  </span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  <button type="button" onClick={() => setQty(c.id, n - 1)} disabled={n === 0} className={`${btn} rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 disabled:opacity-40 cursor-pointer`} aria-label={`Ett mindre ${c.name}`}>
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    value={n || ''}
                    onChange={(e) => setQty(c.id, Number(e.target.value.replace(',', '.')) || 0)}
                    inputMode="decimal"
                    placeholder="0"
                    aria-label={`Antal ${c.name}`}
                    className={`${big ? 'w-14 h-11 text-[16px]' : 'w-12 h-8 text-[13px]'} text-center font-semibold tabular-nums rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30`}
                  />
                  <button type="button" onClick={() => setQty(c.id, n + 1)} className={`${btn} rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 cursor-pointer`} aria-label={`Ett till ${c.name}`}>
                    <Plus className="w-4 h-4" />
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {showAll && filtered.length === 0 && term && <p className="text-[13px] text-slate-500">Ingen artikel matchar.</p>}
    </div>
  );
}
