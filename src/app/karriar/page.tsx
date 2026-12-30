import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import PublicLayout from '@/components/layout/PublicLayout';
import AnsokanForm from './AnsokanForm';

export const metadata: Metadata = pageMetadata({
  path: '/karriar',
  title: 'Karriär – jobba med FleetOS',
  description: 'Jobba med FleetOS. Vi söker en Account Manager inom B2B-försäljning, deltid på distans med provisionsbaserad ersättning. Ansök direkt på sidan.',
});

export const revalidate = 86400;

// Same ad as on Platsbanken (arbetsformedlingen.se/platsbanken/annonser/31838872): change both together.
export default function KarriarPage() {
  return (
    <PublicLayout title="Karriär" breadcrumbs={[{ name: 'Karriär', path: '/karriar' }]}>
      <p className="text-lg text-slate-500 mb-10">
        Vi är ett litet och fokuserat team som bygger produkter vi är stolta över. Just nu söker vi en Account Manager.
      </p>

      <div className="not-prose">
        <h2 className="text-[22px] font-bold text-slate-900 tracking-tight mb-4">Lediga tjänster</h2>

        <article className="rounded-2xl border border-slate-200 p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h3 className="text-xl font-semibold text-slate-900">Account Manager (B2B)</h3>
              <p className="text-sm text-slate-500 mt-1">Försäljning · Deltid · Distans · 2 platser</p>
              <p className="text-sm text-slate-500 mt-1">Sök senast 30 april 2027</p>
            </div>
            <a
              href="#ansok"
              className="inline-flex items-center px-5 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700 transition-colors"
            >
              Sök tjänsten
            </a>
          </div>

          <div className="mt-6 space-y-5 text-[15px] text-slate-600 leading-relaxed">
            <p>
              Vill du utvecklas inom B2B-försäljning, bygga långsiktiga kundrelationer och få praktisk erfarenhet av att
              driva egna affärer? På FleetOS utvecklar vi ett digitalt system som hjälper svenska uthyrningsföretag att
              hantera maskiner, verktyg, lager, bokningar, avtal och service på ett enklare och mer effektivt sätt.
            </p>
            <p>
              Vi söker nu en Account Manager som vill vara med på vår tillväxtresa och bidra till att fler företag
              upptäcker möjligheterna med FleetOS. Rollen passar dig som vill ta ett större ansvar inom försäljning och
              samtidigt utvecklas inom affärsutveckling och kundrelationer.
            </p>
            <div>
              <h4 className="font-semibold text-slate-900 mb-2">Det här gör du</h4>
              <p className="mb-3">
                Som Account Manager ansvarar du för hela säljprocessen, från den första kontakten med potentiella kunder
                till att en affär avslutas. Du arbetar självständigt med att förstå företagens behov och presentera hur
                FleetOS kan skapa värde i deras verksamhet.
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Identifiera och kontakta potentiella företagskunder.</li>
                <li>Genomföra behovsanalyser och förstå kundernas nuvarande arbetssätt.</li>
                <li>Hålla produktdemonstrationer av FleetOS.</li>
                <li>Ta fram och presentera relevanta erbjudanden och offerter.</li>
                <li>Följa upp kunddialoger och driva affärer fram till avtal.</li>
                <li>Bygga och utveckla långsiktiga kundrelationer.</li>
              </ul>
              <p className="mt-3">
                Du får en introduktion till vårt system och stöd från teamet, så att du känner dig trygg i både
                kunddialogen och produktdemonstrationerna.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-slate-900 mb-2">Vem vi söker</h4>
              <p className="mb-3">
                Vi söker dig som är självgående, resultatinriktad och har ett genuint intresse för försäljning och
                företagande. Du är bekväm med att prata med företagskunder, kan lyssna på deras behov och har förmågan
                att förklara komplexa lösningar på ett enkelt sätt.
              </p>
              <p className="mb-3">
                Du behöver inte ha flera års erfarenhet av B2B-försäljning. Vi värdesätter framför allt ditt driv, din
                vilja att utvecklas och din förmåga att ta ansvar.
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Du har avslutad gymnasieutbildning eller motsvarande.</li>
                <li>Du kommunicerar obehindrat på svenska.</li>
                <li>Du är strukturerad och bra på att följa upp dina kundkontakter.</li>
                <li>Tidigare erfarenhet av försäljning, kundservice eller företagskontakt är meriterande.</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-slate-900 mb-2">Upplägg och ersättning</h4>
              <p className="mb-3">
                Tjänsten är på deltid och utförs på distans under vardagar. Vi börjar med en tidsbegränsad anställning på
                fyra veckor.
              </p>
              <p>
                Ersättningen är helt provisionsbaserad, utan fast lön. Provision betalas för nya kunder som du själv
                säljer in och som tecknar avtal samt betalar sin första faktura. Semesterersättning tillkommer enligt
                lag.
              </p>
            </div>
          </div>
        </article>

        <section id="ansok" className="mt-8 scroll-mt-28 rounded-2xl bg-slate-50 border border-slate-200 p-6 sm:p-8">
          <h2 className="text-[22px] font-bold text-slate-900 tracking-tight">Ansök som Account Manager</h2>
          <p className="text-sm text-slate-500 mt-1 mb-6">Det tar ett par minuter. CV är valfritt.</p>
          <AnsokanForm role="Account Manager" />
        </section>

        <div className="mt-8 p-6 rounded-xl border border-slate-200">
          <p className="text-sm font-semibold text-slate-900 mb-1">Spontanansökan</p>
          <p className="text-sm text-slate-500">
            Är du utvecklare, designer eller säljare och vill jobba med oss? Skicka ett mail till{' '}
            <a href="mailto:david@fleetos.se,elias@fleetos.se" className="text-blue-600 hover:underline">david@fleetos.se & elias@fleetos.se</a>
            {' '}med en kort beskrivning av dig själv och vad du vill göra.
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}
