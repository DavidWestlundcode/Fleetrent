'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import {
  CalendarClock, Camera, Check, FileText, Pause, PenLine, Play, QrCode, ReceiptText, Repeat, TrendingUp,
} from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { EVENT_TONES, type EventIcon, type EventTone } from '@/components/public/Marketing';
import FlowQrScene from '@/components/public/FlowQrScene';

/*
 * The whole FleetOS flow as one autoplaying walkthrough: a numbered list of steps (real text,
 * in the server HTML) beside a stage of real /demo screenshots. Two steps are drawn in code:
 * the QR return (FlowQrScene, a phone scanning a machine's label, drawn on request) and the
 * Fortnox hand-off. The stage is decorative (aria-hidden); everything it shows is said in the
 * step text.
 *
 * Facts, checked against the code (keep them in step if the app changes):
 * - Return via QR sets the order to "klar_for_fakturering"; NotificationPanel then shows
 *   "Klar för fakturering". Short-term orders get "Dags för delfaktura" on the last day of each
 *   rental month (needsPartialInvoice). For avtalshyra the cron creates the delfaktura on the
 *   last day of the calendar month and the panel shows "Delfaktura redo att skickas".
 * - Sending to Fortnox is a manual click by design; nothing is sent automatically.
 * - The toasts follow one demo order: FR-202605-4421, Toyota 8FBN25, Lindström Bygg AB,
 *   18 600 kr (src/app/demo/page.tsx), so the screenshots and the cards agree.
 */

type LayerId = 'maskiner' | 'order' | 'qr' | 'notiser' | 'fortnox';
/** Zoom: scale and the transform origin, in % of the layer box. */
type Cam = { s: number; x: number; y: number };
/** A highlight ring, in % of the layer box. */
type Mark = { left: number; top: number; width: number; height: number };
type Toast = { icon: EventIcon; tone: EventTone; title: string; meta: string };

type Step = {
  title: string;
  desc: string;
  layer: LayerId;
  cam: Cam;
  mark?: Mark;
  /** Ring around the notification bell (dashboard layer). */
  ping?: boolean;
  toasts: Toast[];
  /** Where the toasts sit on the stage. */
  at: string;
  /** When the first toast rises, in ms from the start of the step (default 650). */
  toastAt?: number;
  ms: number;
};

const STEPS: Step[] = [
  {
    title: 'Lägg upp maskinerna',
    desc: 'Fotografera typskylten så fyller AI i fabrikat, modell, serienummer och kapacitet. Finns maskinerna i Serviceprotokoll hämtas de därifrån.',
    layer: 'maskiner',
    cam: { s: 1.12, x: 0, y: 0 },
    mark: { left: 2.4, top: 10.6, width: 46.8, height: 29.6 },
    toasts: [{ icon: Camera, tone: 'blue', title: 'Uppgifter från typskylten', meta: 'Toyota 8FBN25 · 2 500 kg' }],
    at: 'right-3 bottom-3 sm:right-5 sm:bottom-5 items-end',
    ms: 7000,
  },
  {
    title: 'Skapa ordern',
    desc: 'Välj kund, anläggning och maskin. Prismallen räknar fram priset för perioden, och hyresavtalet kan skickas direkt till kunden för signering med BankID.',
    layer: 'order',
    cam: { s: 1.12, x: 0, y: 18 },
    mark: { left: 2.4, top: 34.2, width: 95.2, height: 8.4 },
    toasts: [
      { icon: FileText, tone: 'blue', title: 'Ny order', meta: 'FR-202605-4421 · Lindström Bygg AB' },
      { icon: PenLine, tone: 'jade', title: 'Avtalet signerat med BankID', meta: 'Sparat på ordern' },
    ],
    at: 'right-3 bottom-3 sm:right-5 sm:bottom-5 items-end',
    ms: 8000,
  },
  {
    title: 'Returnera med QR-kod',
    desc: 'Skanna maskinens QR-kod i mobilen och registrera drifttimmar, skick, foton och tillbehör. En skadad maskin går direkt till service.',
    layer: 'qr',
    cam: { s: 1, x: 50, y: 50 },
    toasts: [{ icon: QrCode, tone: 'jade', title: 'Retur registrerad via QR', meta: 'FR-202605-4421 · tillbaka i lager' }],
    // Bottom left, clear of the phone; it rises once the phone shows "Order avslutad!".
    at: 'bottom-3 sm:bottom-5 items-start',
    toastAt: 7900,
    ms: 10500,
  },
  {
    title: 'Notis när ordern kan faktureras',
    desc: 'När returen är registrerad blir ordern klar för fakturering, och ni får en notis i FleetOS om att den kan skickas vidare.',
    layer: 'notiser',
    cam: { s: 1, x: 100, y: 0 },
    ping: true,
    toasts: [{ icon: ReceiptText, tone: 'jade', title: 'Klar för fakturering', meta: 'FR-202605-4421 · Lindström Bygg AB' }],
    at: 'right-3 top-[11%] sm:right-5 items-end',
    ms: 7000,
  },
  {
    title: 'Delfaktura och avtalshyra',
    desc: 'Löper en hyra längre än en månad får ni en notis när det är dags för delfaktura. För avtalshyra skapar FleetOS delfakturan själv den sista dagen i varje månad, och ni får en notis när den är redo att granskas.',
    layer: 'notiser',
    cam: { s: 1, x: 100, y: 0 },
    ping: true,
    toasts: [
      { icon: CalendarClock, tone: 'amber', title: 'Dags för delfaktura', meta: 'FR-202606-0287 · Manitou MLT845' },
      { icon: Repeat, tone: 'jade', title: 'Delfaktura redo att skickas', meta: 'Avtalshyra · skapad automatiskt' },
    ],
    at: 'right-3 top-[11%] sm:right-5 items-end',
    ms: 8500,
  },
  {
    title: 'Skicka till Fortnox',
    desc: 'Ett klick gör ordern eller delfakturan till en order i Fortnox, med kund, hyresrader, artiklar, ordernummer och kostnadsställe. Fakturan och bokföringen sköts i Fortnox som vanligt.',
    layer: 'fortnox',
    cam: { s: 1, x: 50, y: 50 },
    toasts: [{ icon: Check, tone: 'jade', title: 'Skickad till Fortnox', meta: 'FR-202605-4421 · 18 600 kr' }],
    at: 'right-3 bottom-3 sm:right-5 sm:bottom-5 items-end',
    ms: 7500,
  },
  {
    title: 'Se vad varje maskin drar in',
    desc: 'Maskinkortet visar intäkter, antal uthyrningar och hur långt det är kvar till break-even. Statistiken jämför maskinerna mot inköp, leasing, försäkring och service.',
    layer: 'maskiner',
    cam: { s: 2, x: 0, y: 0 },
    mark: { left: 3.4, top: 33.2, width: 44.8, height: 6.2 },
    toasts: [{ icon: TrendingUp, tone: 'jade', title: '84 000 kr i intäkter', meta: 'Toyota 8FBN25 · 12 uthyrningar' }],
    at: 'right-3 bottom-3 sm:right-5 sm:bottom-5 items-end',
    ms: 7500,
  },
];

// Each layer box has its image's aspect ratio inside the 4:3 stage, so marks and zoom origins
// can be given in % of the screenshot. The dashboard is shifted so its app sidebar (the left
// 18.1%) falls outside the stage and only the content area shows.
// Quality must be one of images.qualities in next.config (75, 90): 90 keeps UI text crisp.
// Step 3 (QR) and step 6 (Fortnox) are drawn in code instead.
const LAYERS: { id: Exclude<LayerId, 'qr' | 'fortnox'>; src: string; box: string; sizes: string; quality: 75 | 90 }[] = [
  { id: 'maskiner', src: '/screens/maskiner-v2.png', box: 'left-0 w-full h-full', sizes: '(min-width: 1024px) 1000px, 150vw', quality: 90 },
  { id: 'order', src: '/screens/order-v2.png', box: 'left-0 w-full h-full', sizes: '(min-width: 1024px) 640px, 100vw', quality: 90 },
  { id: 'notiser', src: '/screens/dashboard-v2.png', box: 'left-[-22.1%] w-[122.1%] aspect-[16/10]', sizes: '(min-width: 1024px) 790px, 125vw', quality: 90 },
];

const FORTNOX_FIELDS = ['Kund', 'Hyresrader', 'Artiklar', 'Ordernummer', 'Kostnadsställe'];

/** The zoom a layer holds: from the active step, or else the last step that showed it. */
function camFor(layer: LayerId, active: number): Cam {
  for (let k = 0; k < STEPS.length; k++) {
    const step = STEPS[(active - k + STEPS.length) % STEPS.length];
    if (step.layer === layer) return step.cam;
  }
  return { s: 1, x: 0, y: 0 };
}

const REDUCED = '(prefers-reduced-motion: reduce)';
function subscribeReduced(cb: () => void) {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}

/** The animation class is only set while the step is active, so it replays on every visit. */
function FlowToast({ icon: Icon, tone, title, meta, on, delay }: Toast & { on: boolean; delay: number }) {
  return (
    <div
      className={`${on ? 'flow-toast' : ''} flex items-center gap-2 sm:gap-3 max-w-full rounded-xl sm:rounded-2xl bg-ink ring-1 ring-white/10 shadow-[0_18px_40px_-14px_rgba(0,0,0,0.75)] pl-1.5 pr-3 py-1.5 sm:pl-2.5 sm:pr-4 sm:py-2.5`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <span className={`flex items-center justify-center w-6 h-6 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl shrink-0 ${EVENT_TONES[tone]}`}>
        <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={2.25} />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block text-[11.5px] sm:text-[13px] font-semibold text-white">{title}</span>
        <span className="block mt-0.5 text-[10px] sm:text-[11.5px] text-slate-400">{meta}</span>
      </span>
    </div>
  );
}

export default function FlowTour() {
  const [active, setActive] = useState(0);
  // null until the visitor presses play/pause or picks a step; then their choice wins.
  const [choice, setChoice] = useState<boolean | null>(null);
  const [inView, setInView] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const reduced = useSyncExternalStore(subscribeReduced, () => window.matchMedia(REDUCED).matches, () => false);

  // Autoplay unless the visitor prefers reduced motion; it only runs while the tour is on screen.
  const playing = choice ?? !reduced;
  const running = playing && inView;

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const next = () => setActive((a) => (a + 1) % STEPS.length);
  const pick = (i: number) => {
    setActive(i);
    setChoice(false); // picking a step hands control to the visitor
  };

  const step = STEPS[active];

  return (
    <div ref={rootRef} className="mt-[76px] sm:mt-[80px] lg:mt-16 grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-6 lg:gap-14 lg:items-start">
      {/* Steps: the readable version of the whole flow */}
      <div>
        <ol className="border-b border-white/10">
          {STEPS.map((s, i) => {
            const on = i === active;
            return (
              <li key={s.title} aria-current={on ? 'step' : undefined} className="border-t border-white/10">
                <h3>
                  <button
                    type="button"
                    onClick={() => pick(i)}
                    className="group w-full min-h-[48px] flex items-center gap-4 py-3 text-left"
                  >
                    <span
                      aria-hidden="true"
                      className={`flex items-center justify-center w-7 h-7 rounded-full shrink-0 text-[12.5px] font-semibold tabular-nums transition-colors duration-300 ${on ? 'bg-jade text-ink' : 'ring-1 ring-white/20 text-slate-400 group-hover:text-white group-hover:ring-white/40'}`}
                    >
                      {i + 1}
                    </span>
                    <span className={`text-[16px] sm:text-[17px] font-semibold tracking-[-0.01em] transition-colors duration-300 ${on ? 'text-white' : 'text-slate-400 group-hover:text-white'}`}>
                      {s.title}
                    </span>
                  </button>
                </h3>
                <div className={`grid transition-[grid-template-rows] duration-500 ease-out-strong motion-reduce:transition-none ${on ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                  <div className="overflow-hidden">
                    <p className="pl-11 pb-4 text-[14.5px] text-slate-300 leading-relaxed text-pretty max-w-[54ch]">{s.desc}</p>
                  </div>
                </div>
                {on && playing && (
                  <div aria-hidden="true" className="ml-11 mb-4 -mt-1 h-[2px] rounded-full bg-white/10 overflow-hidden">
                    <span
                      key={active}
                      className="flow-progress block h-full rounded-full bg-jade"
                      style={{ animationDuration: `${s.ms}ms`, animationPlayState: running ? 'running' : 'paused' }}
                      onAnimationEnd={next}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        <div className="mt-5 flex items-center gap-4">
          <button
            type="button"
            onClick={() => setChoice(!playing)}
            aria-label={playing ? 'Pausa genomgången' : 'Spela upp genomgången'}
            className="inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-[13.5px] font-semibold text-white ring-1 ring-white/15 transition-colors duration-200 hover:bg-white/[0.06]"
          >
            {playing ? <Pause className="w-4 h-4" strokeWidth={2} /> : <Play className="w-4 h-4" strokeWidth={2} />}
            {playing ? 'Pausa' : 'Spela upp'}
          </button>
          <span className="text-[13px] text-slate-400 tabular-nums">Steg {active + 1} av {STEPS.length}</span>
        </div>
      </div>

      {/* Stage: decorative, real screenshots from /demo (the steps above say the same) */}
      <div className="order-first lg:order-none max-lg:sticky max-lg:top-[76px] sm:max-lg:top-[80px] max-lg:z-10 max-lg:-mx-4 max-lg:px-4 sm:max-lg:-mx-6 sm:max-lg:px-6 max-lg:pb-4 max-lg:bg-ink max-lg:before:absolute max-lg:before:inset-x-0 max-lg:before:bottom-full max-lg:before:h-[76px] sm:max-lg:before:h-[80px] max-lg:before:bg-ink">
        <div aria-hidden="true" className="rounded-[1.25rem] bg-white/[0.06] ring-1 ring-white/10 p-1.5 shadow-[0_40px_80px_-40px_rgba(0,0,0,0.85)]">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[14px] bg-white">
            {LAYERS.map((l) => {
              const on = step.layer === l.id;
              const cam = camFor(l.id, active);
              return (
                <div
                  key={l.id}
                  className={`flow-layer absolute top-0 ${l.box} ${on ? 'opacity-100' : 'opacity-0'}`}
                  style={{ transform: `scale(${cam.s})`, transformOrigin: `${cam.x}% ${cam.y}%` }}
                >
                  <Image src={l.src} alt="" fill sizes={l.sizes} quality={l.quality} className="object-cover object-left-top" />
                  {STEPS.map((s, i) => s.layer === l.id && s.mark && (
                    <span
                      key={i}
                      className={`absolute rounded-[8px] ${i === active ? 'flow-mark' : 'opacity-0 transition-opacity duration-300'}`}
                      style={{
                        left: `${s.mark.left}%`, top: `${s.mark.top}%`, width: `${s.mark.width}%`, height: `${s.mark.height}%`,
                        boxShadow: `0 0 0 ${2 / s.cam.s}px #5BC8A1, 0 0 0 ${7 / s.cam.s}px rgb(91 200 161 / 0.22)`,
                      }}
                    />
                  ))}
                  {l.id === 'notiser' && step.ping && (
                    <span key={active} className="flow-ping absolute left-[88.4%] top-[3.4%] w-[3.2%] aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-jade" />
                  )}
                </div>
              );
            })}

            {/* QR: someone scans the label on the machine and registers the return in the phone */}
            <div className={`flow-layer absolute inset-0 @container ${step.layer === 'qr' ? 'opacity-100' : 'opacity-0'}`}>
              <FlowQrScene play={step.layer === 'qr'} />
            </div>

            {/* Fortnox: the order travels from FleetOS to Fortnox, field by field */}
            <div className={`flow-layer absolute inset-0 bg-ink flex flex-col items-center justify-center gap-[8%] px-[8%] ${step.layer === 'fortnox' ? 'opacity-100' : 'opacity-0'}`}>
              <div className="dot-field-dark absolute inset-0" />
              <div className="relative w-full max-w-[440px] flex items-center gap-3">
                <span className="inline-flex items-center gap-2 shrink-0 rounded-xl bg-white px-3 sm:px-4 py-2 sm:py-2.5 text-[13px] sm:text-[15px] font-semibold text-slate-900">
                  <Logo size={16} decorative />
                  FleetOS
                </span>
                <span className="relative flex-1 h-[2px] rounded-full bg-white/15 overflow-hidden">
                  <span className="flow-pulse absolute inset-y-0 left-0 w-[30%] rounded-full bg-gradient-to-r from-jade/0 via-jade to-jade/0" />
                </span>
                <span className="inline-flex items-center shrink-0 rounded-xl bg-white px-3 sm:px-4 py-2 sm:py-2.5 text-[13px] sm:text-[15px] font-semibold text-slate-900">
                  Fortnox
                </span>
              </div>
              <ul className="relative flex flex-wrap justify-center gap-1.5 sm:gap-2 max-w-[420px]">
                {FORTNOX_FIELDS.map((f, i) => (
                  <li
                    key={f}
                    className={`inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] ring-1 ring-white/10 pl-1.5 pr-3 py-1 text-[11.5px] sm:text-[13px] font-medium text-white ${step.layer === 'fortnox' ? 'flow-chip' : 'opacity-0'}`}
                    style={{ animationDelay: `${250 + i * 160}ms` }}
                  >
                    <span className="flex items-center justify-center w-4 h-4 rounded-full bg-jade">
                      <Check className="w-2.5 h-2.5 text-ink" strokeWidth={3.5} />
                    </span>
                    {f}
                  </li>
                ))}
              </ul>
            </div>

            {/* Notifications for each step: the new ones rise in, the old ones fade out */}
            {STEPS.map((s, i) => (
              <div
                key={s.title}
                className={`absolute flex flex-col gap-1.5 sm:gap-2 left-3 sm:left-5 ${s.at} transition-opacity duration-300 ${i === active ? 'opacity-100' : 'opacity-0'}`}
              >
                {s.toasts.map((t, j) => (
                  <FlowToast key={t.title} {...t} on={i === active} delay={reduced ? j * 150 : (s.toastAt ?? 650) + j * 900} />
                ))}
              </div>
            ))}
          </div>
        </div>
        <p className="mt-3 text-[12px] text-slate-400">Med exempeldata från den interaktiva demon.</p>
      </div>
    </div>
  );
}
