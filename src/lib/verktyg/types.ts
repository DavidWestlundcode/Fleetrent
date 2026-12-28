// FleetOS Verktyg – types and row mappers for the tool-tracking product.
// Tables: see supabase/verktyg_migration.sql.

export type ToolStatus = 'inne' | 'ute' | 'service' | 'saknas';
export type EventType =
  | 'uttag' | 'overlamning' | 'byt_projekt' | 'retur' | 'flytt'
  | 'service' | 'saknas' | 'skada' | 'atgardad';
export type LocationKind = 'forrad' | 'bil';
export type MovementType = 'uttag' | 'pafyllning' | 'justering';

export interface Person {
  id: string;
  name: string;
  title: string;
  phone: string;
  email: string;
  userId: string | null;
  active: boolean;
}

export interface Project {
  id: string;
  code: string;
  name: string;
  place: string;
  active: boolean;
  createdAt: number;
}

export interface Location {
  id: string;
  kind: LocationKind;
  name: string;
  regNumber: string;
  driverId: string | null;
  active: boolean;
  sort: number;
}

export interface Tool {
  id: string;
  number: string;
  name: string;
  category: string;
  brand: string;
  model: string;
  serial: string;
  purchasePrice: number;
  purchaseDate: string | null;
  notes: string;
  homeLocationId: string | null;
  status: ToolStatus;
  locationId: string | null;
  holderId: string | null;
  projectId: string | null;
  since: number | null;
  outSince: number | null;
  damageNote: string | null;
  damageAt: number | null;
  createdAt: number;
}

export interface ToolEvent {
  id: string;
  toolId: string;
  type: EventType;
  personId: string | null;
  projectId: string | null;
  fromPersonId: string | null;
  locationId: string | null;
  note: string | null;
  photos: string[];
  byUserId: string | null;
  byPersonId: string | null;
  ts: number;
}

export interface Consumable {
  id: string;
  name: string;
  articleNumber: string;
  unit: string;
  stock: number;
  reorderLevel: number;
  categories: string[];
  supplier: string;
  notifiedAt: number | null;
}

export interface Movement {
  id: string;
  consumableId: string;
  type: MovementType;
  delta: number;
  personId: string | null;
  projectId: string | null;
  toolEventId: string | null;
  note: string | null;
  byUserId: string | null;
  ts: number;
}

export interface Settings {
  reorderEmails: string[];
}

type Row = Record<string, unknown>;

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const strOrNull = (v: unknown) => (typeof v === 'string' && v ? v : null);
const num = (v: unknown) => (v == null ? 0 : Number(v));
const time = (v: unknown) => (typeof v === 'string' ? new Date(v).getTime() : null);

export function toPerson(r: Row): Person {
  return {
    id: r.id as string,
    name: str(r.name),
    title: str(r.title),
    phone: str(r.phone),
    email: str(r.email),
    userId: strOrNull(r.user_id),
    active: r.active !== false,
  };
}

export function toProject(r: Row): Project {
  return {
    id: r.id as string,
    code: str(r.code),
    name: str(r.name),
    place: str(r.place),
    active: r.active !== false,
    createdAt: time(r.created_at) ?? 0,
  };
}

export function toLocation(r: Row): Location {
  return {
    id: r.id as string,
    kind: r.kind === 'bil' ? 'bil' : 'forrad',
    name: str(r.name),
    regNumber: str(r.reg_number),
    driverId: strOrNull(r.driver_id),
    active: r.active !== false,
    sort: num(r.sort),
  };
}

export function toTool(r: Row): Tool {
  return {
    id: r.id as string,
    number: str(r.number),
    name: str(r.name),
    category: str(r.category),
    brand: str(r.brand),
    model: str(r.model),
    serial: str(r.serial),
    purchasePrice: num(r.purchase_price),
    purchaseDate: strOrNull(r.purchase_date),
    notes: str(r.notes),
    homeLocationId: strOrNull(r.home_location_id),
    status: (['inne', 'ute', 'service', 'saknas'].includes(r.status as string) ? r.status : 'inne') as ToolStatus,
    locationId: strOrNull(r.location_id),
    holderId: strOrNull(r.holder_id),
    projectId: strOrNull(r.project_id),
    since: time(r.since),
    outSince: time(r.out_since),
    damageNote: strOrNull(r.damage_note),
    damageAt: time(r.damage_at),
    createdAt: time(r.created_at) ?? 0,
  };
}

export function toEvent(r: Row): ToolEvent {
  return {
    id: r.id as string,
    toolId: r.tool_id as string,
    type: r.type as EventType,
    personId: strOrNull(r.person_id),
    projectId: strOrNull(r.project_id),
    fromPersonId: strOrNull(r.from_person_id),
    locationId: strOrNull(r.location_id),
    note: strOrNull(r.note),
    photos: Array.isArray(r.photos) ? (r.photos as string[]) : [],
    byUserId: strOrNull(r.by_user_id),
    byPersonId: strOrNull(r.by_person_id),
    ts: time(r.created_at) ?? 0,
  };
}

export function toConsumable(r: Row): Consumable {
  return {
    id: r.id as string,
    name: str(r.name),
    articleNumber: str(r.article_number),
    unit: str(r.unit) || 'st',
    stock: num(r.stock),
    reorderLevel: num(r.reorder_level),
    categories: Array.isArray(r.categories) ? (r.categories as string[]) : [],
    supplier: str(r.supplier),
    notifiedAt: time(r.notified_at),
  };
}

export function toMovement(r: Row): Movement {
  return {
    id: r.id as string,
    consumableId: r.consumable_id as string,
    type: r.type as MovementType,
    delta: num(r.delta),
    personId: strOrNull(r.person_id),
    projectId: strOrNull(r.project_id),
    toolEventId: strOrNull(r.tool_event_id),
    note: strOrNull(r.note),
    byUserId: strOrNull(r.by_user_id),
    ts: time(r.created_at) ?? 0,
  };
}

/** The roles that look after the register. What Förråd may change is in roles.ts (may). */
export function canManage(role: string | null, superAdmin = false) {
  return superAdmin || role === 'admin' || role === 'forrad';
}

/** Categories offered when a tool is created. Free text is allowed too. */
export const DEFAULT_CATEGORIES = [
  'Rivningsrobot', 'Bilningshammare', 'Borrhammare', 'Kärnborr', 'Väggsåg', 'Wiresåg', 'Kapmaskin',
  'Vinkelslip', 'Sabelsåg', 'Skruvdragare', 'Dammsugare', 'Luftrenare', 'Fläkt', 'Elverk',
  'Kompressor', 'Laser', 'Minidumper', 'Stege', 'Mätinstrument', 'Övrigt',
];
