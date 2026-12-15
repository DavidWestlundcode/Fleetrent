'use client';

import { Fragment, useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, ScanLine, X } from 'lucide-react';
import { useVerktyg } from '@/lib/verktyg/store';
import { compareNumbers, findTool, rankTools } from '@/lib/verktyg/format';
import type { Tool } from '@/lib/verktyg/types';
import { StatusBadge, ToolIcon, useLookups, whereText } from './ui';

/** More rows than this and the list asks for a search instead. */
const MAX_ROWS = 300;

/**
 * Add a tool by scanning its label with a hand scanner (it types the QR address and Enter),
 * typing its number, searching by name, or picking it from the list of every tool, which opens
 * from the button or when you click the field.
 */
export function ScanBox({ onAdd, prefer, marked, placeholder = 'Skanna QR-koden, sök på namn eller nummer' }: {
  onAdd: (t: Tool) => void;
  /** Sort matching tools with this test first, e.g. "in the store room" when handing out. */
  prefer?: (t: Tool) => boolean;
  /** A short label for tools that are already picked, e.g. "Tillagd". */
  marked?: (t: Tool) => string | null | false;
  placeholder?: string;
}) {
  const tools = useVerktyg((s) => s.tools);
  const lk = useLookups();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  /** Row chosen with the arrow keys; -1 until the user moves. */
  const [active, setActive] = useState(-1);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const listId = useId();

  const term = q.trim();
  const exact = findTool(tools, q);
  const preferFirst = (a: Tool, b: Tool) => (prefer ? Number(prefer(b)) - Number(prefer(a)) : 0);

  // With a search: one list, best match first. Without: every tool, grouped by category.
  let groups: { label: string | null; tools: Tool[] }[];
  if (term) {
    const ranked = rankTools(tools, term)
      .sort((a, b) => b.score - a.score || preferFirst(a.tool, b.tool) || compareNumbers(a.tool, b.tool))
      .map((x) => x.tool)
      .filter((t) => t !== exact);
    groups = [{ label: null, tools: exact ? [exact, ...ranked] : ranked }];
  } else {
    const byCategory = new Map<string, Tool[]>();
    for (const t of tools) {
      const key = t.category.trim() || 'Övrigt';
      byCategory.set(key, [...(byCategory.get(key) ?? []), t]);
    }
    groups = [...byCategory.entries()]
      .sort(([a], [b]) => (a === 'Övrigt' ? 1 : b === 'Övrigt' ? -1 : a.localeCompare(b, 'sv')))
      .map(([label, list]) => ({ label, tools: list.sort((a, b) => preferFirst(a, b) || compareNumbers(a, b)) }));
  }
  const shown = groups.reduce<typeof groups>((acc, g) => {
    const used = acc.reduce((n, x) => n + x.tools.length, 0);
    const part = g.tools.slice(0, Math.max(0, MAX_ROWS - used));
    return part.length ? [...acc, { ...g, tools: part }] : acc;
  }, []);
  const rows = shown.flatMap((g) => g.tools);
  const total = groups.reduce((n, g) => n + g.tools.length, 0);
  // A hand scanner types a whole address before Enter; don't flash "no match" while it does.
  const looksScanned = term.includes('/') || term.length > 30;

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  const pick = (t: Tool, { clear }: { clear: boolean }) => {
    onAdd(t);
    setError(null);
    if (clear) {
      setQ('');
      setActive(-1);
      setOpen(false);
    }
  };

  const move = (step: number) => {
    if (!rows.length) return;
    const next = active < 0 ? (step > 0 ? 0 : rows.length - 1) : (active + step + rows.length) % rows.length;
    setActive(next);
    setOpen(true);
    requestAnimationFrame(() => document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' }));
  };

  const submit = () => {
    if (open && active >= 0 && rows[active]) {
      pick(rows[active], { clear: false });
      return;
    }
    if (!term) {
      setOpen((o) => !o);
      return;
    }
    // A scan or a typed number: add it straight away and get ready for the next one.
    const tool = exact ?? (rows.length === 1 ? rows[0] : undefined);
    if (tool) pick(tool, { clear: true });
    else if (rows.length > 1) {
      setOpen(true);
      setError('Flera verktyg matchar. Välj i listan.');
    } else setError(`Hittar inget verktyg som matchar "${term.slice(0, 40)}".`);
  };

  const status = open && term
    ? rows.length === 0 ? (looksScanned ? '' : 'Inga träffar') : `${total} ${total === 1 ? 'träff' : 'träffar'}`
    : '';

  return (
    <div ref={box} className="relative">
      <form
        onSubmit={(e) => { e.preventDefault(); submit(); }}
        className="flex items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-white px-3.5 py-3 focus-within:border-blue-500 focus-within:border-solid"
      >
        <ScanLine className="w-5 h-5 text-slate-400 shrink-0" aria-hidden />
        <input
          ref={input}
          value={q}
          onChange={(e) => { setQ(e.target.value); setActive(-1); setError(null); setOpen(true); }}
          onClick={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
            else if (e.key === 'Escape') {
              if (open) { e.preventDefault(); setOpen(false); setActive(-1); }
              else if (q) { e.preventDefault(); setQ(''); setError(null); }
            }
          }}
          placeholder={placeholder}
          role="combobox"
          aria-label="Skanna, sök eller välj verktyg"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
          className="flex-1 min-w-0 text-[15px] bg-transparent placeholder:text-slate-400 focus:outline-none"
          autoComplete="off"
        />
        {q && (
          <button
            type="button"
            onClick={() => { setQ(''); setActive(-1); setError(null); input.current?.focus(); }}
            aria-label="Rensa sökningen"
            className="p-1 -m-1 rounded-md text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
        <button
          type="submit"
          aria-haspopup="listbox"
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-[13px] font-semibold cursor-pointer whitespace-nowrap"
        >
          Lägg till
          {!term && <ChevronDown className={`w-3.5 h-3.5 -mr-0.5 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />}
        </button>
      </form>
      {error && <p className="mt-1.5 text-[12.5px] text-red-600">{error}</p>}

      {open && (rows.length > 0 || status || tools.length === 0) && (
        <div className="absolute z-30 left-0 right-0 mt-1 rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden">
          <div className="flex items-center gap-3 px-3.5 py-2 border-b border-slate-100 text-[12px] text-slate-500">
            <span className="flex-1 min-w-0 truncate">
              {tools.length === 0 ? 'Det finns inga verktyg i registret än.'
                : term ? status
                : `${tools.length} verktyg · välj ett eller flera`}
            </span>
            <button
              type="button"
              onClick={() => { setOpen(false); setActive(-1); }}
              className="shrink-0 font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Stäng
            </button>
          </div>
          {rows.length > 0 && (
            <ul id={listId} role="listbox" aria-label="Verktyg" className="max-h-[min(60vh,420px)] overflow-y-auto overscroll-contain">
              {shown.map((g) => (
                <Fragment key={g.label ?? 'träffar'}>
                  {g.label && (
                    <li role="presentation" className="sticky top-0 z-10 px-3.5 py-1.5 bg-slate-50 border-y border-slate-100 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      {g.label} <span className="font-medium text-slate-400">{groups.find((x) => x.label === g.label)?.tools.length}</span>
                    </li>
                  )}
                  {g.tools.map((t) => {
                    const i = rows.indexOf(t);
                    const mark = marked?.(t);
                    const detail = t.status === 'ute' ? whereText(t, lk) : [t.brand, t.model].filter(Boolean).join(' ');
                    return (
                      <li
                        key={t.id}
                        id={`${listId}-${i}`}
                        role="option"
                        aria-selected={i === active}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => pick(t, { clear: false })}
                        className={`flex items-center gap-3 px-3.5 py-2.5 cursor-pointer ${i === active ? 'bg-blue-50' : mark ? 'bg-emerald-50/50 hover:bg-emerald-50' : 'hover:bg-slate-50'}`}
                      >
                        <ToolIcon category={t.category} className="w-8 h-8" iconClass="w-4 h-4" />
                        <span className="flex-1 min-w-0">
                          <span className="block text-[13.5px] font-medium text-slate-900 truncate">{t.name}</span>
                          <span className="block text-[11.5px] text-slate-400 truncate">
                            <span className="font-semibold text-slate-500">{t.number}</span>{detail && <> · {detail}</>}
                          </span>
                        </span>
                        {mark ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                            <Check className="w-3 h-3" aria-hidden /> {mark}
                          </span>
                        ) : <StatusBadge tool={t} />}
                      </li>
                    );
                  })}
                </Fragment>
              ))}
              {total > rows.length && (
                <li role="presentation" className="px-3.5 py-2.5 text-[12px] text-slate-500 border-t border-slate-100">
                  Visar {rows.length} av {total}. Sök för att hitta resten.
                </li>
              )}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
