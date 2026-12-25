'use client';
import { ArrowRight, Check } from 'lucide-react';
import TruckIcon from '@/components/public/TruckIcon';
import { type CourseId } from '@/lib/truck-training/prices';
import { guideFor, OTHER_CHOICES, TRUCKS } from '@/lib/truck-training/trucks';
import { useQuote } from './QuoteProvider';

const EXISTING_CARD: { id: CourseId; label: string }[] = [
  { id: 'komplettering', label: 'Ja, ska köra en ny trucktyp' },
  { id: 'repetition', label: 'Ja, behöver repetera' },
];

// The checkbox is hidden visually; the whole tile is its label. Colours of the pictogram and how
// far its forks lift come from the custom properties (see .truck-* in globals.css).
const tile =
  'group relative flex cursor-pointer items-center rounded-[14px] bg-white/[0.06] ring-1 ring-white/10 transition-[background-color,box-shadow] duration-200 hover:bg-white/[0.11] '
  + 'has-checked:bg-white has-checked:ring-white has-checked:[--truck:var(--color-ink)] has-checked:[--truck-load:var(--color-blue-600)] has-checked:[--truck-rise:-5px] '
  + 'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-white';
const tileText = 'text-[14.5px] font-semibold leading-snug text-white transition-colors duration-200 group-has-checked:text-ink';

function Tick({ className = '' }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`flex size-[20px] shrink-0 items-center justify-center rounded-full ring-1 ring-white/30 transition-colors duration-200 group-has-checked:bg-jade group-has-checked:ring-jade ${className}`}>
      <Check className="size-3 text-ink opacity-0 transition-opacity duration-150 group-has-checked:opacity-100" strokeWidth={3.5} />
    </span>
  );
}

/** "Vilka truckar kör ni?": optional, and everything picked here is already filled in at the form. */
export default function TruckPicker() {
  const { trucks, courses, suggested, toggleTruck, toggleCourse } = useQuote();
  const guide = guideFor(trucks, suggested ? [] : courses);

  return (
    <section id="truckar" aria-labelledby="truckar-rubrik" className="scroll-mt-24 rounded-[1.25rem] bg-ink p-4 sm:p-6">
      <h2 id="truckar-rubrik" className="text-[22px] font-semibold tracking-tight text-white sm:text-[24px]">
        Vilka truckar kör ni?
      </h2>
      <p className="mt-1 text-[14.5px] leading-relaxed text-ice text-pretty">
        Välj en eller flera, om ni vet. Valen följer med till offerten.
      </p>

      <div role="group" aria-labelledby="truckar-rubrik" className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {TRUCKS.map((t) => (
          <label key={t.id} className={`${tile} gap-4 py-2 pl-3 pr-3.5 sm:flex-col sm:items-start sm:gap-1.5 sm:px-3 sm:py-2.5`}>
            <input
              type="checkbox" name="pick-truck" value={t.id} className="sr-only"
              checked={trucks.includes(t.id)} onChange={() => toggleTruck(t.id)}
            />
            <TruckIcon id={t.id} className="h-auto w-[80px] shrink-0 sm:w-[100px]" />
            <span className={`${tileText} min-w-0`}>
              {t.name}{' '}
              <span className="whitespace-nowrap font-medium text-ice transition-colors duration-200 group-has-checked:text-blue-700">{t.code}</span>
              {'hint' in t && (
                <span className="block text-[12.5px] font-normal leading-[1.3] text-slate-300 group-has-checked:text-slate-600">{t.hint}</span>
              )}
            </span>
            <Tick className="ml-auto sm:absolute sm:right-3 sm:top-3" />
          </label>
        ))}
      </div>

      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {OTHER_CHOICES.map((o) => (
          <label key={o.id} className={`${tile} min-h-12 gap-3 px-3.5 py-2.5`}>
            <input
              type="checkbox" name="pick-truck" value={o.id} className="sr-only"
              checked={trucks.includes(o.id)} onChange={() => toggleTruck(o.id)}
            />
            <span className={tileText}>{o.name}</span>
            <Tick className="ml-auto" />
          </label>
        ))}
      </div>

      <div role="group" aria-labelledby="truckkort-fraga" className="mt-4">
        <p id="truckkort-fraga" className="text-[14.5px] font-semibold text-white">Har förarna redan truckkort?</p>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {EXISTING_CARD.map((c) => (
            <label key={c.id} className={`${tile} min-h-12 gap-3 px-3.5 py-2.5`}>
              <input
                type="checkbox" name="pick-course" value={c.id} className="sr-only"
                checked={courses.includes(c.id)} onChange={() => toggleCourse(c.id)}
              />
              <span className={tileText}>{c.label}</span>
              <Tick className="ml-auto" />
            </label>
          ))}
        </div>
      </div>

      <div className="mt-4 border-t border-white/10 pt-4">
        {/* Room for two lines, so the panel usually keeps its height while the advice changes. */}
        <p role="status" className="min-h-[44px] text-[14.5px] leading-[22px] text-white text-pretty">{guide.text}</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3">
          <a
            href="#offert"
            data-knapp="valjare"
            data-utbildning={guide.suggested.join(' ')}
            className="group/cta inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-[15px] font-semibold text-ink transition-[background-color,transform] duration-150 ease-out-strong hover:bg-slate-100 active:scale-[0.97]"
          >
            {guide.button}
            <ArrowRight className="size-4 transition-transform duration-200 ease-out-strong group-hover/cta:translate-x-0.5" strokeWidth={2} />
          </a>
          <p className="min-w-[230px] flex-1 text-[13px] leading-[1.45] text-ice text-pretty">
            Utbildningsintyget gäller de trucktyper som deltagaren har utbildats och godkänts för, inte automatiskt alla i samma kategori.
          </p>
        </div>
      </div>
    </section>
  );
}
