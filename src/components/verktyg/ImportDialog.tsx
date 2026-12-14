'use client';

import { useMemo, useState } from 'react';
import { ClipboardPaste, Upload } from 'lucide-react';
import { useVerktyg } from '@/lib/verktyg/store';
import { normalizeNumber } from '@/lib/verktyg/format';
import { ErrorText, GhostButton, Modal, PrimaryButton } from './ui';

// Bulk import from Excel: copy the columns in Excel and paste here (tab separated), or pick a
// CSV file (comma or semicolon). The first row may be a header; known Swedish column names are
// recognised in any order. Without a header the order is Nummer, Namn, Kategori, Märke, Modell,
// Serienummer, Inköpspris, Inköpsdatum, Hör hemma i.

type Col = 'number' | 'name' | 'category' | 'brand' | 'model' | 'serial' | 'price' | 'date' | 'home';
const ORDER: Col[] = ['number', 'name', 'category', 'brand', 'model', 'serial', 'price', 'date', 'home'];
const HEADERS: Record<Col, string[]> = {
  number: ['nummer', 'internnummer', 'internnr', 'nr', 'id', 'verktygsnummer', 'inventarienummer'],
  name: ['namn', 'benämning', 'beskrivning', 'verktyg', 'maskin'],
  category: ['kategori', 'typ', 'grupp'],
  brand: ['märke', 'fabrikat', 'tillverkare'],
  model: ['modell'],
  serial: ['serienummer', 'serienr', 'serie'],
  price: ['inköpspris', 'pris', 'värde'],
  date: ['inköpsdatum', 'datum', 'inköpt'],
  home: ['hemvist', 'plats', 'bil', 'hörhemmai', 'förråd'],
};
const LABEL: Record<Col, string> = {
  number: 'Nummer', name: 'Namn', category: 'Kategori', brand: 'Märke', model: 'Modell',
  serial: 'Serienummer', price: 'Inköpspris', date: 'Inköpsdatum', home: 'Hör hemma i',
};

function splitLine(line: string, sep: string): string[] {
  if (sep === '\t') return line.split('\t').map((c) => c.trim());
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) { out.push(cur.trim()); cur = ''; }
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

function parse(text: string) {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return { cols: ORDER, rows: [] as string[][], header: false };
  const first = lines[0];
  const sep = first.includes('\t') ? '\t' : first.split(';').length > first.split(',').length ? ';' : ',';
  const cells = lines.map((l) => splitLine(l, sep));
  const head = cells[0].map((c) => c.toLowerCase().replace(/[\s.:]/g, ''));
  const mapped = head.map((h) => (Object.keys(HEADERS) as Col[]).find((k) => HEADERS[k].includes(h)) ?? null);
  const header = mapped.filter(Boolean).length >= 2;
  const cols = header ? mapped : ORDER;
  return { cols, rows: header ? cells.slice(1) : cells, header };
}

function toDate(v: string): string | null {
  const s = v.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (/^\d{4}$/.test(s)) return `${s}-01-01`;
  return null;
}

export function ImportDialog({ onClose }: { onClose: () => void }) {
  const { tools, locations, importTools } = useVerktyg();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<number | null>(null);

  const parsed = useMemo(() => {
    const { cols, rows, header } = parse(text);
    const existing = new Set(tools.map((t) => normalizeNumber(t.number)));
    const seen = new Set<string>();
    const items = rows.map((cells) => {
      const get = (c: Col) => { const i = cols.indexOf(c); return i >= 0 ? (cells[i] ?? '').trim() : ''; };
      const number = get('number');
      const name = get('name');
      const homeName = get('home').toLowerCase();
      const home = homeName ? locations.find((l) => l.active && l.name.toLowerCase() === homeName) : undefined;
      const key = normalizeNumber(number);
      let problem = '';
      if (!number) problem = 'Nummer saknas';
      else if (!name) problem = 'Namn saknas';
      else if (existing.has(key)) problem = 'Finns redan';
      else if (seen.has(key)) problem = 'Dubblett i listan';
      if (number) seen.add(key);
      return {
        problem,
        homeMissing: !!homeName && !home,
        row: {
          number,
          name,
          category: get('category'),
          brand: get('brand'),
          model: get('model'),
          serial: get('serial'),
          purchasePrice: Number(get('price').replace(/[^\d,.-]/g, '').replace(',', '.')) || 0,
          purchaseDate: toDate(get('date')),
          notes: '',
          homeLocationId: home?.id ?? null,
        },
      };
    });
    return { items, header, cols: cols.filter(Boolean) as Col[] };
  }, [text, tools, locations]);

  const ok = parsed.items.filter((i) => !i.problem);

  const readFile = async (file: File) => {
    if (/\.xlsx?$/i.test(file.name)) {
      setError('Excel-filer kan inte läsas direkt. Markera kolumnerna i Excel, kopiera och klistra in här.');
      return;
    }
    setError('');
    setText(await file.text());
  };

  const run = async () => {
    setBusy(true);
    setError('');
    const res = await importTools(ok.map((i) => i.row));
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    setDone(res.data);
  };

  if (done !== null) {
    return (
      <Modal title="Import klar" onClose={onClose}>
        <p className="text-[14px] text-slate-700"><b>{done}</b> verktyg lades in i registret. Skriv ut QR-etiketterna under QR-etiketter.</p>
        <div className="mt-4"><PrimaryButton onClick={onClose}>Stäng</PrimaryButton></div>
      </Modal>
    );
  }

  return (
    <Modal title="Importera verktyg från Excel" onClose={onClose} wide>
      <div className="space-y-4">
        <ol className="text-[13px] text-slate-600 space-y-1 list-decimal pl-5">
          <li>Markera raderna i Excel, gärna med rubrikraden: <b>Nummer, Namn, Kategori, Märke, Modell, Serienummer</b> (fler eller färre kolumner går bra).</li>
          <li>Kopiera (Ctrl+C) och klistra in (Ctrl+V) i rutan nedan. Det går också att välja en CSV-fil.</li>
        </ol>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={7}
          placeholder={'Nummer\tNamn\tKategori\n1001\tHilti TE 3000-AVR\tBilningshammare\n1002\tHusqvarna K 770\tKapmaskin'}
          className="w-full px-3 py-2 text-[12.5px] font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400"
          aria-label="Klistra in från Excel"
        />
        <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-slate-500">
          <ClipboardPaste className="w-4 h-4" aria-hidden />
          {parsed.items.length ? (
            <span>
              {parsed.items.length} rader · {parsed.header ? `kolumner: ${parsed.cols.map((c) => LABEL[c]).join(', ')}` : 'ingen rubrikrad, läses som Nummer, Namn, Kategori, Märke, Modell, Serienummer'}
            </span>
          ) : <span>Inget inklistrat än</span>}
          <label className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-medium cursor-pointer hover:bg-slate-50">
            <Upload className="w-3.5 h-3.5" /> Välj CSV-fil
            <input type="file" accept=".csv,.txt,.tsv,.xlsx,.xls" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void readFile(f); e.target.value = ''; }} />
          </label>
        </div>

        {parsed.items.length > 0 && (
          <div className="max-h-72 overflow-auto rounded-xl border border-slate-200">
            <table className="w-full text-[12.5px]">
              <thead className="sticky top-0 bg-slate-50">
                <tr className="text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="px-3 py-2">Nummer</th><th className="px-3 py-2">Namn</th><th className="px-3 py-2">Kategori</th><th className="px-3 py-2">Märke / modell</th><th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {parsed.items.map((i, n) => (
                  <tr key={n} className={i.problem ? 'bg-red-50/50' : ''}>
                    <td className="px-3 py-1.5 font-semibold text-slate-900">{i.row.number || '–'}</td>
                    <td className="px-3 py-1.5">{i.row.name || '–'}</td>
                    <td className="px-3 py-1.5 text-slate-500">{i.row.category}</td>
                    <td className="px-3 py-1.5 text-slate-500">{[i.row.brand, i.row.model].filter(Boolean).join(' ')}</td>
                    <td className="px-3 py-1.5 text-right whitespace-nowrap">
                      {i.problem ? <span className="text-red-600 font-medium">{i.problem}, hoppas över</span>
                        : i.homeMissing ? <span className="text-amber-700">Okänd plats, läggs i förrådet</span>
                        : <span className="text-emerald-700">OK</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <ErrorText>{error}</ErrorText>
        <div className="flex gap-2">
          <PrimaryButton onClick={run} disabled={busy || ok.length === 0}>
            {busy ? 'Importerar…' : `Importera ${ok.length} verktyg`}
          </PrimaryButton>
          <GhostButton onClick={onClose}>Avbryt</GhostButton>
        </div>
      </div>
    </Modal>
  );
}
