import Link from 'next/link';
import { PrimaryCta, sectionHeadingBase } from '@/components/public/Marketing';
import TruckIcon from '@/components/public/TruckIcon';
import { formatSek, getCourse, PRICE_LIST } from '@/lib/truck-training/prices';
import { TRAINING_PATH } from '@/lib/truck-training/request';
import { TRUCKS, type TruckId } from '@/lib/truck-training/trucks';

/*
 * A truck of each kind on the warehouse floor. As the section scrolls into view the pallets go from
 * `low` to `high` (globals.css .truck-lineup). Both are in the drawing's own units, counted from
 * where the forks are drawn; only the trucks with a mast travel far.
 */
const LINE_UP: { id: TruckId; low: number; high: number }[] = [
  { id: 'a2', low: 17, high: -6 },
  { id: 'a4', low: 3, high: 0 },
  { id: 'b1', low: 10, high: -13 },
  { id: 'b3', low: 24, high: 0 },
  { id: 'c', low: 4, high: 0 },
  { id: 'd2', low: 3, high: 0 },
];

/** The landing page's way in to /truckutbildning. Each truck links there with its type already picked. */
export default function TruckTrainingSection() {
  return (
    <section aria-labelledby="truckutbildning-rubrik" className="bg-ice px-4 py-24 text-ink sm:px-6 sm:py-28">
      <div className="mx-auto max-w-6xl">
        <div className="grid grid-cols-1 gap-9 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-16">
          <div>
            <h2 id="truckutbildning-rubrik" className={sectionHeadingBase}>Behöver era förare truckkort?</h2>
            <p className="mt-5 max-w-[56ch] text-[16.5px] leading-relaxed text-ink/80 text-pretty">
              Vi ordnar truckutbildning för företag i Mälardalen. WTS Academy håller utbildningen i Västerås eller på er arbetsplats, och ni får offert och faktura från FleetOS.
            </p>
          </div>
          <div>
            <p className="text-[19px] font-semibold tracking-tight tabular-nums">
              Truckkort A {formatSek(getCourse('a').price)} · A+B {formatSek(getCourse('ab').price)}
            </p>
            <p className="mt-1 text-[14px] text-ink/80">Per deltagare, exkl. moms. Prislista {PRICE_LIST.year}.</p>
            <div className="mt-6">
              <PrimaryCta href={TRAINING_PATH}>Se priser och få offert</PrimaryCta>
            </div>
          </div>
        </div>

        <ul className="truck-lineup mt-16 grid grid-cols-2 gap-y-10 sm:grid-cols-3 lg:mt-20 lg:grid-cols-6">
          {LINE_UP.map(({ id, low, high }, i) => {
            const { name, code } = TRUCKS.find((t) => t.id === id)!;
            return (
              <li key={id} style={{ '--truck-low': `${low}px`, '--truck-rise': `${high}px`, '--i': i } as React.CSSProperties}>
                <Link
                  href={`${TRAINING_PATH}#${id}`}
                  className="group block rounded-[4px] [--truck-load:var(--color-blue-600)] [--truck:var(--color-ink)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
                >
                  {/* The drawing's ground is 6 units above its lower edge: 5 % of its width. */}
                  <span className="block overflow-hidden border-b-2 border-ink pr-4">
                    <TruckIcon id={id} className="-mb-[5%] h-auto w-full max-w-[176px]" />
                  </span>
                  <span className="mt-3 block pr-3 text-[15px] font-semibold leading-snug underline decoration-transparent underline-offset-4 transition-colors duration-150 group-hover:decoration-ink">
                    {name} <span className="whitespace-nowrap font-medium text-ink/70">{code}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="mt-9 text-[14.5px] text-ink/80 text-pretty">Välj trucken ni kör, så är den redan ifylld när ni ber om offert.</p>
      </div>
    </section>
  );
}
