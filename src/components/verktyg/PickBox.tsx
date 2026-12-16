'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface PickOption {
  id: string;
  title: string;
  sub?: string;
  /** Shown before the title, e.g. an avatar or a project number. */
  lead?: ReactNode;
  /** Also searched but not shown as text, e.g. a project number or an e-mail address. */
  keywords?: string[];
}

const norm = (s: string) => s.toLocaleLowerCase('sv').trim();

/** The options that contain every word of the search, those that start with it first. */
export function rankOptions(options: PickOption[], q: string): PickOption[] {
  const term = norm(q);
  if (!term) return options;
  const words = term.split(/\s+/);
  const hits: { o: PickOption; i: number; score: number }[] = [];
  options.forEach((o, i) => {
    const fields = [o.title, o.sub ?? '', ...(o.keywords ?? [])].map(norm).filter(Boolean);
    const all = fields.join(' ');
    if (!words.every((w) => all.includes(w))) return;
    const score = fields.some((f) => f.startsWith(term)) ? 3
      : fields.some((f) => f.split(/[\s@.-]+/).some((part) => part.startsWith(words[0]))) ? 2
      : 1;
    hits.push({ o, i, score });
  });
  return hits.sort((a, b) => b.score - a.score || a.i - b.i).map((h) => h.o);
}

/**
 * Choose one of a list (a person, a project): click to see all of them, or type to search.
 * Once chosen it shows the choice, and a click opens the list again to change it.
 */
export function PickBox({ options, value, onChange, placeholder, label, noun }: {
  options: PickOption[];
  value: string | null;
  onChange: (id: string) => void;
  placeholder: string;
  /** Accessible name of the field, e.g. "Vem hämtar". */
  label: string;
  /** What one option is called, and several, e.g. ['person', 'personer']. */
  noun: [string, string];
}) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  /** Row chosen with the arrow keys; -1 until the user moves. */
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const chosen = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const listId = useId();

  const selected = options.find((o) => o.id === value) ?? null;
  const term = q.trim();
  const rows = rankOptions(options, term);
  // While searching, Enter takes the best match, so it is the one highlighted.
  const current = active >= 0 && active < rows.length ? active : term && rows.length ? 0 : -1;

  const close = () => { setOpen(false); setQ(''); setActive(-1); };

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (box.current?.contains(e.target as Node)) return;
      setOpen(false);
      setQ('');
      setActive(-1);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const openList = () => {
    setOpen(true);
    requestAnimationFrame(() => input.current?.focus());
  };

  const pick = (o: PickOption) => {
    onChange(o.id);
    close();
    requestAnimationFrame(() => chosen.current?.focus());
  };

  const move = (step: number) => {
    if (!rows.length) return;
    const next = current < 0 ? (step > 0 ? 0 : rows.length - 1) : (current + step + rows.length) % rows.length;
    setActive(next);
    setOpen(true);
    requestAnimationFrame(() => document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' }));
  };

  return (
    <div ref={box} className="relative">
      {selected && !open ? (
        <button
          ref={chosen}
          type="button"
          onClick={openList}
          aria-haspopup="listbox"
          className="w-full flex items-center gap-3 min-h-[52px] rounded-xl border border-blue-200 bg-blue-50/60 px-3 py-2 text-left hover:border-blue-300 transition-colors cursor-pointer"
        >
          {selected.lead}
          <span className="flex-1 min-w-0">
            <span className="block text-[14px] font-semibold text-slate-900 truncate">{selected.title}</span>
            {selected.sub && <span className="block text-[12px] text-slate-500 truncate">{selected.sub}</span>}
          </span>
          <span className="shrink-0 inline-flex items-center gap-1 text-[12.5px] font-semibold text-blue-600">
            Byt <ChevronDown className="w-3.5 h-3.5" aria-hidden />
          </span>
        </button>
      ) : (
        <div className={`flex items-center gap-2.5 min-h-[52px] rounded-xl border bg-white px-3.5 transition-colors ${open ? 'border-blue-500 ring-1 ring-blue-500' : 'border-slate-200 hover:border-slate-300'}`}>
          <Search className="w-4 h-4 text-slate-400 shrink-0" aria-hidden />
          <input
            ref={input}
            value={q}
            onChange={(e) => { setQ(e.target.value); setActive(-1); setOpen(true); }}
            onClick={() => setOpen(true)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
              else if (e.key === 'Enter') {
                e.preventDefault();
                if (open && current >= 0 && rows[current]) pick(rows[current]);
                else setOpen(true);
              } else if (e.key === 'Escape') {
                if (open || q) { e.preventDefault(); close(); }
              } else if (e.key === 'Tab') close();
            }}
            placeholder={placeholder}
            role="combobox"
            aria-label={label}
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && current >= 0 ? `${listId}-${current}` : undefined}
            className="flex-1 min-w-0 py-3 text-[15px] bg-transparent placeholder:text-slate-400 focus:outline-none"
            autoComplete="off"
          />
          {q ? (
            <button
              type="button"
              onClick={() => { setQ(''); setActive(-1); input.current?.focus(); }}
              aria-label="Rensa sökningen"
              className="p-1 -m-1 rounded-md text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => (open ? close() : openList())}
              aria-label={open ? 'Stäng listan' : `Visa alla ${noun[1]}`}
              className="p-1 -m-1 rounded-md text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
          )}
        </div>
      )}

      {open && (
        <div className="absolute z-30 left-0 right-0 mt-1 rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden">
          <div className="flex items-center gap-3 px-3.5 py-2 border-b border-slate-100 text-[12px] text-slate-500">
            <span className="flex-1 min-w-0 truncate">
              {term
                ? rows.length ? `${rows.length} ${rows.length === 1 ? 'träff' : 'träffar'}` : 'Inga träffar'
                : `${options.length} ${options.length === 1 ? noun[0] : noun[1]}`}
            </span>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={close}
              className="shrink-0 font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Stäng
            </button>
          </div>
          {rows.length > 0 && (
            <ul id={listId} role="listbox" aria-label={label} className="max-h-[min(50vh,360px)] overflow-y-auto overscroll-contain py-1">
              {rows.map((o, i) => (
                <li
                  key={o.id}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === current}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(o)}
                  className={`flex items-center gap-3 px-3.5 py-2 cursor-pointer ${i === current ? 'bg-blue-50' : 'hover:bg-slate-50'}`}
                >
                  {o.lead}
                  <span className="flex-1 min-w-0">
                    <span className="block text-[13.5px] font-medium text-slate-900 truncate">{o.title}</span>
                    {o.sub && <span className="block text-[11.5px] text-slate-400 truncate">{o.sub}</span>}
                  </span>
                  {o.id === value && <Check className="w-4 h-4 text-blue-600 shrink-0" aria-label="Vald" />}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
