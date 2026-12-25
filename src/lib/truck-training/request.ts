import { COURSES, type CourseId } from './prices';
import { TRUCK_CHOICES, type TruckChoice } from './trucks';

// The quote request on /truckutbildning. Validation is shared: the form uses it for its messages
// and POST /api/lead runs the same checks again on the server.

export const TRAINING_PATH = '/truckutbildning';

/** `type` in the body of POST /api/lead. Keeps these requests apart from demo and trial leads. */
export const TRAINING_LEAD_TYPE = 'truckutbildning';

export const PLACES = [
  { id: 'vasteras', label: 'I Västerås' },
  { id: 'hos-er', label: 'På vår arbetsplats' },
  { id: 'rad', label: 'Vill ha råd' },
] as const;
export type PlaceId = (typeof PLACES)[number]['id'];

/** At the customer's site, WTS adds no cost for the trainer's travel and lodging from this many participants. */
export const FREE_TRAVEL_FROM = 6;

export type TravelCost = 'ingen' | 'tillkommer' | 'beror-pa-antal';

/** Travel and lodging only concerns training at the customer's site. null: nothing to say about it. */
export function travelCost(place: PlaceId, participants: number | null): TravelCost | null {
  if (place !== 'hos-er') return null;
  if (participants === null) return 'beror-pa-antal';
  return participants >= FREE_TRAVEL_FROM ? 'ingen' : 'tillkommer';
}

export type TrainingRequest = {
  company: string;
  name: string;
  city: string;
  /** null: "Vet inte än". */
  participants: number | null;
  /** At least one of email and phone is filled in. */
  email: string;
  phone: string;
  place: PlaceId;
  courses: CourseId[];
  trucks: TruckChoice[];
  otherTruck: string;
  period: string;
  message: string;
};

export type RequestField = 'company' | 'name' | 'city' | 'participants' | 'email' | 'phone' | 'contact';
export type FieldErrors = Partial<Record<RequestField, string>>;

export const MAX_LENGTH = {
  company: 200, name: 120, city: 100, participants: 4, email: 200, phone: 30, otherTruck: 200, period: 120, message: 2000,
} as const;
const MAX_PARTICIPANTS = 999;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Digits with the usual separators, at least six digits: "021-12 34 56", "+46 (0)70 123 45 67". */
const isPhone = (v: string) => /^[+\d\s\-()./]+$/.test(v) && v.replace(/\D/g, '').length >= 6;

/** One line of text: control characters and runs of whitespace become a single space. */
const line = (v: unknown, max: number) =>
  typeof v === 'string' ? v.replace(/[\s\p{Cc}]+/gu, ' ').trim().slice(0, max) : '';
/** Free text: keeps its line breaks. */
const text = (v: unknown, max: number) =>
  typeof v === 'string'
    ? v.replace(/\r\n?/g, '\n').replace(/[^\n\P{Cc}]+/gu, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max)
    : '';
/** Known ids only, once each and in the order of `all`. */
const pick = <T extends string>(v: unknown, all: readonly { id: T }[]): T[] =>
  Array.isArray(v) ? all.filter((o) => v.includes(o.id)).map((o) => o.id) : [];

/**
 * Checks and cleans what the form sent. `participants` is the text from the field, and
 * `participantsUnknown` is true when "Vet inte än" is ticked.
 */
export function parseTrainingRequest(raw: Record<string, unknown>):
  { ok: true; data: TrainingRequest } | { ok: false; errors: FieldErrors } {
  const errors: FieldErrors = {};

  const company = line(raw.company, MAX_LENGTH.company);
  const name = line(raw.name, MAX_LENGTH.name);
  const city = line(raw.city, MAX_LENGTH.city);
  if (!company) errors.company = 'Skriv företagets namn.';
  if (!name) errors.name = 'Skriv namnet på en kontaktperson.';
  if (!city) errors.city = 'Skriv vilken ort det gäller.';

  let participants: number | null = null;
  if (raw.participantsUnknown !== true) {
    const typed = line(String(raw.participants ?? ''), 20);
    participants = /^\d+$/.test(typed) ? Number(typed) : null;
    if (!typed) errors.participants = 'Skriv antal deltagare eller välj Vet inte än.';
    else if (participants === null || participants < 1) errors.participants = 'Skriv antalet med siffror, till exempel 4.';
    else if (participants > MAX_PARTICIPANTS) errors.participants = `Skriv ett antal upp till ${MAX_PARTICIPANTS}.`;
  }

  const email = line(raw.email, MAX_LENGTH.email).toLowerCase();
  const phone = line(raw.phone, MAX_LENGTH.phone);
  if (!email && !phone) errors.contact = 'Fyll i e-post eller telefon så att vi kan svara.';
  if (email && !EMAIL_RE.test(email)) errors.email = 'Kontrollera e-postadressen, till exempel namn@foretag.se.';
  if (phone && !isPhone(phone)) errors.phone = 'Kontrollera telefonnumret. Skriv det med siffror.';

  if (Object.keys(errors).length) return { ok: false, errors };

  const trucks = pick(raw.trucks, TRUCK_CHOICES);
  return {
    ok: true,
    data: {
      company, name, city, participants, email, phone,
      place: PLACES.find((p) => p.id === raw.place)?.id ?? 'rad',
      courses: pick(raw.courses, COURSES),
      trucks,
      otherTruck: trucks.includes('annan') ? line(raw.otherTruck, MAX_LENGTH.otherTruck) : '',
      period: line(raw.period, MAX_LENGTH.period),
      message: text(raw.message, MAX_LENGTH.message),
    },
  };
}
