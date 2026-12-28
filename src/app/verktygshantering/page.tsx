import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowRight, ArrowUpRight, FileSpreadsheet, Plus } from 'lucide-react';
import JsonLd from '@/components/public/JsonLd';
import PublicHeader from '@/components/public/PublicHeader';
import PublicFooter from '@/components/public/PublicFooter';
import { breadcrumbJsonLd, pageMetadata, toolTrackingJsonLd } from '@/lib/seo';
import ToolStories from './ToolStories';
import ToolTour from './ToolTour';
import RegisterExample from './RegisterExample';
import styles from './tools.module.css';

export const revalidate = 86400;

const TITLE = 'Verktygshantering med QR-kod för bygg och service';
const DEMO = '/kom-igang?produkt=verktyg';
const PATH = '/verktygshantering';

export const metadata: Metadata = pageMetadata({
  path: PATH,
  title: TITLE,
  description: 'Se vem som har verktyget, i vilken servicebil det ligger eller på vilket projekt det används. Skanna QR-koden med mobilen och följ uttag i FleetOS.',
});

// Keep examples fictional. Pricing is by quote, specific to the tools product.
const questions = [
  {
    q: 'Behöver vi installera en app?',
    a: <>Nej. Öppna FleetOS i webbläsaren på mobilen eller datorn. Ni kan lägga en genväg på hemskärmen. Använder ni också <Link href="/funktioner">FleetOS för maskinuthyrning</Link> fungerar samma inloggning.</>,
  },
  {
    q: 'Kan vi använda vår lista från Excel?',
    a: 'Ja. Klistra in kolumner från Excel eller importera en CSV-fil. Ni kan behålla era verktygsnummer och ta med bland annat serienummer, inköpspris och var varje verktyg hör hemma.',
  },
  {
    q: 'Hur märker vi verktygen?',
    a: 'Skriv ut QR-etiketter direkt från registret, 21 per A4-ark. Varje etikett visar ert eget verktygsnummer. Om den slits ut kan ni söka på numret och skriva ut en ny med samma kod.',
  },
  {
    q: 'Kan vi följa verktygen med GPS?',
    a: 'Nej. Ni ser den senast registrerade platsen, till exempel förrådet, en servicebil eller ett projekt. När ett verktyg byter händer kan ni registrera överlämningen direkt i mobilen.',
  },
  {
    q: 'Vad händer om något går sönder eller saknas?',
    a: 'Rapportera skadan i mobilen och bifoga ett foto om det behövs. I registret kan ni markera verktyg som saknade eller på service. Historiken visar tidigare uttag, överlämningar och returer.',
  },
  {
    q: 'Hur följer vi upp ett projekt?',
    a: 'Se vilka verktyg som fortfarande är ute och vem som har dem innan ni avslutar projektet. Förbrukning av till exempel borr, skruv och sågblad går att exportera som fakturaunderlag.',
  },
  {
    q: 'Vem kan lämna ut verktyg?',
    a: 'Tekniker kan ta ut verktyg själva. Förrådspersonal kan få rätt att lämna ut åt andra, även med handskanner vid datorn. Administratören väljer vad förrådet får göra.',
  },
  {
    q: 'Vad kostar FleetOS Verktyg?',
    a: <>Ni betalar en månadsavgift. <Link href={DEMO}>Berätta hur många verktyg och användare ni har</Link> så återkommer vi med ett pris.</>,
  },
];

export default function VerktygshanteringPage() {
  return (
    <div className={styles.page}>
      <PublicHeader solid cta={{ label: 'Boka demo', href: DEMO }} />
      <main>
        <JsonLd data={[
          toolTrackingJsonLd({ name: TITLE }),
          breadcrumbJsonLd([{ name: 'Start', path: '/' }, { name: 'Verktygshantering', path: PATH }]),
        ]} />
        <ToolStories demoHref={DEMO} />
        <ToolTour />
        <section id="verktygsregister" className={styles.register} aria-labelledby="register-title">
          <div>
            <h2 className={styles.heading} id="register-title">Vad ska tillbaka från bygget?</h2>
            <p>
              I ert digitala verktygsregister ser ni vilka verktyg som finns i förrådet, i servicebilarna och ute på projekt.
              Välj Sjöskolan i exemplet för att se vad som ska tillbaka och vem som har det.
            </p>
            <p>Har ni redan en lista i Excel? Importera den till FleetOS Verktyg och behåll era egna verktygsnummer.</p>
            <Link href="/mallar/inventarielista-verktyg" className={styles.excel}>
              <FileSpreadsheet size={19} aria-hidden /> Gratis Excel-mall för verktyg <ArrowUpRight size={16} aria-hidden />
            </Link>
          </div>
          <RegisterExample />
        </section>
        <section className={styles.faq} aria-labelledby="questions-title">
          <h2 className={styles.heading} id="questions-title">Vanliga frågor</h2>
          <div>
            {questions.map(({ q, a }) => (
              <details key={q}>
                <summary>{q}<Plus size={20} aria-hidden /></summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
        <section className={styles.end} aria-labelledby="demo-title">
          <div>
            <h2 className={styles.heading} id="demo-title">Hur ser ert förråd ut?</h2>
            <p>Vi visar hur ni kan använda FleetOS med era verktyg och projekt.</p>
          </div>
          <div className={styles.actions}>
            <Link href={DEMO} className={styles.primary}>Boka demo <ArrowRight size={19} aria-hidden /></Link>
            <Link href="/kontakt" className={styles.secondary}>Kontakta oss <ArrowUpRight size={17} aria-hidden /></Link>
          </div>
        </section>
      </main>
      <PublicFooter demoHref={DEMO} />
    </div>
  );
}
