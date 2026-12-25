'use client';
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import { getLeadSource } from '@/lib/attribution';
import { trackTrainingLead, trackTrainingStep } from '@/lib/marketing';
import { COURSES, formatSek, getCourse } from '@/lib/truck-training/prices';
import {
  FREE_TRAVEL_FROM, MAX_LENGTH, parseTrainingRequest, PLACES, TRAINING_LEAD_TYPE, travelCost,
  type FieldErrors, type PlaceId, type RequestField,
} from '@/lib/truck-training/request';
import { TRUCK_CHOICES, truckLabel } from '@/lib/truck-training/trucks';
import { useQuote } from './QuoteProvider';

const MAILTO = `mailto:david@fleetos.se,elias@fleetos.se?subject=${encodeURIComponent('Offert på truckutbildning')}`;
/** The server gives up well before this, so an unanswered request means a lost connection. */
const ANSWER_LIMIT_MS = 30_000;

const label = 'block text-[14.5px] font-medium text-slate-800';
const control =
  'mt-1.5 block w-full scroll-mt-28 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 transition-shadow duration-150 '
  + 'focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/30 aria-invalid:border-red-600 aria-invalid:focus:ring-red-600/25 '
  + 'disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400';
const hintText = 'mt-1.5 text-[13.5px] leading-snug text-slate-600';
const pill =
  'group inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-slate-300 px-3.5 py-1.5 text-[14px] font-medium text-slate-700 transition-colors duration-150 hover:border-slate-400 '
  + 'has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue-600';

const optional = <span className="font-normal text-slate-500">(valfritt)</span>;

function ErrorText({ id, children }: { id: string; children?: string }) {
  if (!children) return null;
  return <p id={id} className="mt-1.5 text-[13.5px] font-medium leading-snug text-red-700">{children}</p>;
}

/** What the choice of place and number of participants means for the trainer's travel and lodging. */
function placeNote(place: PlaceId, participants: number | null): string {
  switch (travelCost(place, participants)) {
    case 'ingen':
      return `Ni är minst ${FREE_TRAVEL_FROM} deltagare, så det tillkommer ingen kostnad för utbildarens resa och logi.`;
    case 'tillkommer':
      return `Ni är färre än ${FREE_TRAVEL_FROM} deltagare, så utbildarens resa och logi tillkommer. Kostnaden står i offerten.`;
    case 'beror-pa-antal':
      return `Från ${FREE_TRAVEL_FROM} deltagare tillkommer ingen kostnad för utbildarens resa och logi. Är ni färre tillkommer den. Ni behöver inte veta antalet för att få en offert.`;
  }
  return place === 'vasteras'
    ? 'Vi stämmer av tid och plats i Västerås med WTS Academy och återkommer till er.'
    : 'Vi föreslår plats utifrån var ni finns, hur många ni är och vilka truckar ni kör.';
}

/** Reads the fields as they stand on the screen, also when the browser or autofill filled them in. */
function readForm(form: HTMLFormElement) {
  const data = new FormData(form);
  const one = (name: string) => String(data.get(name) ?? '');
  return {
    company: one('company'), name: one('name'), city: one('city'),
    participants: one('participants'), participantsUnknown: data.has('participantsUnknown'),
    email: one('email'), phone: one('phone'),
    place: one('place'), courses: data.getAll('courses'), trucks: data.getAll('trucks'), otherTruck: one('otherTruck'),
    period: one('period'), message: one('message'), website: one('website'),
  };
}

/** Which input to put the cursor in for each error, in the order they appear in the form. */
const FOCUS: [RequestField, string][] = [
  ['company', 'company'], ['name', 'name'], ['city', 'city'], ['participants', 'participants'],
  ['contact', 'email'], ['email', 'email'], ['phone', 'phone'],
];

type Status = 'editing' | 'sending' | 'sent';

export default function QuoteForm() {
  const { trucks, courses, place, toggleTruck, toggleCourse, setPlace, reset } = useQuote();
  const [status, setStatus] = useState<Status>('editing');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState('');
  const [answerTo, setAnswerTo] = useState('');
  const [participants, setParticipants] = useState('');
  const [unknown, setUnknown] = useState(false);

  const formRef = useRef<HTMLFormElement>(null);
  const thanksRef = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const started = useRef(false);
  const failedBefore = useRef(false);

  const syncParticipants = (form: HTMLFormElement) => {
    const { participants: typed, participantsUnknown } = readForm(form);
    // A disabled field is left out of the form data, so keep its text while "Vet inte än" is on.
    if (!participantsUnknown) setParticipants(typed.trim());
    setUnknown(participantsUnknown);
  };

  // The browser may have put back earlier values on a reload.
  useEffect(() => {
    const frame = requestAnimationFrame(() => { if (formRef.current) syncParticipants(formRef.current); });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (status === 'sent') thanksRef.current?.focus();
  }, [status]);

  const onInput = (e: React.FormEvent<HTMLFormElement>) => {
    if (!started.current) {
      started.current = true;
      trackTrainingStep('formular_start');
    }
    const { name } = e.target as HTMLInputElement;
    if (name === 'participants' || name === 'participantsUnknown') syncParticipants(e.currentTarget);
    const fixed: string[] = [name];
    if (name === 'participantsUnknown') fixed.push('participants');
    if (name === 'email' || name === 'phone') fixed.push('contact');
    if (fixed.some((field) => field in errors)) {
      setErrors(Object.fromEntries(Object.entries(errors).filter(([field]) => !fixed.includes(field))));
    }
  };

  const showErrors = (form: HTMLFormElement, found: FieldErrors) => {
    // Rendered before the focus moves, so a screen reader reads the message with the field.
    flushSync(() => setErrors(found));
    const first = FOCUS.find(([field]) => found[field]);
    if (first) (form.elements.namedItem(first[1]) as HTMLElement | null)?.focus();
  };

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy.current) return;
    const form = e.currentTarget;
    const values = readForm(form);
    setFailure('');
    const parsed = parseTrainingRequest(values);
    if (!parsed.ok) return showErrors(form, parsed.errors);

    busy.current = true;
    setErrors({});
    setStatus('sending');
    try {
      const res = await fetch('/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: TRAINING_LEAD_TYPE, ...values, source: getLeadSource() }),
        signal: AbortSignal.timeout(ANSWER_LIMIT_MS),
      });
      const answer = await res.json().catch(() => null);
      if (!res.ok || answer?.ok !== true) {
        failedBefore.current = true;
        setStatus('editing');
        if (answer?.fields) showErrors(form, answer.fields);
        setFailure(typeof answer?.error === 'string' ? answer.error : 'Förfrågan kunde inte skickas just nu.');
        return;
      }
      // One conversion per request. A duplicate was counted when it was first received, unless
      // that attempt ended in an error here.
      if (!answer.duplicate || failedBefore.current) trackTrainingLead();
      failedBefore.current = false;
      setAnswerTo(parsed.data.email || parsed.data.phone);
      setStatus('sent');
    } catch {
      failedBefore.current = true;
      setStatus('editing');
      setFailure('Vi fick inget svar, så vi vet inte om förfrågan kom fram.');
    } finally {
      busy.current = false;
    }
  };

  if (status === 'sent') {
    return (
      <div ref={thanksRef} tabIndex={-1} role="status" className="scroll-mt-28 rounded-[1.25rem] bg-white p-7 text-slate-900 outline-none sm:p-10">
        <span className="flex size-12 items-center justify-center rounded-full bg-jade">
          <Check className="size-6 text-ink" strokeWidth={3} aria-hidden="true" />
        </span>
        <p className="mt-6 text-[22px] font-semibold leading-snug tracking-tight text-pretty sm:text-[26px]">
          Tack! Vi har tagit emot er förfrågan och återkommer med förslag på upplägg och pris.
        </p>
        <p className="mt-4 text-[15.5px] leading-relaxed text-slate-600 text-pretty">
          Vi svarar till <span className="font-semibold text-slate-900 [overflow-wrap:anywhere]">{answerTo}</span>. Blev något fel?{' '}
          <a href={MAILTO} className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900">Mejla oss</a>.
        </p>
        <button
          type="button"
          onClick={() => { reset(); setParticipants(''); setUnknown(false); setStatus('editing'); }}
          className="mt-8 inline-flex min-h-11 items-center rounded-xl px-5 text-[14.5px] font-semibold text-slate-900 ring-1 ring-slate-300 transition-colors hover:bg-slate-50"
        >
          Skicka en ny förfrågan
        </button>
      </div>
    );
  }

  const count = unknown || !/^\d+$/.test(participants) ? null : Number(participants);
  const chosen = [...courses.map((c) => getCourse(c).name), ...trucks.map(truckLabel)];
  const sending = status === 'sending';
  const contactError = errors.contact ? 'offert-contact-fel' : '';

  const text = (name: 'company' | 'name' | 'city', title: string, autoComplete: string) => (
    <div>
      <label htmlFor={`offert-${name}`} className={label}>{title} *</label>
      <input
        id={`offert-${name}`} name={name} type="text" required autoComplete={autoComplete} maxLength={MAX_LENGTH[name]}
        aria-invalid={errors[name] ? true : undefined} aria-describedby={errors[name] ? `offert-${name}-fel` : undefined}
        className={control}
      />
      <ErrorText id={`offert-${name}-fel`}>{errors[name]}</ErrorText>
    </div>
  );

  return (
    // method="post": should the button be pressed before the script has loaded, nothing that was
    // typed ends up in the address bar.
    <form
      ref={formRef} method="post" action="/api/lead" noValidate onSubmit={onSubmit} onInput={onInput}
      aria-labelledby="offert-rubrik"
      className="rounded-[1.25rem] bg-white p-5 text-slate-900 sm:p-8"
    >
      <noscript>
        <p className="mb-6 rounded-xl bg-amber-50 p-4 text-[14.5px] text-amber-900">
          Formuläret behöver JavaScript. Mejla gärna er förfrågan till david@fleetos.se i stället.
        </p>
      </noscript>

      {/* Honeypot for bots: hidden from people and from screen readers. */}
      <div aria-hidden="true" className="hidden">
        <label>Webbplats <input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>

      <div className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
        {text('company', 'Företag', 'organization')}
        {text('name', 'Kontaktperson', 'name')}
        {text('city', 'Ort', 'address-level2')}

        <div>
          <label htmlFor="offert-participants" className={label}>Antal deltagare *</label>
          <div className="flex items-center gap-4">
            <div className="w-24 shrink-0">
              <input
                id="offert-participants" name="participants" type="text" inputMode="numeric" autoComplete="off" required
                maxLength={MAX_LENGTH.participants} disabled={unknown}
                aria-invalid={errors.participants ? true : undefined}
                aria-describedby={errors.participants ? 'offert-participants-fel' : undefined}
                className={`${control} tabular-nums`}
              />
            </div>
            <label className="mt-1.5 inline-flex min-h-11 cursor-pointer items-center gap-2.5 whitespace-nowrap text-[14.5px] text-slate-700">
              <input type="checkbox" name="participantsUnknown" className="size-[18px] shrink-0 accent-blue-600" />
              Vet inte än
            </label>
          </div>
          <ErrorText id="offert-participants-fel">{errors.participants}</ErrorText>
        </div>

        <div role="group" aria-labelledby="offert-contact" className="sm:col-span-2">
          <p id="offert-contact" className="text-[14.5px] text-slate-600">Fyll i e-post eller telefon, eller båda.</p>
          <div className="mt-3 grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
            <div>
              <label htmlFor="offert-email" className={label}>E-post</label>
              <input
                id="offert-email" name="email" type="email" autoComplete="email" maxLength={MAX_LENGTH.email}
                aria-invalid={errors.email || errors.contact ? true : undefined}
                aria-describedby={[contactError, errors.email && 'offert-email-fel'].filter(Boolean).join(' ') || undefined}
                className={control}
              />
              <ErrorText id="offert-email-fel">{errors.email}</ErrorText>
            </div>
            <div>
              <label htmlFor="offert-phone" className={label}>Telefon</label>
              <input
                id="offert-phone" name="phone" type="tel" autoComplete="tel" maxLength={MAX_LENGTH.phone}
                aria-invalid={errors.phone || errors.contact ? true : undefined}
                aria-describedby={[contactError, errors.phone && 'offert-phone-fel'].filter(Boolean).join(' ') || undefined}
                className={control}
              />
              <ErrorText id="offert-phone-fel">{errors.phone}</ErrorText>
            </div>
          </div>
          <ErrorText id="offert-contact-fel">{errors.contact}</ErrorText>
        </div>
      </div>

      <fieldset className="mt-7">
        <legend className={label}>Var vill ni ha utbildningen?</legend>
        <div className="mt-2 grid grid-cols-1 gap-2 min-[360px]:grid-cols-3">
          {PLACES.map((p) => (
            <label
              key={p.id}
              className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-slate-300 px-2 py-2 text-center text-[14.5px] font-medium leading-tight text-slate-700 transition-colors duration-150 hover:border-slate-400 has-checked:border-blue-600 has-checked:bg-blue-50 has-checked:text-blue-800 has-checked:ring-1 has-checked:ring-blue-600 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue-600"
            >
              <input type="radio" name="place" value={p.id} className="sr-only" checked={place === p.id} onChange={() => setPlace(p.id)} />
              {p.label}
            </label>
          ))}
        </div>
        <p role="status" className={`${hintText} mt-2.5 text-pretty`}>{placeNote(place, count)}</p>
      </fieldset>

      <details className="group/val mt-7 rounded-xl border border-slate-300">
        <summary className="block min-h-12 cursor-pointer list-none rounded-xl px-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 [&::-webkit-details-marker]:hidden">
          <span className="flex items-center justify-between gap-3">
            <span className={label}>Utbildning och trucktyper</span>
            <span className="inline-flex shrink-0 items-center gap-1 text-[14px] font-semibold text-blue-700">
              <span className="group-open/val:hidden">{chosen.length ? 'Ändra' : 'Välj'}</span>
              <span className="hidden group-open/val:inline">Stäng</span>
              <ChevronDown className="size-4 transition-transform duration-200 group-open/val:rotate-180" strokeWidth={2} aria-hidden="true" />
            </span>
          </span>
          {chosen.length ? (
            <span className="mt-2 flex flex-wrap gap-1.5 pb-0.5">
              {chosen.map((c) => (
                <span key={c} className="rounded-full bg-ink px-3 py-1 text-[13px] font-medium text-white">{c}</span>
              ))}
            </span>
          ) : (
            <span className="mt-0.5 block text-[13.5px] text-slate-600">Valfritt. Vi hjälper er gärna att välja.</span>
          )}
        </summary>
        <div className="border-t border-slate-200 px-4 pb-5 pt-4">
          <fieldset>
            <legend className="text-[14px] font-semibold text-slate-900">Utbildning</legend>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {COURSES.map((c) => (
                <label key={c.id} className={pill}>
                  <input type="checkbox" name="courses" value={c.id} className="sr-only" checked={courses.includes(c.id)} onChange={() => toggleCourse(c.id)} />
                  {c.short}
                  <span className="font-normal text-slate-500 group-has-checked:text-ice">{formatSek(c.price)}</span>
                </label>
              ))}
            </div>
            <p className={hintText}>Pris per deltagare, exkl. moms.</p>
          </fieldset>
          <fieldset className="mt-5">
            <legend className="text-[14px] font-semibold text-slate-900">Trucktyper</legend>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {TRUCK_CHOICES.map((t) => (
                <label key={t.id} className={pill}>
                  <input type="checkbox" name="trucks" value={t.id} className="sr-only" checked={trucks.includes(t.id)} onChange={() => toggleTruck(t.id)} />
                  {t.name}
                  {t.code && <span className="font-normal text-slate-500 group-has-checked:text-ice">{t.code}</span>}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </details>

      {trucks.includes('annan') && (
        <div className="mt-5">
          <label htmlFor="offert-other" className={label}>Vilken annan truck gäller det? {optional}</label>
          <input id="offert-other" name="otherTruck" type="text" autoComplete="off" maxLength={MAX_LENGTH.otherTruck} className={control} />
        </div>
      )}

      <div className="mt-5">
        <label htmlFor="offert-period" className={label}>Önskad period {optional}</label>
        <input
          id="offert-period" name="period" type="text" autoComplete="off" maxLength={MAX_LENGTH.period}
          aria-describedby="offert-period-tips" className={control}
        />
        <p id="offert-period-tips" className={hintText}>Till exempel i mars eller vecka 10 till 12.</p>
      </div>

      <div className="mt-5">
        <label htmlFor="offert-message" className={label}>Meddelande {optional}</label>
        <textarea
          id="offert-message" name="message" rows={3} maxLength={MAX_LENGTH.message}
          aria-describedby="offert-message-tips" className={`${control} resize-y`}
        />
        <p id="offert-message-tips" className={hintText}>
          Skriv gärna märke och modell på truckarna. Vi behöver inga personuppgifter om deltagarna.
        </p>
      </div>

      <div role="alert">
        {failure && (
          <div className="mt-6 rounded-xl bg-red-50 p-4 text-[14.5px] leading-relaxed text-red-900 ring-1 ring-red-200">
            <p className="font-semibold">{failure}</p>
            <p className="mt-1">
              Det ni har skrivit finns kvar. Försök igen, eller mejla{' '}
              <a href={MAILTO} className="font-semibold underline underline-offset-2">david@fleetos.se och elias@fleetos.se</a>.
            </p>
          </div>
        )}
      </div>

      <button
        type="submit" aria-disabled={sending || undefined}
        className="mt-7 flex min-h-[52px] w-full cursor-pointer items-center justify-center rounded-xl bg-blue-600 px-6 text-[16px] font-semibold text-white transition-[background-color,transform] duration-150 ease-out-strong hover:bg-blue-700 active:scale-[0.99] aria-disabled:cursor-progress aria-disabled:bg-blue-800"
      >
        {sending ? 'Skickar…' : 'Skicka offertförfrågan'}
      </button>
      <p className="mt-4 text-[13.5px] leading-relaxed text-slate-600 text-pretty">
        FleetOS använder uppgifterna för att svara på er förfrågan. Läs mer i vår{' '}
        <a href="/integritetspolicy" target="_blank" rel="noopener" className="font-medium text-slate-900 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900">
          integritetspolicy<span className="sr-only"> (öppnas i ny flik)</span>
        </a>.
      </p>
    </form>
  );
}
