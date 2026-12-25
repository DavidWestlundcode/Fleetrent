import type { Metadata } from 'next';
import { ArrowUpRight } from 'lucide-react';
import PublicHeader from '@/components/public/PublicHeader';
import PublicFooter from '@/components/public/PublicFooter';
import Breadcrumbs from '@/components/public/Breadcrumbs';
import JsonLd from '@/components/public/JsonLd';
import { PrimaryCta, TextLink, sectionHeading, sectionHeadingDark, sectionLead, sectionLeadDark } from '@/components/public/Marketing';
import { pageMetadata, truckTrainingJsonLd } from '@/lib/seo';
import { COURSES, formatSek, getCourse, PRICE_LIST } from '@/lib/truck-training/prices';
import { FREE_TRAVEL_FROM, TRAINING_PATH } from '@/lib/truck-training/request';
import { QuoteProvider } from './QuoteProvider';
import QuoteForm from './QuoteForm';
import TruckPicker from './TruckPicker';

export const revalidate = 86400;

const DESCRIPTION = 'Se priser för truckkort A, A+B, C och D. Utbilda era förare i Västerås eller på er arbetsplats i Mälardalen med WTS Academy. Begär offert hos FleetOS.';

export const metadata: Metadata = pageMetadata({
  path: TRAINING_PATH,
  title: 'Truckutbildning i Mälardalen – truckkort A–D',
  description: DESCRIPTION,
  image: { url: `${TRAINING_PATH}/opengraph-image`, alt: 'Truckutbildning i Mälardalen för företag, truckkort A till D' },
});

/*
 * Who does what, and the wording has to keep it apart: FleetOS (DSE ENTERPRISE AB) takes the
 * request, quotes, keeps the contact and invoices. WTS Academy, part of WTS Machinery Solutions,
 * holds the training and is the ML-approved trainer. The employer issues the permit to operate.
 * Facts checked 2026-12-24 against wtsmachinery.se, MaskinLeverantörerna, TYA and AFS 2023:11.
 * No course dates, course length, periods of validity or response times: none are confirmed.
 *
 * Every amount comes from lib/truck-training/prices.ts.
 */

const AFS_URL = 'https://www.av.se/globalassets/filer/publikationer/foreskrifter/arbetsutrustning-och-personlig-skyddsutrustning-saker-anvandning-afs2023-11.pdf#page=29';

const example = { participants: 2, course: getCourse('ab') };
const topUp = getCourse('komplettering');

const inlineLink = 'font-semibold text-slate-900 underline decoration-slate-300 underline-offset-4 transition-colors hover:decoration-slate-900';

const PLANNING_EXAMPLE = [
  ['Ort', 'Eskilstuna'],
  ['Antal', '6 förare'],
  ['Truckar', 'Motviktstruck (B1) och skjutstativtruck (B3)'],
  ['Plats', 'Gemensam utbildning på lagret'],
];

const STEPS = [
  { title: 'Ni berättar om behovet', desc: 'Hur många ni är, var ni finns och vilka truckar ni kör. Vet ni inte allt går det bra ändå.' },
  { title: 'FleetOS skickar offert', desc: 'Ni får pris och förslag på tid. Datumet bokas först när vi har kommit överens.' },
  { title: 'Teori, praktik och prov', desc: 'Deltagarna gör teorin digitalt före praktiken. Sedan övar de på truck och gör prov med WTS Academy.' },
  { title: 'Godkända får intyg', desc: 'Utbildningsintyget visar vilka trucktyper deltagaren har utbildats och godkänts för.' },
];

const FAQS: { q: string; a: React.ReactNode }[] = [
  {
    q: 'Kan vi utbilda bara en person?',
    a: <>Ja. För en enstaka förare är Västerås ofta enklast. Utbildningen kan också hållas hos er, men då tillkommer utbildarens resa och logi. <a href="#plats" className={inlineLink}>Jämför platserna</a></>,
  },
  {
    q: 'Kan vi använda våra egna truckar?',
    a: <>Ja, när utbildningen hålls på er arbetsplats. Då ordnar ni även ett rum för genomgången. <a href="#hos-er" className={inlineLink}>Så fungerar det hos er</a></>,
  },
  {
    q: 'Vad gör vi om vi inte vet vilken behörighet vi behöver?',
    a: <>Välj ”Osäker” eller skriv vad ni kallar trucken, så föreslår vi rätt utbildning. Märke och modell räcker långt. <a href="#truckar" className={inlineLink}>Till truckväljaren</a></>,
  },
  {
    q: 'Kan en förare komplettera sitt truckkort?',
    a: <>Ja. Komplettering är för den som har truckkort och ska köra en ny trucktyp, och kostar {formatSek(topUp.price)} per deltagare exkl. moms enligt prislistan för {PRICE_LIST.year}. Vad som behövs beror på vilka trucktyper som redan finns på intyget, så skriv gärna det i förfrågan.</>,
  },
  {
    q: 'Räcker truckkortet för att få köra på jobbet?',
    a: <>Nej. Föraren behöver också ett personligt, skriftligt tillstånd från arbetsgivaren, eller från inhyraren om föraren är inhyrd. <a href="#kortillstand" className={inlineLink}>Skillnaden mellan truckkort och körtillstånd</a></>,
  },
  {
    q: 'Vem skickar offert och faktura?',
    a: 'Det gör FleetOS, genom DSE ENTERPRISE AB. Ni har kontakt med oss hela vägen. WTS Academy är en del av WTS Machinery Solutions, som är ML-godkänd truckutbildare, och håller själva utbildningen.',
  },
];

export default function TruckutbildningPage() {
  return (
    <QuoteProvider>
      <JsonLd data={truckTrainingJsonLd({ description: DESCRIPTION })} />
      <PublicHeader
        cta={{
          label: 'Få offert',
          href: '#offert',
          // On phones this is the button that follows along; it steps aside while the form is on screen.
          className: 'max-lg:group-data-form-in-view/quote:invisible max-lg:group-data-form-in-view/quote:opacity-0',
        }}
      />

      <main>
        <section className="px-4 pb-16 pt-24 sm:px-6 sm:pb-24 sm:pt-28">
          <div className="mx-auto max-w-6xl">
            <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)] lg:gap-14">
              <div>
                <Breadcrumbs crumbs={[{ name: 'Truckutbildning', path: TRAINING_PATH }]} className="mb-4 [&_a]:text-slate-600" />
                {/* Shown at once, without the .hero-copy entrance: text that fades in is not counted as the
                    largest paint, and the cookie banner, which waits for the script, took its place.
                    The heading is sized for two lines, so the banner leaves the quote button free on most screens. */}
                <h1 className="text-[clamp(30px,8.9vw,36px)] font-semibold leading-[1.06] tracking-[-0.035em] text-slate-950 text-balance sm:text-[46px] lg:text-[42px] xl:text-[50px]">
                  Truckutbildning i Mälardalen för företag
                </h1>
                <p className="mt-4 max-w-[54ch] text-[17px] leading-relaxed text-slate-600 text-pretty">
                  Behöver en ny medarbetare ta truckkort eller ska hela skiftet utbildas? Välj utbildning i Västerås eller på er arbetsplats i Mälardalen. Berätta hur många ni är och vilka truckar ni kör, så får ni ett förslag på upplägg, datum och pris.
                </p>
                <div className="mt-5">
                  <p className="text-[19px] font-semibold tracking-tight text-slate-950 tabular-nums">
                    Truckkort A {formatSek(getCourse('a').price)} · A+B {formatSek(getCourse('ab').price)}
                  </p>
                  <p className="mt-1 text-[14px] text-slate-600">Per deltagare, exkl. moms. Prislista {PRICE_LIST.year}.</p>
                </div>
                <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4">
                  <PrimaryCta href="#offert" data-knapp="hero">Få offert på truckutbildning</PrimaryCta>
                  <TextLink href="#priser" className="-my-3 py-3">Se priser och trucktyper</TextLink>
                </div>
                <p className="mt-8 max-w-[48ch] border-t border-slate-200 pt-5 text-[14.5px] leading-relaxed text-slate-600 text-pretty">
                  WTS Academy håller utbildningen enligt TLP 10. Ni får offert och faktura från FleetOS.
                </p>
              </div>

              <TruckPicker />
            </div>
          </div>
        </section>

        <section id="priser" aria-labelledby="priser-rubrik" className="border-t border-slate-100 px-4 py-20 sm:px-6 sm:py-28">
          <div className="mx-auto max-w-6xl">
            <div className="max-w-3xl">
              <h2 id="priser-rubrik" className={sectionHeading}>Vad kostar truckutbildning?</h2>
              <p className={sectionLead}>
                Bokstaven visar vilken sorts truck det gäller. A är ledstaplare och låglyftande truckar, B är höglyftande truckar, C är stora specialtruckar och D är dragtruckar.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 items-start gap-12 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)] lg:gap-16">
              <div>
                <table className="w-full border-collapse text-left">
                  <caption className="pb-4 text-left text-[15px] text-slate-600">
                    <span className="font-semibold text-slate-950">Prislista {PRICE_LIST.year}, WTS Academy.</span> Alla priser är per deltagare, exkl. moms.
                  </caption>
                  <thead>
                    <tr className="border-b border-slate-300 text-[13.5px] text-slate-600">
                      <th scope="col" className="py-2.5 pr-4 font-medium">Utbildning</th>
                      <th scope="col" className="py-2.5 text-right font-medium">Pris</th>
                      <th scope="col" className="w-[68px] py-2.5 sm:w-[92px]"><span className="sr-only">Välj till offerten</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {COURSES.map((c) => (
                      <tr key={c.id} className="border-b border-slate-200 align-top transition-colors duration-150 hover:bg-slate-50">
                        <th scope="row" abbr={c.name} className="py-4 pr-4 font-normal">
                          <span className="block text-[16px] font-semibold leading-snug text-slate-950 sm:text-[17px]">{c.name}</span>
                          <span className="mt-1 block max-w-[52ch] text-[14px] leading-snug text-slate-600 text-pretty">{c.desc}</span>
                        </th>
                        <td className="whitespace-nowrap py-4 text-right text-[16px] font-semibold leading-snug text-slate-950 tabular-nums sm:text-[17px]">
                          {formatSek(c.price)}
                        </td>
                        <td className="py-1.5 text-right">
                          <a
                            href="#offert" data-knapp="pristabell" data-utbildning={c.id}
                            className="inline-flex min-h-11 items-center px-2 text-[14.5px] font-semibold text-blue-700 underline decoration-blue-200 underline-offset-4 transition-colors hover:decoration-blue-700 sm:px-4"
                          >
                            Välj<span className="sr-only"> {c.name}</span>
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-5 max-w-[66ch] text-[14.5px] leading-relaxed text-slate-600 text-pretty">
                  Vilka trucktyper som ingår kommer vi överens om i offerten. Är ni osäkra på bokstaven räcker det att ni skriver vad trucken heter.
                </p>
              </div>

              <div className="space-y-10 lg:sticky lg:top-28">
                <section aria-labelledby="prisexempel" className="rounded-[1.25rem] bg-slate-50 p-6 ring-1 ring-slate-900/[0.05] sm:p-7">
                  <h3 id="prisexempel" className="text-[17px] font-semibold tracking-tight text-slate-950">Exempel: två nya medarbetare</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-slate-600 text-pretty">
                    Ett företag skickar två deltagare på utbildning {example.course.short} i Västerås.
                  </p>
                  <p className="mt-5 border-t border-slate-200 pt-5 text-[15px] text-slate-600 tabular-nums">
                    {example.participants} × {formatSek(example.course.price)} =
                  </p>
                  <p className="mt-1 text-[28px] font-semibold leading-tight tracking-[-0.02em] text-slate-950 tabular-nums">
                    {formatSek(example.participants * example.course.price)}{' '}
                    <span className="whitespace-nowrap text-[15px] font-normal tracking-normal text-slate-600">exkl. moms</span>
                  </p>
                </section>
                <div className="lg:px-7">
                  <h3 className="text-[17px] font-semibold tracking-tight text-slate-950">Större grupper får offert</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-slate-600 text-pretty">
                    Skriv hur många ni är, så räknar vi på hela gruppen.
                  </p>
                  <TextLink href="#offert" data-knapp="storre-grupp" className="-mb-3 mt-1 py-3">Få pris för en grupp</TextLink>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="plats" aria-labelledby="plats-rubrik" className="bg-slate-50 px-4 py-20 sm:px-6 sm:py-28">
          <div className="mx-auto max-w-6xl">
            <div className="max-w-3xl">
              <h2 id="plats-rubrik" className={sectionHeading}>I Västerås eller hos er?</h2>
              <p className={sectionLead}>
                Antalet förare brukar avgöra. En eller två åker enklast till Västerås. För en grupp kan utbildaren komma till er.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <section aria-labelledby="i-vasteras" className="flex flex-col rounded-[1.25rem] bg-white p-6 ring-1 ring-slate-900/[0.06] sm:p-9">
                <h3 id="i-vasteras" className="text-[22px] font-semibold tracking-tight text-slate-950">Truckutbildning i Västerås</h3>
                <p className="mt-4 text-[15.5px] leading-relaxed text-slate-600 text-pretty">
                  Passar när en eller ett par nya medarbetare ska ta truckkort. Utbildningen hålls hos WTS i Västerås, och från Köping och Enköping är det nära att skicka en förare dit.
                </p>
                <p className="mt-4 text-[15.5px] leading-relaxed text-slate-600 text-pretty">
                  FleetOS stämmer av plats och tid med WTS Academy och återkommer till er med ett förslag.
                </p>
                <div className="mt-auto pt-8">
                  <a
                    href="#offert" data-knapp="plats-vasteras" data-plats="vasteras"
                    className="inline-flex min-h-12 items-center rounded-xl px-5 text-[15px] font-semibold text-slate-950 ring-1 ring-slate-300 transition-[background-color,transform] duration-150 ease-out-strong hover:bg-slate-50 active:scale-[0.97]"
                  >
                    Få förslag i Västerås
                  </a>
                </div>
              </section>

              <section id="hos-er" aria-labelledby="hos-er-rubrik" className="flex scroll-mt-24 flex-col rounded-[1.25rem] bg-white p-6 ring-1 ring-slate-900/[0.06] sm:p-9">
                <h3 id="hos-er-rubrik" className="text-[22px] font-semibold tracking-tight text-slate-950 text-balance">
                  Truckutbildning på er arbetsplats i Mälardalen
                </h3>
                <p className="mt-4 max-w-[60ch] text-[15.5px] leading-relaxed text-slate-600 text-pretty">
                  Gruppen tränar med era egna truckar, i den miljö där de ska arbeta. Ni ordnar truckarna och ett rum för genomgången.
                </p>
                <dl className="mt-6 grid grid-cols-1 gap-x-8 gap-y-4 border-t border-slate-200 pt-5 text-[15px] leading-relaxed sm:grid-cols-2">
                  <div>
                    <dt className="font-semibold text-slate-950">Från {FREE_TRAVEL_FROM} deltagare</dt>
                    <dd className="mt-1 text-slate-600 text-pretty">Ingen kostnad tillkommer för utbildarens resa och logi.</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-slate-950">Färre än {FREE_TRAVEL_FROM} deltagare</dt>
                    <dd className="mt-1 text-slate-600 text-pretty">Resa och logi tillkommer. Skicka gärna en förfrågan ändå.</dd>
                  </div>
                </dl>
                <div className="mt-auto pt-8">
                  <PrimaryCta href="#offert" data-knapp="plats-hos-er" data-plats="hos-er">Få förslag för vår grupp</PrimaryCta>
                </div>
              </section>
            </div>

            <section aria-labelledby="planeringsexempel" className="mt-4 rounded-[1.25rem] p-6 ring-1 ring-slate-900/[0.09] sm:px-9 sm:py-7">
              <h3 id="planeringsexempel" className="text-[17px] font-semibold tracking-tight text-slate-950 text-balance">Planeringsexempel: ett lager med sex förare</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-slate-600 text-pretty">Så kan förfrågan se ut när en hel grupp ska utbildas tillsammans.</p>
              <dl className="mt-5 grid grid-cols-1 gap-x-8 gap-y-4 border-t border-slate-200 pt-5 text-[15px] leading-snug sm:grid-cols-2 lg:grid-cols-[1fr_1fr_2.2fr_1.6fr]">
                {PLANNING_EXAMPLE.map(([term, value]) => (
                  <div key={term}>
                    <dt className="text-[13.5px] text-slate-600">{term}</dt>
                    <dd className="mt-1 font-semibold text-slate-950 text-pretty">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        </section>

        <section id="sa-gar-det-till" aria-labelledby="steg-rubrik" className="px-4 py-20 sm:px-6 sm:py-28">
          <div className="mx-auto max-w-6xl">
            <h2 id="steg-rubrik" className={`${sectionHeading} max-w-3xl`}>Från förfrågan till utbildningsintyg</h2>
            <ol className="mt-12 grid grid-cols-1 gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map(({ title, desc }, i) => (
                <li key={title} className="border-t-2 border-slate-950 pt-5">
                  <h3 className="text-[17px] font-semibold tracking-tight text-slate-950">
                    <span className="tabular-nums">{i + 1}.</span> {title}
                  </h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-slate-600 text-pretty">{desc}</p>
                </li>
              ))}
            </ol>

            <section id="kortillstand" aria-labelledby="kortillstand-rubrik" className="mt-20 scroll-mt-24 grid grid-cols-1 gap-8 rounded-[1.25rem] bg-slate-50 p-6 ring-1 ring-slate-900/[0.05] sm:p-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
              <h2 id="kortillstand-rubrik" className="text-[26px] font-semibold leading-[1.15] tracking-[-0.02em] text-slate-950 text-balance sm:text-[30px]">
                Truckkort och körtillstånd är inte samma sak
              </h2>
              <div className="max-w-[66ch] space-y-4 text-[15.5px] leading-relaxed text-slate-700 text-pretty">
                <p>
                  Den som kör truck på jobbet ska ha dokumenterade teoretiska och praktiska kunskaper. Utbildningsintyget, som ofta kallas truckkort, kan dokumentera dem. Utbildningen följer TLP 10, som är branschens riktlinjer för vad en truckförare ska kunna.
                </p>
                <p>
                  Föraren ska också ha ett personligt, skriftligt tillstånd för de trucktyper och arbetsuppgifter det gäller. Arbetsgivaren utfärdar tillståndet. Är föraren inhyrd för att köra truck i er verksamhet är det ni, som hyr in, som utfärdar det.
                </p>
                <p className="text-[13.5px] text-slate-600">
                  Källa:{' '}
                  <a href={AFS_URL} target="_blank" rel="noopener" className="underline decoration-slate-300 underline-offset-4 transition-colors hover:decoration-slate-900">
                    Arbetsmiljöverket, AFS 2023:11, <span className="whitespace-nowrap">4 kap. 16–17 §§</span>
                    <ArrowUpRight className="ml-1 inline size-3.5" strokeWidth={2} aria-hidden="true" />
                    <span className="sr-only"> (pdf, öppnas i ny flik)</span>
                  </a>
                </p>
              </div>
            </section>
          </div>
        </section>

        <section id="fragor" aria-labelledby="fragor-rubrik" className="border-t border-slate-100 px-4 py-20 sm:px-6 sm:py-28">
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16">
            <h2 id="fragor-rubrik" className="text-[32px] font-semibold leading-[1.1] tracking-[-0.025em] text-slate-950 text-balance sm:text-[40px] lg:sticky lg:top-28 lg:self-start">
              Vanliga frågor om truckutbildning
            </h2>
            <dl className="divide-y divide-slate-200 border-y border-slate-200">
              {FAQS.map(({ q, a }) => (
                <div key={q} className="grid grid-cols-1 gap-2 py-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-8">
                  <dt className="text-[15.5px] font-semibold text-slate-950 text-pretty">{q}</dt>
                  <dd className="text-[15px] leading-relaxed text-slate-600 text-pretty">{a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="offert" aria-labelledby="offert-rubrik" className="bg-ink px-4 py-20 sm:px-6 sm:py-28">
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <h2 id="offert-rubrik" className={sectionHeadingDark}>Få pris och förslag på datum</h2>
              <p className={sectionLeadDark}>
                Ni får en offert från FleetOS. Datumet bokas först när vi kommit överens, så förfrågan binder er inte till något.
              </p>
              <p className="mt-6 text-[15px] leading-relaxed text-ice text-pretty">
                Vill ni hellre mejla? Skriv till{' '}
                <a href="mailto:david@fleetos.se?subject=Offert%20p%C3%A5%20truckutbildning" className="font-semibold text-white underline decoration-white/40 underline-offset-4 hover:decoration-white">david@fleetos.se</a>.
              </p>
            </div>
            <QuoteForm />
          </div>
        </section>
      </main>

      <PublicFooter />
    </QuoteProvider>
  );
}
