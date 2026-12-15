import Link from 'next/link';
import type { Metadata } from 'next';
import PublicLayout from '@/components/layout/PublicLayout';
import JsonLd from '@/components/public/JsonLd';
import PageCta, { FaqList, LinkCards } from '@/components/public/PageCta';
import { faqJsonLd, pageMetadata } from '@/lib/seo';

export const revalidate = 86400;

export const metadata: Metadata = pageMetadata({
  path: '/skraddarsydd-dashboard',
  title: 'Skräddarsydd dashboard och eget system för ert företag',
  description: 'Behöver ert företag en egen dashboard eller ett system som följer ert arbetssätt? Vi bygger det på FleetOS-plattformen, efter hur ni faktiskt arbetar.',
});

// The offer: custom dashboards and systems built on the FleetOS platform. FleetOS Verktyg is the
// real example (it started as one customer's request). Never name that customer here.

const faqs = [
  {
    q: 'Vad är skillnaden mot FleetOS för uthyrning och FleetOS Verktyg?',
    a: 'De är färdiga produkter som ni kan börja använda direkt. En skräddarsydd lösning utgår från samma grund men byggs efter era behov: era begrepp, era fält, ert flöde och en dashboard med det ni vill följa.',
  },
  {
    q: 'Får vi ett eget system?',
    a: 'Ni får egna vyer, en egen dashboard och de funktioner ni behöver. Lösningen byggs i FleetOS-plattformen, så ni loggar in på fleetos.se och får samma säkerhet och drift som FleetOS i övrigt.',
  },
  {
    q: 'Hur går det till?',
    a: 'Vi börjar med ett samtal om hur ni arbetar i dag och vad ni behöver se. Utifrån det föreslår vi en lösning. Innan något tas i bruk får ni se en demo och tycka till.',
  },
  {
    q: 'Vad kostar det?',
    a: 'Det beror på vad som ska byggas. Vi går igenom omfattning och pris med er innan arbetet börjar.',
  },
  {
    q: 'Kan det kopplas till Fortnox eller andra system vi redan använder?',
    a: 'Samma typ av integrationer som i FleetOS, till exempel Fortnox, går att bygga in. Andra system ni redan använder tittar vi på när vi går igenom era behov.',
  },
];

const steps = [
  { title: 'Samtal', desc: 'Ni berättar hur ni arbetar i dag, vad som strular och vad ni vill kunna se.' },
  { title: 'Förslag', desc: 'Vi föreslår en lösning och går igenom vad den innebär för er.' },
  { title: 'Demo', desc: 'Ni får se och testa lösningen med exempeldata innan den tas i bruk.' },
  { title: 'Igång', desc: 'Ni börjar använda systemet, och vi justerar efter era synpunkter.' },
];

export default function SkraddarsyddDashboardPage() {
  return (
    <PublicLayout
      title="Skräddarsydd dashboard och system för ert företag"
      breadcrumbs={[{ name: 'Skräddarsydd dashboard', path: '/skraddarsydd-dashboard' }]}
    >
      <JsonLd data={faqJsonLd(faqs)} />

      <p className="text-lg text-slate-500 mb-10">
        Alla företag passar inte i en färdig mall. Vill ni ha en egen dashboard och ett system byggt för just ert arbetssätt, så bygger vi det på samma plattform som FleetOS. Ni loggar in på fleetos.se och ser de delar som är byggda för er.
      </p>

      <h2>Ett exempel: verktygshantering</h2>
      <p className="mb-10">
        En kund ville ha koll på sina verktyg: var de finns, vem som har dem och vilket projekt de används på. Vi byggde systemet efter hur de arbetar, med egna verktygsnummer, QR-etiketter, servicebilar och förbrukningsmaterial. I dag är det en egen produkt, <Link href="/verktygshantering">FleetOS Verktyg</Link>, som andra företag också kan använda.
      </p>

      <h2>Vad vi kan bygga</h2>
      <ul>
        <li><strong>En dashboard</strong> med de siffror ni faktiskt styr på, inte en standardmall.</li>
        <li><strong>Register och flöden</strong> för det ni lämnar ut, tar emot eller följer upp: verktyg, utrustning, fordon eller personal på uppdrag.</li>
        <li><strong>Roller och vyer</strong> för kontoret, förrådet och personalen i fält, på datorn och i mobilen.</li>
        <li><strong>Kopplingar</strong> till system ni redan använder, till exempel <Link href="/integrationer/fortnox">Fortnox</Link>.</li>
      </ul>
      <p className="mb-10">
        Känner ni igen er i något annat? Beskriv er verksamhet så tittar vi på om det passar.
      </p>

      <h2>Det här följer med från FleetOS</h2>
      <ul className="mb-10">
        <li>Inloggning, roller och behörigheter för varje användare.</li>
        <li>QR-koder för att registrera utlämning och retur med mobilen.</li>
        <li>Digital signering och fakturaunderlag när ni behöver det.</li>
        <li>Samma drift och <Link href="/sakerhet">säkerhet</Link> som FleetOS i övrigt.</li>
      </ul>

      <h2>Så går det till</h2>
      <ol className="mb-10">
        {steps.map(({ title, desc }) => (
          <li key={title}><strong>{title}.</strong> {desc}</li>
        ))}
      </ol>

      <h2>Vanliga frågor om skräddarsydda system</h2>
      <FaqList faqs={faqs} />

      <h2>Läs mer</h2>
      <LinkCards links={[
        { href: '/verktygshantering', title: 'FleetOS Verktyg', desc: 'Verktygshantering med QR-etiketter' },
        { href: '/funktioner', title: 'FleetOS för maskinuthyrning', desc: 'Order, avtal, QR-retur och fakturaunderlag' },
        { href: '/sakerhet', title: 'Säkerhet', desc: 'Så skyddar vi er data' },
        { href: '/kontakt', title: 'Kontakta oss', desc: 'Berätta om er verksamhet så hör vi av oss' },
      ]} />

      <PageCta
        heading="Berätta om er verksamhet"
        text="Boka ett samtal så går vi igenom vad ni behöver se och hantera, och om en skräddarsydd lösning är rätt väg för er."
        secondary={{ label: 'Kontakta oss', href: '/kontakt' }}
      />
    </PublicLayout>
  );
}
