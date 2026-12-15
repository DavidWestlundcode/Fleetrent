import type { Metadata } from 'next';
import Link from 'next/link';
import { pageMetadata } from '@/lib/seo';
import PublicLayout from '@/components/layout/PublicLayout';

export const metadata: Metadata = pageMetadata({
  path: '/changelog',
  title: 'Changelog – nyheter i FleetOS',
  description: 'Nya funktioner och förbättringar i FleetOS, uthyrningssystemet för maskiner, truckar och liftar, version för version.',
});

// One entry per month. Only what has shipped to production (check the git log on main).
const entries: { version: string; date: string; items: string[]; link?: { href: string; label: string } }[] = [
  {
    version: '2.0.0',
    date: 'December 2026',
    items: [
      'FleetOS Verktyg: verktygshantering med QR-etiketter, projekt, servicebilar och förbrukningsartiklar',
      'Projekt i FleetOS Verktyg kan avslutas, öppnas igen och raderas',
      'Företagets logga visas i appens toppfält',
    ],
    link: { href: '/verktygshantering', label: 'Läs mer om FleetOS Verktyg' },
  },
  {
    version: '1.9.0',
    date: 'November 2026',
    items: [
      'Ordersökning i anteckningar, referenser och Fortnox-nummer',
      'Påminnelse om delfaktura sista dagen i varje hyresmånad',
      'Rättad dagräkning kring sommartid och svenska helgdagar',
      'Internkod i diagrammet för intäkt och kostnad per maskin',
    ],
  },
  {
    version: '1.8.0',
    date: 'Oktober 2026',
    items: [
      'Avbryt en pågående signering',
      'Notis om avtalsfakturor som inte har skickats',
      'Datumspann per rad på fakturor i Fortnox',
      'Skapa en uthyrningsorder direkt från maskinsidan',
    ],
  },
  {
    version: '1.7.0',
    date: 'September 2026',
    items: [
      'Nya planer: Start, Basic och Premium',
      'En inloggning för flera företag',
      'Ändringar syns direkt för alla användare, utan att ladda om sidan',
      'Avsluta en order tidigare med eget slutdatum',
      'Hyra räknas på kalendermånader',
      'Signeringsinbjudan skickas till orderns beställare',
      'Krypterade Fortnox-nycklar och granskningslogg',
    ],
  },
  {
    version: '1.6.0',
    date: 'Augusti 2026',
    items: [
      'Avtalshyra: månadsvisa delfakturor för långtidskontrakt',
      'Byt maskin på en pågående order',
      'Checklista för returnerade tillbehör vid retur',
      'Välj per tillägg om det faktureras på första, varje eller sista fakturan',
      'Intäktshistorik med jämförelse mot föregående år',
      'Bekräftelse innan ett hyresavtal skickas för signering',
      'Felrapportering direkt i appen',
    ],
  },
  {
    version: '1.5.0',
    date: 'Juli 2026',
    items: [
      'Foton vid utlämning och retur, som visas på maskinen och ordern',
      'Sökfält i toppen som söker i maskiner, ordrar och kunder',
      'Massåtgärder, CSV-export och kolumnsortering i listorna',
    ],
  },
  {
    version: '1.4.0',
    date: 'Juni 2026',
    items: [
      'Digital signering av hyresavtal',
      'Serviceprotokoll-integration: maskiner och kunder hämtas automatiskt var 30:e minut',
      'Anläggningar och beställare på ordern',
      'Notiser om förseningar, returer, reservationer, service och fakturering',
      'Interaktiv demo av appen med exempeldata',
      'Prismallar som bara gäller utvalda kunder',
      'Användarens kostnadsställe följer med till Fortnox',
      'Tekniska data för truckar: stativ, aggregat, hytt och vikt',
    ],
  },
  {
    version: '1.3.0',
    date: 'Maj 2026',
    items: [
      'AI-sökning med naturligt språk på maskinflottan',
      'Tekniska specifikationer per maskintyp (lyfthöjd, grävdjup, motoreffekt m.m.)',
      'Kapacitet anges och visas alltid i kg',
      'Möjlighet att radera maskiner med bekräftelsedialog',
      'Rabatter på orderrader och i prismallar, som följer med till Fortnox',
      'Bokningar av maskiner med framtida startdatum',
      'Delfakturering av längre hyror',
    ],
  },
  {
    version: '1.2.0',
    date: 'April 2026',
    items: [
      'Prismallar med kapacitetsintervall och försäkringspriser',
      'Automatisk prismallsmatchning vid ny order',
      'Valbar försäkring i orderflödet',
    ],
  },
  {
    version: '1.1.0',
    date: 'Mars 2026',
    items: [
      'AI-analys av typskylt och maskinbild vid registrering',
      'Ny landningssida med interaktiva demoer',
      'Statistiksida med intäktsdiagram',
    ],
  },
  {
    version: '1.0.0',
    date: 'Februari 2026',
    items: [
      'Lansering av FleetOS',
      'Maskinflotta, orderhantering och kundregister',
      'QR-koder per maskin',
    ],
  },
];

export default function ChangelogPage() {
  return (
    <PublicLayout title="Changelog" breadcrumbs={[{ name: 'Changelog', path: '/changelog' }]}>
      <p className="text-lg text-slate-500 mb-10">Senaste uppdateringar och förbättringar av FleetOS.</p>
      <div className="not-prose space-y-8">
        {entries.map(({ version, date, items, link }) => (
          <div key={version} className="flex gap-6">
            <div className="shrink-0 w-28 text-right">
              <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full">{version}</span>
              <p className="text-xs text-slate-400 mt-2">{date}</p>
            </div>
            <div className="flex-1 border-l border-slate-200 pl-6 pb-8">
              <ul className="space-y-2">
                {items.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm text-slate-600">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
              {link && (
                <Link href={link.href} className="inline-block mt-3 text-sm font-medium text-blue-600 hover:text-blue-700">
                  {link.label} →
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>
    </PublicLayout>
  );
}
