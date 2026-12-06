// FleetOS Verktyg – demo data for Strandcon AB.
// Shared by the demo pages (client) and /api/demo/verktyg (server, for validation).
// Everything here is fictional: tools, people, projects and history are generated
// deterministically so every device that opens the demo sees the same starting point.

export type Category =
  | 'Rivningsrobot' | 'Bilningshammare' | 'Borrhammare' | 'Kärnborr' | 'Väggsåg' | 'Wiresåg'
  | 'Kapmaskin' | 'Vinkelslip' | 'Sabelsåg' | 'Skruvdragare' | 'Dammsugare' | 'Luftrenare'
  | 'Fläkt' | 'Elverk' | 'Kompressor' | 'Laser' | 'Minidumper';

export type ToolStatus = 'forrad' | 'ute' | 'service' | 'saknas';
export type EventType = 'uttag' | 'overlamning' | 'byt_projekt' | 'retur' | 'service' | 'saknas';

export interface Tool {
  id: string;
  code: string;
  name: string;
  brand: string;
  model: string;
  category: Category;
  serial: string;
  value: number;
  purchased: number;
}

export interface Person {
  id: string;
  name: string;
  role: string;
  phone: string;
}

export interface Project {
  id: string;
  code: string;
  name: string;
  place: string;
  leaderId: string;
  active: boolean;
  team: string[];
}

export interface DemoEvent {
  id: string;
  ts: number;
  toolId: string;
  type: EventType;
  /** Who has the tool after the event (uttag, overlamning, byt_projekt). */
  personId: string | null;
  projectId: string | null;
  /** Who had it before (overlamning, retur). */
  fromId: string | null;
  /** Who registered the event. */
  byId: string;
  note: string | null;
  /** Added during the demo (not part of the generated history). */
  live?: boolean;
}

export interface ToolState {
  status: ToolStatus;
  holderId: string | null;
  projectId: string | null;
  /** When the current holder got it. */
  since: number | null;
  /** When it left the store room (kept across hand-overs). */
  outSince: number | null;
  note: string | null;
  lastHolderId: string | null;
  lastProjectId: string | null;
  lastTs: number;
}

export const ORG = {
  name: 'Strandcon AB',
  store: 'Förrådet Tyresö',
  logo: '/demo/strandcon/logo.webp',
};

/** Store-room manager: registers hand-outs and returns at the counter. */
export const STORE_PERSON_ID = 'p1';
/** The person shown as signed in to the management view. */
export const MANAGER_ID = 'p2';

// Phone numbers are from the 070-17 406 xx range that PTS reserves for fiction.
export const PEOPLE: Person[] = [
  { id: 'p1',  name: 'Mikael Lund',      role: 'Förrådsansvarig', phone: '070-174 06 05' },
  { id: 'p2',  name: 'Anders Holm',      role: 'Platschef',       phone: '070-174 06 06' },
  { id: 'p3',  name: 'Sofia Berg',       role: 'Projektledare',   phone: '070-174 06 07' },
  { id: 'p4',  name: 'Johan Nyberg',     role: 'Rivare',          phone: '070-174 06 08' },
  { id: 'p5',  name: 'Ali Hassan',       role: 'Rivare',          phone: '070-174 06 09' },
  { id: 'p6',  name: 'Marcus Lindqvist', role: 'Maskinförare',    phone: '070-174 06 10' },
  { id: 'p7',  name: 'Emil Sandberg',    role: 'Håltagare',       phone: '070-174 06 11' },
  { id: 'p8',  name: 'Tobias Ek',        role: 'Rivare',          phone: '070-174 06 12' },
  { id: 'p9',  name: 'Kristian Falk',    role: 'Sanerare',        phone: '070-174 06 13' },
  { id: 'p10', name: 'Robin Åberg',      role: 'Rivare',          phone: '070-174 06 14' },
  { id: 'p11', name: 'Jonas Wikström',   role: 'Håltagare',       phone: '070-174 06 15' },
  { id: 'p12', name: 'Peter Nilsson',    role: 'Sanerare',        phone: '070-174 06 16' },
  { id: 'p13', name: 'Oskar Dahl',       role: 'Rivare',          phone: '070-174 06 17' },
];

export const PROJECTS: Project[] = [
  { id: 'a2', code: 'A2', name: 'Invändig rivning skola',         place: 'Nacka',       leaderId: 'p3', active: true,  team: ['p8', 'p10', 'p13'] },
  { id: 'a3', code: 'A3', name: 'Asbestsanering flerbostadshus',  place: 'Tyresö',      leaderId: 'p2', active: true,  team: ['p9', 'p12'] },
  { id: 'a4', code: 'A4', name: 'Rivning kontorshus',             place: 'Kungsholmen', leaderId: 'p2', active: true,  team: ['p4', 'p5', 'p6'] },
  { id: 'a5', code: 'A5', name: 'Håltagning och sågning prefab',  place: 'Tullinge',    leaderId: 'p3', active: true,  team: ['p7', 'p11'] },
  { id: 'a6', code: 'A6', name: 'Selektiv rivning butikslokal',   place: 'Södermalm',   leaderId: 'p3', active: true,  team: ['p10', 'p5'] },
  { id: 'a7', code: 'A7', name: 'Rivning badrum inför stambyte',  place: 'Farsta',      leaderId: 'p2', active: true,  team: ['p13', 'p8', 'p12'] },
  { id: 'a1', code: 'A1', name: 'Rivning garage',                 place: 'Haninge',     leaderId: 'p2', active: false, team: ['p4', 'p6', 'p10'] },
];

const CATALOG: { category: Category; brand: string; model: string; name?: string; count: number; value: number }[] = [
  { category: 'Rivningsrobot',   brand: 'Brokk',           model: '170',          count: 2,  value: 1150000 },
  { category: 'Rivningsrobot',   brand: 'Husqvarna',       model: 'DXR 145',      count: 1,  value: 990000 },
  { category: 'Bilningshammare', brand: 'Hilti',           model: 'TE 3000-AVR',  count: 4,  value: 21500 },
  { category: 'Bilningshammare', brand: 'Hilti',           model: 'TE 2000-AVR',  count: 3,  value: 17900 },
  { category: 'Bilningshammare', brand: 'Hilti',           model: 'TE 1000-AVR',  count: 4,  value: 13900 },
  { category: 'Bilningshammare', brand: 'Makita',          model: 'HM1812',       count: 3,  value: 15400 },
  { category: 'Borrhammare',     brand: 'Hilti',           model: 'TE 60-A36',    count: 4,  value: 13200 },
  { category: 'Borrhammare',     brand: 'Hilti',           model: 'TE 30-A36',    count: 5,  value: 9400 },
  { category: 'Borrhammare',     brand: 'Makita',          model: 'DHR400',       count: 3,  value: 8600 },
  { category: 'Kärnborr',        brand: 'Hilti',           model: 'DD 250',       count: 2,  value: 61000 },
  { category: 'Kärnborr',        brand: 'Hilti',           model: 'DD 150-U',     count: 2,  value: 37500 },
  { category: 'Kärnborr',        brand: 'Husqvarna',       model: 'DM 340',       count: 2,  value: 44000 },
  { category: 'Väggsåg',         brand: 'Husqvarna',       model: 'WS 220',       count: 1,  value: 214000 },
  { category: 'Wiresåg',         brand: 'Husqvarna',       model: 'CS 2512',      count: 1,  value: 189000 },
  { category: 'Kapmaskin',       brand: 'Husqvarna',       model: 'K 770',        count: 5,  value: 9900 },
  { category: 'Kapmaskin',       brand: 'Husqvarna',       model: 'K 970',        count: 3,  value: 14600 },
  { category: 'Kapmaskin',       brand: 'Husqvarna',       model: 'K 4000',       count: 2,  value: 22400 },
  { category: 'Vinkelslip',      brand: 'Makita',          model: 'GA9020',       count: 10, value: 2450 },
  { category: 'Vinkelslip',      brand: 'Milwaukee',       model: 'M18 125 mm',   count: 4,  value: 4900 },
  { category: 'Sabelsåg',        brand: 'Milwaukee',       model: 'M18 FSZ',      count: 4,  value: 4300 },
  { category: 'Sabelsåg',        brand: 'Makita',          model: 'DJR360',       count: 3,  value: 4700 },
  { category: 'Skruvdragare',    brand: 'Milwaukee',       model: 'M18 FPD3',     count: 6,  value: 3300 },
  { category: 'Skruvdragare',    brand: 'Makita',          model: 'DHP486',       count: 4,  value: 2950 },
  { category: 'Dammsugare',      brand: 'Pullman Ermator', model: 'S26',          count: 3,  value: 24500 },
  { category: 'Dammsugare',      brand: 'Hilti',           model: 'VC 40-U',      count: 3,  value: 11200 },
  { category: 'Luftrenare',      brand: 'Pullman Ermator', model: 'A1000',        count: 4,  value: 22900 },
  { category: 'Luftrenare',      brand: 'Pullman Ermator', model: 'A600',         count: 3,  value: 16400 },
  { category: 'Fläkt',           brand: '',                model: '9 kW',         name: 'Byggfläkt 9 kW',               count: 2, value: 6800 },
  { category: 'Elverk',          brand: 'Honda',           model: 'EU30is',       count: 2,  value: 31900 },
  { category: 'Kompressor',      brand: '',                model: '50 l',         name: 'Kompressor 50 l',              count: 1, value: 8900 },
  { category: 'Laser',           brand: 'Hilti',           model: 'PR 30-HVS',    count: 2,  value: 24800 },
  { category: 'Minidumper',      brand: '',                model: '500 kg',       name: 'Minidumper bandgående 500 kg', count: 2, value: 148000 },
];

export const CATEGORIES: Category[] = Array.from(new Set(CATALOG.map((c) => c.category)));

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const TOOLS: Tool[] = (() => {
  const rng = mulberry32(1907);
  const tools: Tool[] = [];
  for (const row of CATALOG) {
    for (let i = 0; i < row.count; i++) {
      const n = tools.length + 1;
      const code = `SC-${String(n).padStart(3, '0')}`;
      tools.push({
        id: code.toLowerCase(),
        code,
        name: row.name ?? `${row.brand} ${row.model}`,
        brand: row.brand,
        model: row.model,
        category: row.category,
        serial: `${(row.brand || 'X').slice(0, 2).toUpperCase()}${Math.floor(100000 + rng() * 899999)}`,
        value: row.value,
        purchased: 2019 + Math.floor(rng() * 7),
      });
    }
  }
  return tools;
})();

export const toolById = new Map(TOOLS.map((t) => [t.id, t]));
export const toolByCode = new Map(TOOLS.map((t) => [t.code, t]));
export const personById = new Map(PEOPLE.map((p) => [p.id, p]));
export const projectById = new Map(PROJECTS.map((p) => [p.id, p]));

/** Accepts "SC-042", "sc042", "42" or "042". */
export function findToolByCode(input: string): Tool | undefined {
  const digits = input.trim().toUpperCase().replace(/^SC[-\s]?/, '');
  if (!/^\d{1,3}$/.test(digits)) return undefined;
  return toolByCode.get(`SC-${digits.padStart(3, '0')}`);
}

/* ── Generated history ─────────────────────────────────────────────── */

const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

const AFFINITY: Record<Category, string[]> = {
  Rivningsrobot:   ['a4', 'a4', 'a6'],
  Bilningshammare: ['a4', 'a6', 'a2', 'a7', 'a4'],
  Borrhammare:     ['a2', 'a4', 'a5', 'a6', 'a7'],
  Kärnborr:        ['a5', 'a5', 'a4'],
  Väggsåg:         ['a5'],
  Wiresåg:         ['a5'],
  Kapmaskin:       ['a5', 'a4', 'a6'],
  Vinkelslip:      ['a2', 'a4', 'a5', 'a6', 'a7'],
  Sabelsåg:        ['a2', 'a4', 'a6', 'a7'],
  Skruvdragare:    ['a2', 'a4', 'a6', 'a7', 'a3'],
  Dammsugare:      ['a3', 'a7', 'a2'],
  Luftrenare:      ['a3', 'a3', 'a7'],
  Fläkt:           ['a4', 'a2'],
  Elverk:          ['a4', 'a5'],
  Kompressor:      ['a4'],
  Laser:           ['a5', 'a2'],
  Minidumper:      ['a4', 'a6'],
};

const SERVICE: Record<string, string> = {
  'SC-004': 'Vibrationsdämpning ska kontrolleras',
  'SC-039': 'Byte av drivrem',
  'SC-084': 'Filterbyte HEPA',
  'SC-050': 'Trasig sladd',
};
const MISSING: Record<string, string> = {
  'SC-062': 'Ej återlämnad efter projekt A1',
  'SC-070': 'Hittades inte vid inventering',
};

/**
 * Builds the starting history relative to `now`: a few completed loans per tool, then the
 * tool's current state (in the store room, out on a project, at service or missing).
 */
export function buildSeedEvents(now: number): DemoEvent[] {
  const rng = mulberry32(4711);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];
  const events: DemoEvent[] = [];
  const workers = PEOPLE.filter((p) => !['p1', 'p2', 'p3'].includes(p.id)).map((p) => p.id);

  // Snap a timestamp into working hours (06:30–16:30) of its local day, never after `now`.
  const work = (ts: number) => {
    const d = new Date(ts);
    d.setHours(6, 30, 0, 0);
    let t = d.getTime() + rng() * 10 * HOUR;
    if (t > now) t = now - (0.2 + rng() * 2) * HOUR;
    return t;
  };

  TOOLS.forEach((tool, ti) => {
    let n = 0;
    const id = () => `s-${ti}-${n++}`;
    const add = (e: Omit<DemoEvent, 'id' | 'fromId' | 'note' | 'personId' | 'projectId'> & Partial<DemoEvent>) =>
      events.push({ id: id(), personId: null, projectId: null, fromId: null, note: null, ...e });

    const big = tool.value > 100000;
    const final: ToolStatus = SERVICE[tool.code] ? 'service' : MISSING[tool.code] ? 'saknas' : rng() < (big ? 0.7 : 0.45) ? 'ute' : 'forrad';

    let finalStart: number;
    if (final === 'ute') {
      const r = rng();
      const days = r < 0.6 ? 0.1 + rng() * 7 : r < 0.88 ? 7 + rng() * 14 : 31 + rng() * 18;
      finalStart = now - days * DAY;
    } else if (final === 'service') finalStart = now - (2 + rng() * 6) * DAY;
    else if (final === 'saknas') finalStart = now - (44 + rng() * 8) * DAY;
    else finalStart = now - (0.1 + rng() * 18) * DAY;

    const teamFor = (projectId: string) => {
      const team = projectById.get(projectId)?.team ?? [];
      return team.length ? team : workers;
    };

    // Earlier loans, in the window before the current state started.
    let t = now - (92 + rng() * 8) * DAY;
    const windowEnd = finalStart - (final === 'forrad' ? 6 : 2) * DAY;
    // Steps are at least a day apart, so snapping each one into working hours keeps the order.
    while (t + 6 * DAY < windowEnd) {
      t += (1 + rng() * 4) * DAY;
      const projectId = rng() < 0.3 ? 'a1' : pick(AFFINITY[tool.category]);
      let holder = pick(teamFor(projectId));
      add({ ts: work(t), toolId: tool.id, type: 'uttag', personId: holder, projectId, byId: rng() < 0.55 ? STORE_PERSON_ID : holder });
      if (rng() < 0.18 && t + 4 * DAY < windowEnd) {
        t += (1 + rng() * 2) * DAY;
        const next = pick(teamFor(projectId).filter((p) => p !== holder)) ?? holder;
        add({ ts: work(t), toolId: tool.id, type: 'overlamning', personId: next, projectId, fromId: holder, byId: next });
        holder = next;
      }
      t = Math.max(t + DAY, Math.min(t + (2 + rng() * 10) * DAY, windowEnd - 0.5 * DAY));
      add({ ts: work(t), toolId: tool.id, type: 'retur', fromId: holder, byId: rng() < 0.8 ? STORE_PERSON_ID : holder });
    }

    // Current state.
    if (final === 'forrad') {
      const projectId = pick(AFFINITY[tool.category]);
      const holder = pick(teamFor(projectId));
      const out = finalStart - (2 + rng() * 3) * DAY;
      if (out > t + DAY) {
        add({ ts: work(out), toolId: tool.id, type: 'uttag', personId: holder, projectId, byId: rng() < 0.55 ? STORE_PERSON_ID : holder });
        add({ ts: work(finalStart), toolId: tool.id, type: 'retur', fromId: holder, byId: rng() < 0.8 ? STORE_PERSON_ID : holder });
      }
    } else if (final === 'ute') {
      const projectId = pick(AFFINITY[tool.category]);
      let holder = pick(teamFor(projectId));
      add({ ts: work(finalStart), toolId: tool.id, type: 'uttag', personId: holder, projectId, byId: rng() < 0.55 ? STORE_PERSON_ID : holder });
      const age = (now - finalStart) / DAY;
      if (age > 4 && rng() < 0.22) {
        const next = pick(teamFor(projectId).filter((p) => p !== holder)) ?? holder;
        add({ ts: work(finalStart + Math.floor(age / 2) * DAY), toolId: tool.id, type: 'overlamning', personId: next, projectId, fromId: holder, byId: next });
        holder = next;
      }
    } else if (final === 'service') {
      add({ ts: work(finalStart), toolId: tool.id, type: 'service', byId: STORE_PERSON_ID, note: SERVICE[tool.code] });
    } else {
      const holder = pick(teamFor('a1'));
      add({ ts: work(finalStart), toolId: tool.id, type: 'uttag', personId: holder, projectId: 'a1', byId: STORE_PERSON_ID });
      add({ ts: work(now - (5 + rng() * 4) * DAY), toolId: tool.id, type: 'saknas', byId: STORE_PERSON_ID, note: MISSING[tool.code] });
    }
  });

  return events.sort((a, b) => a.ts - b.ts);
}

/* ── State ─────────────────────────────────────────────────────────── */

export function deriveState(events: DemoEvent[]): Map<string, ToolState> {
  const state = new Map<string, ToolState>();
  for (const tool of TOOLS) {
    state.set(tool.id, { status: 'forrad', holderId: null, projectId: null, since: null, outSince: null, note: null, lastHolderId: null, lastProjectId: null, lastTs: 0 });
  }
  const sorted = [...events].sort((a, b) => a.ts - b.ts);
  for (const e of sorted) {
    const s = state.get(e.toolId);
    if (!s) continue;
    s.lastTs = e.ts;
    switch (e.type) {
      case 'uttag':
        Object.assign(s, { status: 'ute', holderId: e.personId, projectId: e.projectId, since: e.ts, outSince: s.status === 'ute' ? s.outSince : e.ts, note: null });
        break;
      case 'overlamning':
        Object.assign(s, { status: 'ute', holderId: e.personId, projectId: e.projectId ?? s.projectId, since: e.ts, outSince: s.outSince ?? e.ts, note: null });
        break;
      case 'byt_projekt':
        Object.assign(s, { status: 'ute', holderId: e.personId ?? s.holderId, projectId: e.projectId, outSince: s.outSince ?? e.ts });
        break;
      case 'retur':
        Object.assign(s, { status: 'forrad', holderId: null, projectId: null, since: e.ts, outSince: null, note: e.note });
        break;
      case 'service':
        Object.assign(s, { status: 'service', holderId: null, projectId: null, since: e.ts, outSince: null, note: e.note });
        break;
      case 'saknas':
        Object.assign(s, { status: 'saknas', since: e.ts, note: e.note, holderId: null, projectId: null, outSince: null });
        break;
    }
    if (s.holderId) s.lastHolderId = s.holderId;
    if (s.projectId) s.lastProjectId = s.projectId;
  }
  return state;
}

/* ── Validation (server) ───────────────────────────────────────────── */

export type EventInput = Pick<DemoEvent, 'toolId' | 'type' | 'personId' | 'projectId' | 'fromId' | 'byId' | 'note'>;

const NEEDS_HOLDER: EventType[] = ['uttag', 'overlamning', 'byt_projekt'];

export function validateEventInput(raw: unknown): EventInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === 'string' && v.length <= 40 ? v : null);
  const type = str(r.type) as EventType | null;
  if (!type || !['uttag', 'overlamning', 'byt_projekt', 'retur', 'service', 'saknas'].includes(type)) return null;
  const toolId = str(r.toolId);
  const byId = str(r.byId);
  if (!toolId || !toolById.has(toolId) || !byId || !personById.has(byId)) return null;
  const personId = str(r.personId);
  const projectId = str(r.projectId);
  const fromId = str(r.fromId);
  if (personId && !personById.has(personId)) return null;
  if (fromId && !personById.has(fromId)) return null;
  if (projectId && !projectById.get(projectId)?.active) return null;
  if (NEEDS_HOLDER.includes(type) && (!personId || !projectId)) return null;
  const note = typeof r.note === 'string' ? r.note.trim().slice(0, 140) || null : null;
  return {
    type,
    toolId,
    byId,
    personId: NEEDS_HOLDER.includes(type) ? personId : null,
    projectId: NEEDS_HOLDER.includes(type) ? projectId : null,
    fromId,
    note,
  };
}

/* ── Formatting ────────────────────────────────────────────────────── */

export function timeAgo(ts: number, now: number): string {
  const diff = Math.max(0, now - ts);
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'nyss';
  if (min < 60) return `${min} min sedan`;
  const h = Math.floor(min / 60);
  if (h < 24 && new Date(ts).getDate() === new Date(now).getDate()) return `${h} tim sedan`;
  const days = Math.floor(diff / DAY);
  if (days <= 1) return 'igår';
  if (days < 60) return `${days} dagar sedan`;
  return formatDate(ts);
}

export function daysSince(ts: number, now: number): number {
  return Math.max(0, Math.floor((now - ts) / DAY));
}

export function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString('sv-SE', { day: 'numeric', month: 'short' });
}

export function formatDateTime(ts: number): string {
  return new Date(ts).toLocaleString('sv-SE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function formatKr(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString('sv-SE', { maximumFractionDigits: 1 })} Mkr`;
  return `${Math.round(n).toLocaleString('sv-SE')} kr`;
}

export function initials(name: string): string {
  return name.split(' ').map((p) => p[0]).slice(0, 2).join('');
}
