'use client';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { trackTrainingStep } from '@/lib/marketing';
import { COURSES, type CourseId } from '@/lib/truck-training/prices';
import { PLACES, type PlaceId } from '@/lib/truck-training/request';
import { coursesFor, TRUCK_CHOICES, type TruckChoice } from '@/lib/truck-training/trucks';

type Choices = {
  trucks: TruckChoice[];
  courses: CourseId[];
  place: PlaceId;
  /** The courses are the truck picker's suggestion: they follow the trucks until the visitor picks a course. */
  suggested: boolean;
};

type Quote = Choices & {
  toggleTruck: (id: TruckChoice) => void;
  toggleCourse: (id: CourseId) => void;
  setPlace: (id: PlaceId) => void;
  reset: () => void;
};

const NOTHING: Choices = { trucks: [], courses: [], place: 'rad', suggested: false };
const QuoteContext = createContext<Quote | null>(null);

export function useQuote(): Quote {
  const quote = useContext(QuoteContext);
  if (!quote) throw new Error('useQuote must be used inside QuoteProvider');
  return quote;
}

/** Known ids only, in the order of `all`, so the choices always read the same way. */
const inOrder = <T extends string>(all: readonly { id: T }[], ids: readonly string[]) =>
  all.map((o) => o.id).filter((id) => ids.includes(id));

const toggled = <T extends string>(all: readonly { id: T }[], current: readonly T[], id: T) =>
  inOrder(all, current.includes(id) ? current.filter((c) => c !== id) : [...current, id]);

/**
 * Wraps /truckutbildning and holds what the visitor picks on the way to the form: truck types,
 * courses and place. The page itself stays server-rendered. Every quote button is a plain link to
 * #offert in the server HTML, and its data attributes say what to fill in:
 *   data-knapp       where on the page it sits (for the click event)
 *   data-utbildning  course ids to pick, separated by spaces
 *   data-plats       place to pick
 */
export function QuoteProvider({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [choices, setChoices] = useState(NOTHING);
  const [formInView, setFormInView] = useState(false);

  useEffect(() => {
    // Boxes ticked before hydration on a slow connection, or put back by the browser on a reload,
    // are not in our state yet.
    const ticked = (name: string) =>
      [...root.current!.querySelectorAll<HTMLInputElement>(`input[name="${name}"]:checked`)].map((i) => i.value);
    // The trucks on the landing page link here with their type: /truckutbildning#b1.
    const linked = window.location.hash.slice(1);
    const trucks = inOrder(TRUCK_CHOICES, [...ticked('pick-truck'), ...ticked('trucks'), linked]);
    const courses = [...ticked('pick-course'), ...ticked('courses')];
    const place = ticked('place')[0];
    if (!trucks.length && !courses.length && (!place || place === NOTHING.place)) return;
    const frame = requestAnimationFrame(() => setChoices({
      suggested: false,
      trucks,
      courses: inOrder(COURSES, courses),
      place: PLACES.find((p) => p.id === place)?.id ?? NOTHING.place,
    }));
    return () => cancelAnimationFrame(frame);
  }, []);

  // On phones the header button follows the visitor down the page and steps aside at the form.
  useEffect(() => {
    const section = document.getElementById('offert');
    if (!section) return;
    const io = new IntersectionObserver(([e]) => setFormInView(e.isIntersecting), { rootMargin: '0px 0px -25% 0px' });
    io.observe(section);
    return () => io.disconnect();
  }, []);

  const quote = useMemo<Quote>(() => ({
    ...choices,
    toggleTruck: (id) => setChoices((c) => {
      const trucks = toggled(TRUCK_CHOICES, c.trucks, id);
      return { ...c, trucks, courses: c.suggested ? coursesFor(trucks) : c.courses };
    }),
    toggleCourse: (id) => setChoices((c) => ({ ...c, courses: toggled(COURSES, c.courses, id), suggested: false })),
    setPlace: (place) => setChoices((c) => ({ ...c, place })),
    reset: () => setChoices(NOTHING),
  }), [choices]);

  const onClick = (e: React.MouseEvent) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>('a[href="#offert"]');
    if (!link) return;
    const { utbildning, plats, knapp } = link.dataset;
    trackTrainingStep('offert_klick', knapp ?? 'sidhuvud');
    const courses = inOrder(COURSES, utbildning?.split(' ') ?? []);
    const place = PLACES.find((p) => p.id === plats)?.id;
    if (courses.length) setChoices((c) => ({ ...c, courses, suggested: knapp === 'valjare' }));
    if (place) setChoices((c) => ({ ...c, place }));
  };

  return (
    <QuoteContext value={quote}>
      <div
        ref={root}
        onClick={onClick}
        data-form-in-view={formInView ? '' : undefined}
        className="group/quote min-h-screen bg-white text-slate-900"
      >
        {children}
      </div>
    </QuoteContext>
  );
}
