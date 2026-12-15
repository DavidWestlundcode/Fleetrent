import Link from 'next/link';
import type { Metadata } from 'next';
import { Download } from 'lucide-react';
import PublicLayout from '@/components/layout/PublicLayout';
import PageCta, { FaqList, LinkCards } from '@/components/public/PageCta';
import { pageMetadata } from '@/lib/seo';

export const revalidate = 86400;

const PATH = '/mallar/inventarielista-verktyg';
const FILE = '/mallar/inventarielista-verktyg.xlsx';
const DEMO = '/kom-igang?produkt=verktyg';

export const metadata: Metadata = pageMetadata({
  path: PATH,
  title: 'Inventarielista för verktyg – gratis Excel-mall',
  description: 'Ladda ner en gratis Excel-mall för inventering av verktyg: nummer, namn, serienummer, servicebil, ansvarig och skick. Läs sedan in listan i FleetOS Verktyg.',
});

// The template's headers must match the FleetOS Verktyg import (src/components/verktyg/ImportDialog.tsx).
// The file in public/mallar has: Nummer, Namn, Kategori, Märke, Modell, Serienummer, Inköpspris,
// Inköpsdatum, Hör hemma i (imported) and Ansvarig, Skick, Anteckning (not imported).
const columns: { name: string; what: string; imported: boolean }[] = [
  { name: 'Nummer', what: 'Ert eget verktygsnummer, till exempel 1001. Obligatoriskt och unikt.', imported: true },
  { name: 'Namn', what: 'Vad verktyget är, till exempel Hilti TE 3000-AVR. Obligatoriskt.', imported: true },
  { name: 'Kategori', what: 'Borrmaskin, kapmaskin, laser och så vidare.', imported: true },
  { name: 'Märke och Modell', what: 'Tillverkare och modellbeteckning.', imported: true },
  { name: 'Serienummer', what: 'Från typskylten. Behövs vid stöld, garanti och service.', imported: true },
  { name: 'Inköpspris och Inköpsdatum', what: 'Pris i kronor och datum som ÅÅÅÅ-MM-DD, eller bara årtal.', imported: true },
  { name: 'Hör hemma i', what: 'Förrådet eller servicebilen där verktyget ska finnas, till exempel Bil 3.', imported: true },
  { name: 'Ansvarig', what: 'Vem som har hand om verktyget i dag.', imported: false },
  { name: 'Skick', what: 'OK, Behöver service, Trasig eller Saknas, i en rullgardinslista.', imported: false },
  { name: 'Anteckning', what: 'Fri text, till exempel antal batterier eller var det sågs senast.', imported: false },
];

const faqs = [
  {
    q: 'Måste vi använda FleetOS för att använda mallen?',
    a: 'Nej. Mallen fungerar som en vanlig inventarielista i Excel. Rubrikerna är valda så att listan kan läsas in i FleetOS Verktyg om ni vill gå vidare.',
  },
  {
    q: 'Kan vi lägga till egna kolumner?',
    a: 'Ja. FleetOS läser bara kolumnerna med rubrikerna från mallen och hoppar över de andra. Ändra inte rubrikerna i första raden om ni vill läsa in listan.',
  },
  {
    q: 'Kan FleetOS läsa Excel-filen direkt?',
    a: 'Nej. Markera rubrikraden och raderna i Excel, kopiera och klistra in dem i FleetOS. Ni kan också spara fliken som CSV och läsa in den filen.',
  },
  {
    q: 'Varför följer inte Ansvarig och Skick med?',
    a: 'I FleetOS räknas de fram i stället. Ansvarig är den som har verktyget utlånat eller kör servicebilen där det ligger, och verktyg på service eller som saknas markeras när det händer.',
  },
];

export default function InventarielistaVerktygPage() {
  return (
    <PublicLayout
      title="Inventarielista för verktyg: gratis Excel-mall"
      breadcrumbs={[
        { name: 'Verktygshantering', path: '/verktygshantering' },
        { name: 'Inventarielista för verktyg', path: PATH },
      ]}
    >
      <p className="text-lg text-slate-500 mb-6">
        En Excel-mall för att inventera företagets verktyg: en rad per verktyg med nummer, namn, serienummer, var det hör hemma, vem som har hand om det och vilket skick det är i.
      </p>

      <div className="not-prose mb-12 flex flex-col sm:flex-row sm:items-center gap-4 rounded-2xl bg-slate-50 ring-1 ring-slate-200 p-5 sm:p-6">
        <a
          href={FILE}
          download
          className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-xl transition-[background-color,transform] duration-150 ease-out-strong active:scale-[0.97]"
        >
          <Download className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
          Ladda ner Excel-mallen
        </a>
        <p className="text-sm text-slate-500">
          Gratis, utan registrering. Excel-fil (.xlsx) med flikarna Instruktioner, Verktyg och Exempel.
        </p>
      </div>

      <h2>Det här finns i mallen</h2>
      <p className="mb-4">
        De nio första kolumnerna kan läsas in i FleetOS Verktyg. De tre sista är för er egen överblick.
      </p>
      <div className="not-prose overflow-x-auto mb-12">
        <table className="w-full min-w-[520px] text-sm text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-slate-900">
              <th scope="col" className="py-2 pr-4 font-semibold">Kolumn</th>
              <th scope="col" className="py-2 pr-4 font-semibold">Vad ni skriver</th>
              <th scope="col" className="py-2 font-semibold whitespace-nowrap">Läses in i FleetOS</th>
            </tr>
          </thead>
          <tbody>
            {columns.map((c) => (
              <tr key={c.name} className="border-b border-slate-100 align-top">
                <th scope="row" className="py-2.5 pr-4 font-medium text-slate-900 whitespace-nowrap">{c.name}</th>
                <td className="py-2.5 pr-4 text-slate-600">{c.what}</td>
                <td className="py-2.5 text-slate-600">{c.imported ? 'Ja' : 'Nej'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Så gör ni inventeringen</h2>
      <ol className="mb-12">
        <li><strong>Bestäm en nummerserie</strong>, till exempel 1001 och uppåt, och märk verktygen med numret.</li>
        <li><strong>Börja i förrådet</strong> och ta sedan en servicebil i taget, så att kolumnen Hör hemma i blir rätt.</li>
        <li><strong>Skriv av serienumret</strong> från typskylten medan verktyget ändå är i handen.</li>
        <li><strong>Ta med det som saknas.</strong> Skriv upp det med skicket Saknas, så att listan visar hela beståndet.</li>
        <li><strong>Spara en kopia per datum</strong> om ni vill kunna jämföra med nästa inventering.</li>
      </ol>

      <h2>När Excel-listan inte räcker</h2>
      <p className="mb-4">
        En inventarielista visar hur det såg ut den dag den fylldes i. Efter några veckor har verktyg lånats ut, flyttats mellan bilar och blivit kvar på projekt, och ingen har uppdaterat listan. Det är där <Link href="/verktygshantering">FleetOS Verktyg</Link> tar vid: varje verktyg får en QR-etikett, och den som tar ett verktyg skannar det med mobilen.
      </p>
      <p className="mb-4">Så läser ni in listan:</p>
      <ol className="mb-6">
        <li><strong>Lägg upp förrådet och servicebilarna</strong> i FleetOS med samma namn som i kolumnen Hör hemma i.</li>
        <li><strong>Kopiera rubrikraden och raderna</strong> från fliken Verktyg och klistra in dem under Verktyg, Lista, Importera. En CSV-fil går också bra.</li>
        <li><strong>Granska listan.</strong> FleetOS visar raderna innan något sparas och markerar dem som saknar nummer eller namn eller som redan finns.</li>
        <li><strong>Skriv ut QR-etiketterna</strong> på vanliga etikettark och sätt dem på verktygen.</li>
      </ol>
      <p className="mb-12">
        Ansvarig och Skick följer inte med, eftersom FleetOS håller reda på dem själv: ansvarig är den som har verktyget eller kör bilen, och service och saknade verktyg markeras när det händer.
      </p>

      <h2>Vanliga frågor om inventarielistan</h2>
      <FaqList faqs={faqs} />

      <h2>Läs mer</h2>
      <LinkCards links={[
        { href: '/verktygshantering', title: 'FleetOS Verktyg', desc: 'Se var varje verktyg finns, vem som har det och på vilket projekt' },
        { href: '/skraddarsydd-dashboard', title: 'Skräddarsydda system', desc: 'Ett eget system byggt efter ert arbetssätt' },
      ]} />

      <PageCta
        heading="Från Excel-lista till koll på verktygen"
        text="Boka en genomgång så visar vi hur er lista blir ett verktygsregister med QR-etiketter, servicebilar och projekt."
        primaryHref={DEMO}
        secondary={{ label: 'Kontakta oss', href: '/kontakt' }}
      />
    </PublicLayout>
  );
}
