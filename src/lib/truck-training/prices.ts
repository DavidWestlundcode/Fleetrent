/*
 * WTS Academy's price list for truck training. The only source of amounts on /truckutbildning: the
 * intro, the price table, the worked example, the FAQ, the structured data and the quote request.
 * Whole kronor per participant, excluding VAT.
 *
 * NEW YEAR: when WTS has published the next list, change the amounts and `year` together, and set
 * a new lastModified for /truckutbildning in src/app/sitemap.ts. Never change only the year: that
 * would present old amounts as a new price list.
 */
export const PRICE_LIST = {
  year: 2026,
  courses: [
    {
      id: 'a', name: 'Truckförarutbildning A', short: 'A', price: 3400,
      desc: 'Till exempel ledstaplare (A2), låglyftande åktruck (A3) och låglyftare (A4)',
    },
    {
      id: 'ab', name: 'Truckförarutbildning A+B', short: 'A+B', price: 4250,
      desc: 'Som A, och till exempel motviktstruck (B1), höglyftande åkstaplare (B2) och skjutstativtruck (B3)',
    },
    {
      id: 'c', name: 'Truckförarutbildning C', short: 'C', price: 8200,
      desc: 'Specialtruckar, till exempel containertruck och sidlastare',
    },
    { id: 'd1', name: 'Truckförarutbildning D1', short: 'D1', price: 3400, desc: 'Drag- eller flaktruck' },
    { id: 'd2', name: 'Truckförarutbildning D2', short: 'D2', price: 8200, desc: 'Terminaldragtruck' },
    {
      id: 'komplettering', name: 'Komplettering av truckkort', short: 'Komplettering', price: 1500,
      desc: 'För förare som har truckkort och ska köra en ny trucktyp',
    },
    {
      id: 'repetition', name: 'Repetitionsutbildning', short: 'Repetition', price: 2500,
      desc: 'För förare som redan har utbildningsintyg',
    },
  ],
} as const;

export type Course = (typeof PRICE_LIST.courses)[number];
export type CourseId = Course['id'];

export const COURSES: readonly Course[] = PRICE_LIST.courses;

export function getCourse(id: CourseId): Course {
  return COURSES.find((c) => c.id === id)!;
}

const sek = new Intl.NumberFormat('sv-SE', { style: 'currency', currency: 'SEK', maximumFractionDigits: 0 });

/** "3 400 kr", with non-breaking spaces so an amount never splits over two lines. */
export const formatSek = (amount: number) => sek.format(amount);
