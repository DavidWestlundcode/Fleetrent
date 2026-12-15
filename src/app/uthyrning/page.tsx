import Link from 'next/link';
import type { Metadata } from 'next';
import PublicLayout from '@/components/layout/PublicLayout';
import PageCta, { LinkCards } from '@/components/public/PageCta';
import { pageMetadata } from '@/lib/seo';

export const revalidate = 86400;

// Hub for /uthyrning/* (the path used to 404). Same verified claims as the sub-pages and the home
// page's industry cards; the home page owns "uthyrningssystem för maskiner", so this page is about
// choosing by machine type.
export const metadata: Metadata = pageMetadata({
  path: '/uthyrning',
  title: 'Uthyrningssystem per maskintyp – truck, bygg och lift',
  description: 'Så används FleetOS för uthyrning av truckar, byggmaskiner och liftar: samma system för order, avtal, QR-retur och Fortnox, med det varje maskintyp behöver.',
});

const types = [
  {
    href: '/uthyrning/truckar',
    title: 'Truckar och gaffeltruckar',
    desc: 'Kapacitet och lyfthöjd på maskinkortet, långtidshyra med månadsvisa delfakturor och kontroll av laddare och tillbehör vid retur.',
  },
  {
    href: '/uthyrning/byggmaskiner',
    title: 'Byggmaskiner och grävmaskiner',
    desc: 'Reservationer, transport och deposition på ordern, och drifttimmar och skador med foto när maskinen kommer tillbaka.',
  },
  {
    href: '/uthyrning/liftar',
    title: 'Liftar och skylift',
    desc: 'Besiktningar och kontroller per lift, korta hyror och returer som avgör om liften går till lager eller service.',
  },
];

export default function UthyrningPage() {
  return (
    <PublicLayout title="Uthyrningssystem per maskintyp" breadcrumbs={[{ name: 'Uthyrning', path: '/uthyrning' }]}>
      <p className="text-lg text-slate-500 mb-10">
        FleetOS är samma uthyrningssystem oavsett vad ni hyr ut, men vardagen skiljer sig. En truckuthyrare har långa kontrakt och tillbehör att kontrollera, en byggmaskinuthyrare korta hyror med transport, och en liftuthyrare besiktningar att hålla koll på. Välj er maskintyp för att se hur FleetOS används.
      </p>

      <div className="not-prose grid grid-cols-1 md:grid-cols-3 gap-4 mb-12">
        {types.map(({ href, title, desc }) => (
          <Link
            key={href}
            href={href}
            className="group flex flex-col p-5 bg-slate-50 rounded-xl border border-slate-200 hover:border-slate-300 transition-colors"
          >
            <h2 className="font-semibold text-slate-900 mb-1.5 group-hover:text-blue-600 transition-colors">{title}</h2>
            <p className="text-sm text-slate-500 leading-relaxed">{desc}</p>
            <span className="mt-4 text-sm font-medium text-slate-900">Läs mer <span aria-hidden="true">→</span></span>
          </Link>
        ))}
      </div>

      <h2>Samma grund för alla maskintyper</h2>
      <ul className="mb-4">
        <li><strong>Maskinregister</strong> med ett maskinkort per maskin: status, tekniska data, bilder och historik.</li>
        <li><strong>Prismallar</strong> med dag-, vecko- och månadspris per kategori och kapacitet.</li>
        <li><strong>Bokning och order</strong> med kund, anläggning, period och tillägg som transport och försäkring.</li>
        <li><strong>Hyresavtal</strong> som skickas för digital signering från ordern.</li>
        <li><strong>Utlämning och retur med QR-kod</strong>, med skick, foton och drifttimmar.</li>
        <li><strong>Fakturaunderlag till Fortnox</strong>, och avtalshyra med en delfaktura i slutet av varje månad.</li>
      </ul>
      <p className="mb-10">
        Truckar och byggmaskiner har egna kategorier med tekniska fält. Annan utrustning läggs upp under övrigt med egen benämning. Se <Link href="/funktioner">alla funktioner</Link>.
      </p>

      <h2>Läs mer</h2>
      <LinkCards links={[
        { href: '/kunder/wts-machinery-solutions', title: 'Kundcase: WTS Machinery Solutions', desc: 'Så används FleetOS i en uthyrningsverksamhet' },
        { href: '/integrationer/fortnox', title: 'Fortnox-integration', desc: 'Ordrar och delfakturor blir ordrar i Fortnox' },
        { href: '/priser', title: 'Priser', desc: 'Från 1 495 kr per månad, utan bindningstid' },
        { href: '/verktygshantering', title: 'Verktygshantering', desc: 'Koll på företagets egna verktyg med QR-etiketter' },
      ]} />

      <PageCta heading="Se hur FleetOS fungerar för er maskinpark" />
    </PublicLayout>
  );
}
