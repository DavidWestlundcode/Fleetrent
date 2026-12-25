import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { formatLeadSource } from '@/lib/attribution';
import { LEAD_FROM, LEAD_RECIPIENTS } from '@/lib/leads';
import { absoluteUrl } from '@/lib/seo';
import { createAdminClient } from '@/lib/supabase/admin';
import { formatSek, getCourse, PRICE_LIST } from '@/lib/truck-training/prices';
import {
  parseTrainingRequest, PLACES, TRAINING_LEAD_TYPE, TRAINING_PATH, travelCost, type TrainingRequest, type TravelCost,
} from '@/lib/truck-training/request';
import { truckLabel } from '@/lib/truck-training/trucks';

const FAILED = 'Förfrågan kunde inte skickas just nu.';

const TRAVEL_TEXT: Record<TravelCost, string> = {
  ingen: 'ingen kostnad tillkommer för kunden',
  tillkommer: 'tillkommer för kunden',
  'beror-pa-antal': 'beror på antalet deltagare',
};

/**
 * A quote request from /truckutbildning (body.type === TRAINING_LEAD_TYPE). Saved in `leads` and
 * mailed to the sales inbox like the other leads. Nothing is sent to the customer.
 *
 * It counts as received when the sales inbox has it. No page in FleetOS lists the leads table, so
 * a request that was only saved there would leave the customer waiting for an answer.
 */
export async function receiveTrainingLead(body: Record<string, unknown>) {
  // Honeypot: people never see this field. An honest error rather than a fake success, in case a
  // password manager filled it in for a real customer.
  if (body.website) return NextResponse.json({ error: FAILED }, { status: 400 });

  const parsed = parseTrainingRequest(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: 'Några uppgifter behöver rättas.', fields: parsed.errors }, { status: 400 });
  }

  const lead = parsed.data;
  const id = requestId(lead);
  const details = describe(lead, body.source);
  const [saved, mailed] = await Promise.all([save(id, lead, details), mail(id, lead, details)]);
  if (!mailed) return NextResponse.json({ error: FAILED }, { status: 502 });
  return NextResponse.json({ ok: true, duplicate: saved === 'duplicate' });
}

/**
 * The same request on the same day always gets the same id, so a double click, a retry after a
 * lost answer or a second try after an error is still one lead: the id is the primary key in
 * `leads` and the idempotency key at Resend.
 */
function requestId(lead: TrainingRequest): string {
  const day = new Date().toISOString().slice(0, 10);
  const h = createHash('sha256').update(JSON.stringify([TRAINING_LEAD_TYPE, day, lead])).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

function subjectFor({ company, city, participants }: TrainingRequest): string {
  const count = participants === null ? 'okänt antal deltagare' : `${participants} deltagare`;
  return `Truckutbildning – ${company} – ${city} – ${count}`;
}

/** The need, one fact per line. Contact details are left out: they have columns of their own. */
function describe(lead: TrainingRequest, source: unknown): string {
  const travel = travelCost(lead.place, lead.participants);
  const trucks = lead.trucks.map((t) => (t === 'annan' && lead.otherTruck ? `Annan trucktyp: ${lead.otherTruck}` : truckLabel(t)));
  const courses = lead.courses.map((c) => `${getCourse(c).name} (${formatSek(getCourse(c).price)} per deltagare exkl. moms)`);
  const facts = [
    'Ärende: Truckutbildning, offertförfrågan',
    `Ort: ${lead.city}`,
    `Antal deltagare: ${lead.participants ?? 'vet inte än'}`,
    `Plats: ${PLACES.find((p) => p.id === lead.place)!.label}`,
    travel && `Utbildarens resa och logi: ${TRAVEL_TEXT[travel]}`,
    `Utbildning: ${courses.length ? `${courses.join(', ')}, prislista ${PRICE_LIST.year}` : 'inte vald'}`,
    `Trucktyper: ${trucks.length ? trucks.join(', ') : 'inte valda'}`,
    lead.period && `Önskad period: ${lead.period}`,
  ].filter(Boolean).join('\n');
  return [
    facts,
    lead.message && `Meddelande:\n${lead.message}`,
    [`Sida: ${absoluteUrl(TRAINING_PATH)}`, formatLeadSource(source)].filter(Boolean).join('\n'),
  ].filter(Boolean).join('\n\n');
}

const TIMED_OUT = Symbol('timed out');
const withLimit = <T,>(work: PromiseLike<T>, ms: number) => {
  let timer: ReturnType<typeof setTimeout>;
  const limit = new Promise<typeof TIMED_OUT>((resolve) => { timer = setTimeout(() => resolve(TIMED_OUT), ms); });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
};

// Supabase sometimes never answers (see lib/supabase/resilient-fetch). The fixed id makes this
// insert safe to repeat, so it gets a time limit and a second try.
async function save(id: string, lead: TrainingRequest, details: string): Promise<'saved' | 'duplicate' | 'failed'> {
  try {
    for (const [attempt, ms] of [4000, 6000].entries()) {
      const { error } = await createAdminClient().from('leads').insert({
        id,
        name: lead.name,
        company: lead.company,
        // Both columns are required in the table, but the customer only has to give one of them.
        email: lead.email,
        phone: lead.phone,
        machines: '',
        message: details,
      }).abortSignal(AbortSignal.timeout(ms));
      if (!error) return 'saved';
      // Already there. On the second try it was probably our own first one that got through.
      if (error.code === '23505') return attempt === 0 ? 'duplicate' : 'saved';
      console.error('[lead] Training lead not saved:', error.message);
      if (error.code) break; // The database answered and said no: trying again won't help.
    }
  } catch (e) {
    console.error('[lead] Training lead not saved:', e instanceof Error ? e.message : e);
  }
  return 'failed';
}

async function mail(id: string, lead: TrainingRequest, details: string): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error('[lead] RESEND_API_KEY missing, training lead not sent');
    return false;
  }
  const message = {
    from: LEAD_FROM,
    to: LEAD_RECIPIENTS,
    ...(lead.email && { replyTo: lead.email }),
    subject: subjectFor(lead),
    text: [
      `Företag: ${lead.company}`,
      `Kontaktperson: ${lead.name}`,
      `E-post: ${lead.email || 'inte angiven'}`,
      `Telefon: ${lead.phone || 'inte angiven'}`,
      '',
      details,
      '',
      lead.email
        ? 'Svara på det här mejlet så går svaret direkt till kunden.'
        : 'Kunden har bara lämnat telefonnummer, så ring upp.',
    ].join('\n'),
  };

  const resend = new Resend(apiKey);
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await withLimit(resend.emails.send(message, { idempotencyKey: `${TRAINING_LEAD_TYPE}/${id}` }), 10_000);
    if (result === TIMED_OUT) {
      console.error('[lead] Resend did not answer in time');
      return false;
    }
    if (!result.error) return true;
    // Same key, other text (e.g. another traffic source after a reload): the first mail went out.
    if (result.error.name === 'invalid_idempotent_request') return true;
    // An identical request is being sent right now: wait for its result, then ask again.
    if (result.error.name !== 'concurrent_idempotent_requests') {
      console.error('[lead] Failed to send training lead:', result.error.name, result.error.message);
      return false;
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  return false;
}
