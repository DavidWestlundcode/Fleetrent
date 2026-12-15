import Link from 'next/link';
import type { Metadata } from 'next';
import { Car, PackageOpen, Warehouse, Wrench } from 'lucide-react';
import PublicLayout from '@/components/layout/PublicLayout';
import JsonLd from '@/components/public/JsonLd';
import PageCta, { FaqList, LinkCards } from '@/components/public/PageCta';
import { pageMetadata, toolTrackingJsonLd } from '@/lib/seo';

export const revalidate = 86400;

const TITLE = 'Verktygshantering med QR-etiketter – verktygsregister';
const DEMO = '/kom-igang?produkt=verktyg';

export const metadata: Metadata = pageMetadata({
  path: '/verktygshantering',
  title: TITLE,
  description: 'FleetOS Verktyg är ett system för verktygshantering: se var varje verktyg finns, vem som har det och på vilket projekt. QR-etiketter och mobilen, ingen app.',
});

// Every feature on this page exists in the app (src/app/(app)/verktyg, src/components/verktyg).
// Keep it that way: no pilot customer names, no prices until the pricing model is decided.

const overview = [
  { icon: Warehouse, title: 'I förrådet', desc: 'Det som finns hemma och kan lämnas ut.' },
  { icon: Car, title: 'I servicebilar', desc: 'Vilka verktyg som ligger i vilken bil, och vem som kör den.' },
  { icon: PackageOpen, title: 'Ute på projekt', desc: 'Vem som har verktyget, på vilket projekt och sedan när.' },
  { icon: Wrench, title: 'Service och saknas', desc: 'Verktyg på service, med en anmäld skada eller som inte hittas.' },
];

const steps = [
  { title: 'Lägg in verktygen', desc: 'Ett i taget, eller hela listan på en gång: kopiera kolumnerna från Excel och klistra in, eller läs in en CSV-fil. Ni behåller era egna verktygsnummer, och serienummer, inköpspris och hemvist följer med.' },
  { title: 'Skriv ut QR-etiketter', desc: 'Etiketterna skrivs ut på vanliga etikettark, 21 per A4. Varje etikett visar ert nummer, och QR-koden pekar på just det verktyget.' },
  { title: 'Skanna och lämna ut', desc: 'Teknikern skannar etiketten med mobilkameran, väljer projekt och är klar. I förrådet kan personalen lämna ut åt andra, även med en handskanner vid datorn.' },
  { title: 'Följ upp', desc: 'Översikten visar vad som är ute, vad som har varit borta längst och vem som har flest verktyg. När ett projekt ska avslutas ser ni direkt om alla verktyg har kommit tillbaka.' },
];

const faqs = [
  {
    q: 'Behöver teknikerna installera en app?',
    a: 'Nej. FleetOS Verktyg körs i mobilens webbläsare och kan läggas på hemskärmen som en app. Teknikerna loggar in en gång och skannar sedan etiketterna med kameran.',
  },
  {
    q: 'Kan vi importera vår nuvarande verktygslista?',
    a: 'Ja. Kopiera kolumnerna i Excel och klistra in dem, eller läs in en CSV-fil. Vanliga svenska kolumnnamn som nummer, namn, kategori, märke, modell, serienummer och inköpspris känns igen i vilken ordning som helst. Har ni ingen lista än finns en gratis Excel-mall för inventarielistan.',
  },
  {
    q: 'Kan vi använda våra egna verktygsnummer?',
    a: 'Ja. Ert nummer står på etiketten och syns i listorna och i sökningen. Går en etikett inte att skanna kan verktyget sökas fram på numret i stället.',
  },
  {
    q: 'Vad händer om en etikett skadas?',
    a: 'Skriv ut en ny från etikettsidan. Koden blir densamma, eftersom den pekar på samma verktyg. Utan etikett går det också att söka fram verktyget på nummer eller namn.',
  },
  {
    q: 'Ser vi var verktygen är i realtid?',
    a: 'Ni ser senast registrerade plats: förrådet, en servicebil eller ett projekt, och vem som har verktyget. FleetOS Verktyg använder QR-etiketter och inte GPS, så positionen uppdateras när någon skannar eller registrerar.',
  },
  {
    q: 'Fungerar det för förbrukningsmaterial?',
    a: 'Ja. Förbrukningsartiklar som sågblad, borrar och skruv har ett lagersaldo och en beställningsgräns. Uttag registreras per projekt, och förbrukningen per projekt kan exporteras som underlag för fakturering.',
  },
];

export default function VerktygshanteringPage() {
  return (
    <PublicLayout
      title="Verktygshantering: se var varje verktyg finns"
      breadcrumbs={[{ name: 'Verktygshantering', path: '/verktygshantering' }]}
    >
      <JsonLd data={toolTrackingJsonLd({ name: TITLE })} />

      <p className="text-lg text-slate-500 mb-6">
        FleetOS Verktyg är ett system för bygg-, installations- och serviceföretag som vill ha koll på sina verktyg och maskiner: var de finns, vem som har dem och vilket projekt de används på. Teknikern skannar QR-etiketten med mobilen och väljer projekt. Ledningen ser hela bilden direkt.
      </p>
      <div className="not-prose flex flex-col sm:flex-row gap-3 mb-12">
        <Link href={DEMO} className="inline-flex items-center justify-center px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl transition-[background-color,transform] duration-150 ease-out-strong active:scale-[0.97] text-sm">
          Boka demo
        </Link>
        <a href="#sa-fungerar-det" className="inline-flex items-center justify-center px-6 py-3 border border-slate-200 hover:border-slate-300 text-slate-700 font-medium rounded-xl transition-colors text-sm">
          Se hur det fungerar
        </a>
      </div>

      <h2>Översikten: var finns verktygen just nu?</h2>
      <div className="not-prose grid grid-cols-1 sm:grid-cols-2 gap-3 mb-12">
        {overview.map(({ icon: Icon, title, desc }) => (
          <div key={title} className="flex gap-3.5 p-5 bg-slate-50 rounded-xl border border-slate-200">
            <Icon className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-slate-900 mb-1">{title}</p>
              <p className="text-sm text-slate-500 leading-relaxed">{desc}</p>
            </div>
          </div>
        ))}
      </div>

      <h2>Känner ni igen er?</h2>
      <ul className="mb-12">
        <li>Verktyg följer med till ett projekt och kommer aldrig tillbaka.</li>
        <li>Ingen vet vem som lånade borrhammaren senast.</li>
        <li>Servicebilen saknar verktyg som borde ligga där.</li>
        <li>Sågblad och borrar tar slut utan förvarning.</li>
        <li>Ni köper dubbletter för att originalet inte går att hitta.</li>
      </ul>

      <h2 id="sa-fungerar-det" className="scroll-mt-28">Så fungerar det</h2>
      <ol className="mb-6">
        {steps.map(({ title, desc }) => (
          <li key={title}><strong>{title}.</strong> {desc}</li>
        ))}
      </ol>
      <p className="mb-12">
        Har ni ingen lista än? Ladda ner vår <Link href="/mallar/inventarielista-verktyg">Excel-mall för inventarielistan</Link>. Den har samma kolumner som importen.
      </p>

      <h2>Spåra verktyg med QR-kod</h2>
      <p className="mb-4">
        En QR-etikett kostar nästan ingenting och behöver varken batteri eller laddning. Varje registrering sparar vem som tog verktyget, till vilket projekt och när. Det ger en historik som håller även när verktyget byter händer flera gånger.
      </p>
      <p className="mb-12">
        Det QR-etiketter inte gör är att visa en position i realtid, som en GPS-sändare. Platsen uppdateras när någon skannar eller registrerar. För de flesta verktyg räcker det att veta vem som har dem och på vilket projekt, och då slipper ni hårdvara på varje borrmaskin.
      </p>

      <h2>Funktioner</h2>
      <ul>
        <li><strong>Förråd och platser.</strong> Varje verktyg har en hemvist, och ni ser direkt vad som finns hemma.</li>
        <li><strong>Servicebilar.</strong> En bil är en plats med en förare. Verktygen har bilen som hemvist, och listan visar vad som hör hemma i bilen men inte är där. Byter bilen förare ligger verktygen kvar i bilen, med den nya föraren som ansvarig.</li>
        <li><strong>Projekt.</strong> Se vilka verktyg som är ute på varje projekt och vem som har dem. Avsluta projektet när allt är tillbaka, och öppna det igen om det behövs.</li>
        <li><strong>Lämna över till en kollega</strong> direkt i mobilen, utan att gå via förrådet.</li>
        <li><strong>Skador och service.</strong> Rapportera en skada från mobilen. Skadan syns på verktyget tills den är åtgärdad, och verktyg kan markeras som på service eller saknade.</li>
        <li><strong>Förbrukningsartiklar</strong> med lagersaldo och beställningsgräns per artikel. Ni får en notis när det är dags att beställa, och appen föreslår rätt artiklar när ett verktyg lämnas ut.</li>
        <li><strong>Förbrukning per projekt</strong> som kan exporteras som underlag för fakturering.</li>
        <li><strong>Händelselogg</strong> över alla utlämningar, returer och överlämningar, med anteckningar och foton när det behövs. Loggen kan exporteras.</li>
        <li><strong>Roller</strong> för ledning, förråd och tekniker, så att var och en ser det de behöver.</li>
      </ul>

      <h2>Ingen app att installera</h2>
      <p className="mb-12">
        FleetOS Verktyg körs i webbläsaren på mobilen och datorn, med samma inloggning. Det är samma system som <Link href="/funktioner">FleetOS för maskinuthyrning</Link>, så ett företag som både hyr ut maskiner och har egna verktyg loggar in på ett ställe.
      </p>

      <h2>Pris</h2>
      <p className="mb-12">
        FleetOS Verktyg betalas med en månadsavgift. Berätta ungefär hur många verktyg ni har och hur många som ska använda systemet, så återkommer vi med ett pris för ert företag. <Link href={DEMO}>Boka en demo</Link> så går vi igenom det tillsammans.
      </p>

      <h2>Vanliga frågor om verktygshantering</h2>
      <FaqList faqs={faqs} />

      <h2>Behöver ni något eget?</h2>
      <p className="mb-6">
        FleetOS Verktyg började som en kunds önskemål. Har ni ett flöde som inte passar en färdig produkt bygger vi också <Link href="/skraddarsydd-dashboard">skräddarsydda dashboards och system</Link> på samma grund.
      </p>
      <LinkCards links={[
        { href: '/skraddarsydd-dashboard', title: 'Skräddarsydd dashboard', desc: 'Ett system byggt efter ert eget arbetssätt' },
        { href: '/funktioner', title: 'FleetOS för maskinuthyrning', desc: 'Order, avtal, QR-retur och fakturaunderlag' },
      ]} />

      <PageCta
        heading="Se hur FleetOS Verktyg fungerar för er"
        text="Boka en genomgång så visar vi hur ni kommer igång med era egna verktyg, etiketter, servicebilar och projekt."
        primaryHref={DEMO}
        secondary={{ label: 'Kontakta oss', href: '/kontakt' }}
      />
    </PublicLayout>
  );
}
