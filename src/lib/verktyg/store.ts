'use client';
import { create } from 'zustand';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { uploadToolPhotos } from './photos';
import {
  toConsumable, toEvent, toLocation, toMovement, toPerson, toProject, toTool, canManage,
  type Consumable, type EventType, type Location, type Movement, type Person, type Project,
  type Settings, type Tool, type ToolEvent,
} from './types';
import { forradRules, may, type ForradRules, type Permission } from './roles';

// Client store for FleetOS Verktyg. Loads the organization's whole tool register (a company has
// hundreds of tools, not hundreds of thousands), keeps it live over Supabase Realtime, and
// refetches when the tab or phone comes back to the foreground, since a phone's socket is
// often dropped while the screen is off.

type Status = 'idle' | 'loading' | 'ready' | 'no-org' | 'no-product' | 'not-migrated' | 'error';

export interface RegisterInput {
  toolId: string;
  type: EventType;
  personId?: string | null;
  projectId?: string | null;
  locationId?: string | null;
  note?: string | null;
  photos?: File[];
  consumables?: { id: string; quantity: number }[];
}

export interface ProjectUsage { events: number; movements: number; tools: number }
export interface PersonUsage { events: number; movements: number; tools: number; cars: number }

export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

interface VerktygState {
  status: Status;
  errorMessage: string | null;
  orgId: string | null;
  orgName: string;
  userId: string | null;
  userName: string;
  role: string | null;
  superAdmin: boolean;
  tools: Tool[];
  people: Person[];
  projects: Project[];
  locations: Location[];
  consumables: Consumable[];
  events: ToolEvent[];
  movements: Movement[];
  settings: Settings;
  /** Names of the organization's FleetOS accounts, to show who registered something. */
  accounts: Record<string, string>;
  /** FleetOS role per account (admin, forrad, tekniker …). */
  accountRoles: Record<string, string>;
  /** What this company lets Förråd do. */
  forrad: ForradRules;
  now: number;

  init: () => Promise<void>;
  refresh: () => Promise<void>;
  register: (input: RegisterInput) => Promise<Result<ToolEvent>>;
  takeConsumables: (items: { id: string; quantity: number }[], personId: string | null, projectId: string | null, note?: string) => Promise<Result>;
  setStock: (consumableId: string, quantity: number, mode: 'add' | 'set', note?: string) => Promise<Result>;
  loadToolHistory: (toolId: string) => Promise<ToolEvent[]>;

  saveTool: (tool: Partial<Tool> & { id?: string }) => Promise<Result<Tool>>;
  importTools: (rows: Omit<Tool, 'id' | 'status' | 'locationId' | 'holderId' | 'projectId' | 'since' | 'outSince' | 'damageNote' | 'damageAt' | 'createdAt'>[]) => Promise<Result<number>>;
  archiveTool: (id: string) => Promise<Result>;
  savePerson: (p: Partial<Person> & { id?: string }) => Promise<Result<Person>>;
  /** How much a person has been used: events, consumable withdrawals, tools held and cars driven. */
  personUsage: (id: string) => Promise<Result<PersonUsage>>;
  /** Deletes a person without a login who has never been used. One with history is deactivated instead. */
  deletePerson: (id: string) => Promise<Result>;
  saveProject: (p: Partial<Project> & { id?: string }) => Promise<Result<Project>>;
  /** How much a project has been used: events, consumable withdrawals and tools pointing at it. */
  projectUsage: (id: string) => Promise<Result<ProjectUsage>>;
  /** Deletes a project that has never been used. One with history is ended instead. */
  deleteProject: (id: string) => Promise<Result>;
  saveLocation: (l: Partial<Location> & { id?: string }) => Promise<Result<Location>>;
  saveConsumable: (c: Partial<Consumable> & { id?: string }, initialStock?: number) => Promise<Result<Consumable>>;
  archiveConsumable: (id: string) => Promise<Result>;
  saveSettings: (s: Settings) => Promise<Result>;
}

const sb = () => createClient();

let channel: RealtimeChannel | null = null;
let listening = false;
let initPromise: Promise<void> | null = null;

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  const i = list.findIndex((x) => x.id === item.id);
  if (i === -1) return [...list, item];
  const next = list.slice();
  next[i] = item;
  return next;
}

function friendly(error: { message?: string; code?: string } | null | undefined, fallback = 'Något gick fel. Försök igen.'): string {
  if (!error) return fallback;
  const msg = error.message ?? '';
  if (error.code === '23505' || msg.includes('tools_org_number_uniq')) return 'Det finns redan ett verktyg med det numret.';
  if (error.code === '42501' || msg.includes('row-level security')) return 'Du har inte behörighet att göra det.';
  if (msg.includes('Failed to fetch') || msg.includes('NetworkError')) return 'Ingen anslutning. Kontrollera nätet och försök igen.';
  // Messages raised by our own SQL functions are already written for the user.
  if (msg && !/[a-z]+_[a-z]+|syntax|relation|column|function/i.test(msg)) return msg;
  return fallback;
}

function isMissingSchema(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST202' || /does not exist|Could not find the table/i.test(error.message ?? '');
}

function toolToDb(t: Partial<Tool>) {
  const row: Record<string, unknown> = {};
  if (t.number !== undefined) row.number = t.number.trim();
  if (t.name !== undefined) row.name = t.name.trim();
  if (t.category !== undefined) row.category = t.category.trim();
  if (t.brand !== undefined) row.brand = t.brand.trim();
  if (t.model !== undefined) row.model = t.model.trim();
  if (t.serial !== undefined) row.serial = t.serial.trim();
  if (t.purchasePrice !== undefined) row.purchase_price = t.purchasePrice || 0;
  if (t.purchaseDate !== undefined) row.purchase_date = t.purchaseDate || null;
  if (t.notes !== undefined) row.notes = t.notes;
  if (t.homeLocationId !== undefined) row.home_location_id = t.homeLocationId;
  return row;
}

export const useVerktyg = create<VerktygState>()((set, get) => ({
  status: 'idle',
  errorMessage: null,
  orgId: null,
  orgName: '',
  userId: null,
  userName: '',
  role: null,
  superAdmin: false,
  tools: [],
  people: [],
  projects: [],
  locations: [],
  consumables: [],
  events: [],
  movements: [],
  settings: { reorderEmails: [] },
  accounts: {},
  accountRoles: {},
  forrad: forradRules(null),
  now: Date.now(),

  init: () => {
    if (get().status === 'ready') return Promise.resolve();
    if (!initPromise) {
      initPromise = (async () => {
        set({ status: 'loading' });
        try {
          const { data: { user } } = await sb().auth.getUser();
          if (!user) { set({ status: 'no-org' }); return; }
          const { data: profile } = await sb().from('profiles')
            .select('organization_id, role, full_name, is_super_admin').eq('id', user.id).single();
          const orgId = (profile?.organization_id as string | null) ?? null;
          if (!orgId) { set({ status: 'no-org' }); return; }
          const { data: org, error: orgErr } = await sb().from('organizations').select('name, products').eq('id', orgId).single();
          if (orgErr && isMissingSchema(orgErr)) { set({ status: 'not-migrated' }); return; }
          const products = (org?.products as string[] | undefined) ?? ['uthyrning'];
          set({
            orgId,
            orgName: (org?.name as string) ?? '',
            userId: user.id,
            userName: (profile?.full_name as string) || user.email || '',
            role: (profile?.role as string) ?? null,
            superAdmin: !!profile?.is_super_admin,
          });
          if (!products.includes('verktyg')) { set({ status: 'no-product' }); return; }
          await get().refresh();
          if (get().status === 'ready') listen(orgId);
        } catch (e) {
          console.error('[verktyg] init failed', e);
          set({ status: 'error', errorMessage: 'Kunde inte ladda verktygsregistret.' });
        } finally {
          initPromise = null;
        }
      })();
    }
    return initPromise;
  },

  refresh: async () => {
    const orgId = get().orgId;
    if (!orgId) return;
    const q = (table: string) => sb().from(table).select('*').eq('organization_id', orgId);
    const [tools, people, projects, locations, consumables, events, movements, settings, members, rules] = await Promise.all([
      q('tools').is('archived_at', null).limit(10000),
      q('tool_people').order('name').limit(2000),
      q('tool_projects').order('code').limit(2000),
      q('tool_locations').order('sort').order('name').limit(500),
      q('consumables').is('archived_at', null).order('name').limit(2000),
      q('tool_events').order('created_at', { ascending: false }).limit(1500),
      q('consumable_movements').order('created_at', { ascending: false }).limit(3000),
      sb().from('tool_settings').select('*').eq('organization_id', orgId).maybeSingle(),
      sb().from('organization_members').select('user_id').eq('organization_id', orgId),
      sb().from('tool_role_permissions').select('forrad').eq('organization_id', orgId).maybeSingle(),
    ]);
    const first = [tools, people, projects, locations, consumables, events, movements].find((r) => r.error)?.error;
    if (first) {
      if (isMissingSchema(first)) set({ status: 'not-migrated' });
      else if (get().status !== 'ready') set({ status: 'error', errorMessage: friendly(first, 'Kunde inte ladda verktygsregistret.') });
      return;
    }
    let { accounts, accountRoles } = get();
    const ids = (members.data ?? []).map((m) => m.user_id as string);
    if (ids.length && Object.keys(accounts).length !== ids.length) {
      const { data: profs } = await sb().from('profiles').select('id, full_name, role').in('id', ids);
      accounts = Object.fromEntries((profs ?? []).map((p) => [p.id as string, (p.full_name as string) || 'Okänd användare']));
      accountRoles = Object.fromEntries((profs ?? []).map((p) => [p.id as string, (p.role as string) ?? '']));
    }
    set({
      status: 'ready',
      errorMessage: null,
      tools: (tools.data ?? []).map(toTool),
      people: (people.data ?? []).map(toPerson),
      projects: (projects.data ?? []).map(toProject),
      locations: (locations.data ?? []).map(toLocation),
      consumables: (consumables.data ?? []).map(toConsumable),
      events: (events.data ?? []).map(toEvent),
      movements: (movements.data ?? []).map(toMovement),
      settings: { reorderEmails: (settings.data?.reorder_emails as string[] | undefined) ?? [] },
      accounts,
      accountRoles,
      // Before the migration has been run the table is missing, and the defaults apply.
      forrad: rules.error && !isMissingSchema(rules.error) ? get().forrad : forradRules(rules.data?.forrad),
      now: Date.now(),
    });
  },

  register: async (input) => {
    const { orgId } = get();
    if (!orgId) return { ok: false, error: 'Du är inte inloggad' };
    try {
      const photos = input.photos?.length ? await uploadToolPhotos(input.photos, orgId, input.toolId) : [];
      const { data, error } = await sb().rpc('verktyg_registrera', {
        p_tool_id: input.toolId,
        p_type: input.type,
        p_person_id: input.personId ?? null,
        p_project_id: input.projectId ?? null,
        p_location_id: input.locationId ?? null,
        p_note: input.note?.trim() || null,
        p_photos: photos,
        p_consumables: input.consumables?.filter((c) => c.quantity > 0) ?? [],
      });
      if (error) return { ok: false, error: friendly(error, 'Kunde inte registrera. Försök igen.') };
      const res = data as { event: Record<string, unknown>; tool: Record<string, unknown>; consumables: Record<string, unknown>[]; reorder: string[] };
      const event = toEvent(res.event);
      applyResult(res);
      notifyReorder(res.reorder);
      return { ok: true, data: event };
    } catch (e) {
      return { ok: false, error: e instanceof Error && e.message ? e.message : 'Kunde inte registrera. Försök igen.' };
    }
  },

  takeConsumables: async (items, personId, projectId, note) => {
    const { data, error } = await sb().rpc('forbrukning_uttag', {
      p_items: items.filter((i) => i.quantity > 0),
      p_person_id: personId,
      p_project_id: projectId,
      p_note: note?.trim() || null,
    });
    if (error) return { ok: false, error: friendly(error) };
    const res = data as { consumables: Record<string, unknown>[]; reorder: string[] };
    applyResult(res);
    notifyReorder(res.reorder);
    void refreshMovements();
    return { ok: true, data: undefined };
  },

  setStock: async (consumableId, quantity, mode, note) => {
    const { data, error } = await sb().rpc('forbrukning_saldo', {
      p_consumable_id: consumableId,
      p_quantity: quantity,
      p_set_stock: mode === 'set',
      p_note: note?.trim() || null,
    });
    if (error) return { ok: false, error: friendly(error) };
    const res = data as { consumable: Record<string, unknown> };
    if (res.consumable) set((s) => ({ consumables: upsert(s.consumables, toConsumable(res.consumable)) }));
    void refreshMovements();
    return { ok: true, data: undefined };
  },

  loadToolHistory: async (toolId) => {
    const { data } = await sb().from('tool_events').select('*').eq('tool_id', toolId)
      .order('created_at', { ascending: false }).limit(500);
    return (data ?? []).map(toEvent);
  },

  saveTool: async (tool) => {
    const { orgId } = get();
    if (!orgId) return { ok: false, error: 'Du är inte inloggad' };
    const row = toolToDb(tool);
    if (!tool.id) {
      const firstStore = get().locations.find((l) => l.kind === 'forrad' && l.active);
      const home = (row.home_location_id as string | null | undefined) ?? firstStore?.id ?? null;
      Object.assign(row, {
        organization_id: orgId,
        home_location_id: home,
        location_id: home,
        status: 'inne',
        since: new Date().toISOString(),
      });
    } else {
      row.updated_at = new Date().toISOString();
    }
    const query = tool.id
      ? sb().from('tools').update(row).eq('id', tool.id).select('*').single()
      : sb().from('tools').insert(row).select('*').single();
    const { data, error } = await query;
    if (error || !data) return { ok: false, error: friendly(error) };
    const saved = toTool(data);
    set((s) => ({ tools: upsert(s.tools, saved) }));
    return { ok: true, data: saved };
  },

  importTools: async (rows) => {
    const { orgId } = get();
    if (!orgId) return { ok: false, error: 'Du är inte inloggad' };
    const now = new Date().toISOString();
    const firstStore = get().locations.find((l) => l.kind === 'forrad' && l.active);
    const payload = rows.map((r) => {
      const home = r.homeLocationId ?? firstStore?.id ?? null;
      return {
        ...toolToDb(r),
        organization_id: orgId,
        home_location_id: home,
        location_id: home,
        status: 'inne',
        since: now,
      };
    });
    let count = 0;
    for (let i = 0; i < payload.length; i += 200) {
      const { data, error } = await sb().from('tools').insert(payload.slice(i, i + 200)).select('*');
      if (error) {
        if (count) await get().refresh();
        return { ok: false, error: count ? `${count} verktyg lades in, sedan stoppade det: ${friendly(error)}` : friendly(error) };
      }
      count += data?.length ?? 0;
      set((s) => ({ tools: [...s.tools, ...(data ?? []).map(toTool)] }));
    }
    return { ok: true, data: count };
  },

  archiveTool: async (id) => {
    const { error } = await sb().from('tools').update({ archived_at: new Date().toISOString() }).eq('id', id);
    if (error) return { ok: false, error: friendly(error) };
    set((s) => ({ tools: s.tools.filter((t) => t.id !== id) }));
    return { ok: true, data: undefined };
  },

  savePerson: async (p) => {
    const { orgId } = get();
    const row: Record<string, unknown> = {};
    if (p.name !== undefined) row.name = p.name.trim();
    if (p.title !== undefined) row.title = p.title.trim();
    if (p.phone !== undefined) row.phone = p.phone.trim();
    if (p.email !== undefined) row.email = p.email.trim();
    if (p.userId !== undefined) row.user_id = p.userId;
    if (p.active !== undefined) row.active = p.active;
    const query = p.id
      ? sb().from('tool_people').update(row).eq('id', p.id).select('*').single()
      : sb().from('tool_people').insert({ ...row, organization_id: orgId }).select('*').single();
    const { data, error } = await query;
    if (error || !data) {
      if (error?.code === '23505') return { ok: false, error: 'Det kontot är redan kopplat till en annan person.' };
      return { ok: false, error: friendly(error) };
    }
    const saved = toPerson(data);
    set((s) => ({ people: upsert(s.people, saved) }));
    return { ok: true, data: saved };
  },

  personUsage: async (id) => {
    // Counted in the database, not from the loaded lists: those only hold the latest events.
    const head = { count: 'exact' as const, head: true };
    const [events, movements, tools, cars] = await Promise.all([
      sb().from('tool_events').select('id', head).or(`person_id.eq.${id},from_person_id.eq.${id},by_person_id.eq.${id}`),
      sb().from('consumable_movements').select('id', head).eq('person_id', id),
      sb().from('tools').select('id', head).eq('holder_id', id),
      sb().from('tool_locations').select('id', head).eq('driver_id', id),
    ]);
    const error = events.error ?? movements.error ?? tools.error ?? cars.error;
    if (error) return { ok: false, error: friendly(error) };
    return { ok: true, data: { events: events.count ?? 0, movements: movements.count ?? 0, tools: tools.count ?? 0, cars: cars.count ?? 0 } };
  },

  deletePerson: async (id) => {
    // Deleting a used person would strip their name from the history (the references are set
    // to null), and a person with a login would leave the account without a person. So only
    // an unused person without a login goes. Checked again here, right before the delete.
    const { data: row, error: readErr } = await sb().from('tool_people').select('user_id').eq('id', id).maybeSingle();
    if (readErr) return { ok: false, error: friendly(readErr) };
    if (!row) {
      set((s) => ({ people: s.people.filter((p) => p.id !== id) }));
      return { ok: true, data: undefined };
    }
    if (row.user_id) return { ok: false, error: 'Personen har en inloggning och kan inte tas bort. Inaktivera i stället.' };
    const usage = await get().personUsage(id);
    if (!usage.ok) return usage;
    if (usage.data.events || usage.data.movements || usage.data.tools || usage.data.cars) {
      return { ok: false, error: 'Personen har historik och kan inte tas bort. Inaktivera i stället, så finns historiken kvar.' };
    }
    const { data, error } = await sb().from('tool_people').delete().eq('id', id).select('id');
    if (error) return { ok: false, error: friendly(error) };
    if (!data?.length) return { ok: false, error: 'Du har inte behörighet att ta bort personen.' };
    set((s) => ({ people: s.people.filter((p) => p.id !== id) }));
    return { ok: true, data: undefined };
  },

  saveProject: async (p) => {
    const { orgId } = get();
    const row: Record<string, unknown> = {};
    if (p.code !== undefined) row.code = p.code.trim();
    if (p.name !== undefined) row.name = p.name.trim();
    if (p.place !== undefined) row.place = p.place.trim();
    if (p.active !== undefined) row.active = p.active;
    const query = p.id
      ? sb().from('tool_projects').update(row).eq('id', p.id).select('*').single()
      : sb().from('tool_projects').insert({ ...row, organization_id: orgId }).select('*').single();
    const { data, error } = await query;
    if (error || !data) return { ok: false, error: friendly(error) };
    const saved = toProject(data);
    set((s) => ({ projects: upsert(s.projects, saved) }));
    return { ok: true, data: saved };
  },

  projectUsage: async (id) => {
    // Counted in the database, not from the loaded lists: those only hold the latest events.
    const count = (table: string) => sb().from(table).select('id', { count: 'exact', head: true }).eq('project_id', id);
    const [events, movements, tools] = await Promise.all([count('tool_events'), count('consumable_movements'), count('tools')]);
    const error = events.error ?? movements.error ?? tools.error;
    if (error) return { ok: false, error: friendly(error) };
    return { ok: true, data: { events: events.count ?? 0, movements: movements.count ?? 0, tools: tools.count ?? 0 } };
  },

  deleteProject: async (id) => {
    // Deleting a used project would strip it from the history (the references are set to null),
    // so only an unused one goes. Checked again here, right before the delete.
    const usage = await get().projectUsage(id);
    if (!usage.ok) return usage;
    if (usage.data.events || usage.data.movements || usage.data.tools) {
      return { ok: false, error: 'Projektet har historik och kan inte tas bort. Avsluta det i stället, så finns historiken kvar.' };
    }
    const { data, error } = await sb().from('tool_projects').delete().eq('id', id).select('id');
    if (error) return { ok: false, error: friendly(error) };
    if (!data?.length) return { ok: false, error: 'Du har inte behörighet att ta bort projektet.' };
    set((s) => ({ projects: s.projects.filter((p) => p.id !== id) }));
    return { ok: true, data: undefined };
  },

  saveLocation: async (l) => {
    const { orgId } = get();
    const row: Record<string, unknown> = {};
    if (l.kind !== undefined) row.kind = l.kind;
    if (l.name !== undefined) row.name = l.name.trim();
    if (l.regNumber !== undefined) row.reg_number = l.regNumber.trim().toUpperCase();
    if (l.driverId !== undefined) row.driver_id = l.driverId;
    if (l.active !== undefined) row.active = l.active;
    if (l.sort !== undefined) row.sort = l.sort;
    const query = l.id
      ? sb().from('tool_locations').update(row).eq('id', l.id).select('*').single()
      : sb().from('tool_locations').insert({ ...row, organization_id: orgId }).select('*').single();
    const { data, error } = await query;
    if (error || !data) return { ok: false, error: friendly(error) };
    const saved = toLocation(data);
    set((s) => ({ locations: upsert(s.locations, saved) }));
    return { ok: true, data: saved };
  },

  saveConsumable: async (c, initialStock) => {
    const { orgId } = get();
    const row: Record<string, unknown> = {};
    if (c.name !== undefined) row.name = c.name.trim();
    if (c.articleNumber !== undefined) row.article_number = c.articleNumber.trim();
    if (c.unit !== undefined) row.unit = c.unit.trim() || 'st';
    if (c.reorderLevel !== undefined) row.reorder_level = Math.max(0, c.reorderLevel || 0);
    if (c.categories !== undefined) row.categories = c.categories;
    if (c.supplier !== undefined) row.supplier = c.supplier.trim();
    const query = c.id
      ? sb().from('consumables').update(row).eq('id', c.id).select('*').single()
      : sb().from('consumables').insert({ ...row, organization_id: orgId }).select('*').single();
    const { data, error } = await query;
    if (error || !data) return { ok: false, error: friendly(error) };
    let saved = toConsumable(data);
    set((s) => ({ consumables: upsert(s.consumables, saved) }));
    if (!c.id && initialStock && initialStock > 0) {
      const res = await get().setStock(saved.id, initialStock, 'set', 'Startsaldo');
      if (!res.ok) return { ok: false, error: `Artikeln skapades men saldot kunde inte sparas: ${res.error}` };
      saved = get().consumables.find((x) => x.id === saved.id) ?? saved;
    }
    return { ok: true, data: saved };
  },

  archiveConsumable: async (id) => {
    const { error } = await sb().from('consumables').update({ archived_at: new Date().toISOString() }).eq('id', id);
    if (error) return { ok: false, error: friendly(error) };
    set((s) => ({ consumables: s.consumables.filter((c) => c.id !== id) }));
    return { ok: true, data: undefined };
  },

  saveSettings: async (settings) => {
    const { orgId } = get();
    const { error } = await sb().from('tool_settings').upsert({
      organization_id: orgId,
      reorder_emails: settings.reorderEmails,
      updated_at: new Date().toISOString(),
    });
    if (error) return { ok: false, error: friendly(error) };
    set({ settings });
    return { ok: true, data: undefined };
  },
}));

function applyResult(res: { tool?: Record<string, unknown>; event?: Record<string, unknown>; consumables?: Record<string, unknown>[] }) {
  useVerktyg.setState((s) => {
    const next: Partial<VerktygState> = { now: Date.now() };
    if (res.tool) next.tools = upsert(s.tools, toTool(res.tool));
    if (res.event) {
      const e = toEvent(res.event);
      if (!s.events.some((x) => x.id === e.id)) next.events = [e, ...s.events];
    }
    if (res.consumables?.length) {
      let list = s.consumables;
      for (const c of res.consumables) list = upsert(list, toConsumable(c));
      next.consumables = list;
    }
    return next;
  });
}

async function refreshMovements() {
  const orgId = useVerktyg.getState().orgId;
  if (!orgId) return;
  const { data } = await sb().from('consumable_movements').select('*').eq('organization_id', orgId)
    .order('created_at', { ascending: false }).limit(3000);
  if (data) useVerktyg.setState({ movements: data.map(toMovement) });
}

/** Asks the server to email the reorder notice for articles that just reached their limit. */
function notifyReorder(ids: string[] | undefined) {
  if (!ids?.length) return;
  fetch('/api/verktyg/bestallningsnotis', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids }),
  }).catch(() => {});
}

function listen(orgId: string) {
  const client = sb();
  if (channel) client.removeChannel(channel);
  const filter = `organization_id=eq.${orgId}`;
  const onRow = <T extends { id: string }>(key: keyof VerktygState, map: (r: Record<string, unknown>) => T, drop?: (r: Record<string, unknown>) => boolean) =>
    (payload: { eventType: string; new: Record<string, unknown>; old: Record<string, unknown> }) => {
      useVerktyg.setState((s) => {
        const list = s[key] as unknown as T[];
        if (payload.eventType === 'DELETE' || (drop && drop(payload.new))) {
          const id = (payload.old?.id ?? payload.new?.id) as string;
          return { [key]: list.filter((x) => x.id !== id), now: Date.now() } as Partial<VerktygState>;
        }
        return { [key]: upsert(list, map(payload.new)), now: Date.now() } as Partial<VerktygState>;
      });
    };

  channel = client
    .channel(`verktyg-${orgId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tools', filter }, onRow('tools', toTool, (r) => !!r.archived_at))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tool_people', filter }, onRow('people', toPerson))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tool_projects', filter }, onRow('projects', toProject))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tool_locations', filter }, onRow('locations', toLocation))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'consumables', filter }, onRow('consumables', toConsumable, (r) => !!r.archived_at))
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'tool_events', filter }, (payload) => {
      const e = toEvent(payload.new as Record<string, unknown>);
      useVerktyg.setState((s) => (s.events.some((x) => x.id === e.id) ? {} : { events: [e, ...s.events], now: Date.now() }));
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'consumable_movements', filter }, (payload) => {
      const m = toMovement(payload.new as Record<string, unknown>);
      useVerktyg.setState((s) => (s.movements.some((x) => x.id === m.id) ? {} : { movements: [m, ...s.movements] }));
    })
    .subscribe();

  if (!listening && typeof document !== 'undefined') {
    listening = true;
    let last = Date.now();
    const wake = () => {
      if (document.visibilityState !== 'visible') return;
      useVerktyg.setState({ now: Date.now() });
      // Back from the background: the socket may have missed things.
      if (Date.now() - last > 15_000) {
        last = Date.now();
        void useVerktyg.getState().refresh();
      }
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('focus', wake);
    setInterval(() => {
      if (document.visibilityState === 'visible') useVerktyg.setState({ now: Date.now() });
    }, 30_000);
  }
}

/* ── Derived helpers ───────────────────────────────────────────────── */

/** May the signed-in user do this? For Förråd it follows what the company's admin has chosen. */
export function useCan(what: Permission) {
  return useVerktyg((s) => may(s.role, s.superAdmin, s.forrad, what));
}

/** Admin or Förråd, whatever the choices are. To show things, not to allow them: use useCan for that. */
export function useCanManage() {
  return useVerktyg((s) => canManage(s.role, s.superAdmin));
}

/** The register's person for the signed-in account, if the account is linked to one. */
export function useMe(): Person | null {
  return useVerktyg((s) => s.people.find((p) => p.userId === s.userId && p.active) ?? null);
}

export function defaultStore(locations: Location[]): Location | null {
  return locations.filter((l) => l.kind === 'forrad' && l.active).sort((a, b) => a.sort - b.sort)[0] ?? null;
}
