'use client';

import { useRef, useState } from 'react';
import { ScanLine } from 'lucide-react';
import { useVerktyg } from '@/lib/verktyg/store';
import { findTool, searchTools } from '@/lib/verktyg/format';
import type { Tool } from '@/lib/verktyg/types';
import { StatusBadge, ToolIcon } from './ui';

/**
 * Add a tool by scanning its label with a hand scanner (it types the QR address and Enter),
 * typing its number, or searching by name.
 */
export function ScanBox({ onAdd, prefer, placeholder = 'Skanna QR-koden eller skriv nummer eller namn' }: {
  onAdd: (t: Tool) => void;
  /** Sort matching tools with this test first, e.g. "in the store room" when handing out. */
  prefer?: (t: Tool) => boolean;
  placeholder?: string;
}) {
  const tools = useVerktyg((s) => s.tools);
  const [q, setQ] = useState('');
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const exact = findTool(tools, q);
  const suggestions = q.trim().length >= 1 && !exact
    ? searchTools(tools, q, 12).sort((a, b) => (prefer ? Number(prefer(b)) - Number(prefer(a)) : 0)).slice(0, 6)
    : [];

  const pick = (t: Tool) => {
    onAdd(t);
    setQ('');
    setError(null);
    input.current?.focus();
  };

  return (
    <div className="relative">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const tool = exact ?? (suggestions.length === 1 ? suggestions[0] : undefined);
          if (tool) pick(tool);
          else if (q.trim()) setError(`Hittar inget verktyg med nummer "${q.trim().slice(0, 40)}".`);
        }}
        className="flex items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-white px-3.5 py-3 focus-within:border-blue-500 focus-within:border-solid"
      >
        <ScanLine className="w-5 h-5 text-slate-400 shrink-0" aria-hidden />
        <input
          ref={input}
          value={q}
          onChange={(e) => { setQ(e.target.value); setError(null); }}
          placeholder={placeholder}
          aria-label="Skanna eller skriv verktygsnummer"
          className="flex-1 min-w-0 text-[15px] bg-transparent placeholder:text-slate-400 focus:outline-none"
          autoComplete="off"
        />
        <button type="submit" className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-[13px] font-semibold cursor-pointer">Lägg till</button>
      </form>
      {error && <p className="mt-1.5 text-[12.5px] text-red-600">{error}</p>}
      {suggestions.length > 0 && (
        <ul className="absolute z-20 left-0 right-0 mt-1 rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden">
          {suggestions.map((t) => (
            <li key={t.id}>
              <button type="button" onClick={() => pick(t)} className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-slate-50 cursor-pointer">
                <ToolIcon category={t.category} className="w-8 h-8" iconClass="w-4 h-4" />
                <span className="flex-1 min-w-0">
                  <span className="block text-[13.5px] font-medium text-slate-900 truncate">{t.name}</span>
                  <span className="block text-[11.5px] text-slate-400">{t.number}</span>
                </span>
                <StatusBadge tool={t} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
