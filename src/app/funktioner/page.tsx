import Link from 'next/link';
import Image from 'next/image';
import type { Metadata } from 'next';
import { ArrowRight, Check, FileText, QrCode, ReceiptText } from 'lucide-react';
import { AnimateIn } from '@/components/ui/AnimateIn';
import PublicHeader from '@/components/public/PublicHeader';
import PublicFooter from '@/components/public/PublicFooter';
import Breadcrumbs from '@/components/public/Breadcrumbs';
import JsonLd from '@/components/public/JsonLd';
import PageCta from '@/components/public/PageCta';
import FlowTour from '@/components/public/FlowTour';
import {
  CardArrow, EventCard, FlowDiagram, PrimaryCta, Screenshot, TextLink,
  sectionHeading, sectionHeadingDark, sectionLead, sectionLeadDark,
} from '@/components/public/Marketing';
import { faqJsonLd, pageMetadata } from '@/lib/seo';

export const revalidate = 86400;

export const metadata: Metadata = pageMetadata({
  path: '/funktioner',
  title: 'Funktioner – affärssystem för maskinuthyrning',
  description: 'Se hela flödet i FleetOS: maskinregister, bokning, hyresavtal med e-signering, retur med QR-kod, notiser om fakturering, Fortnox och lönsamhet per maskin.',
});

type Feature = { title: string; desc: string };

const machines: Feature[] = [
  { title: 'Maskinregister', desc: 'Varje maskin har ett maskinkort med status, tekniska data, bilder, anteckningar, hyreshistorik och servicehistorik.' },
  { title: 'AI-registrering från foto', desc: 'Fotografera typskylten så fyller AI i fabrikat, modell, serienummer och kapacitet. Uppgifterna kan alltid ändras innan de sparas.' },
  { title: 'AI-sökning', desc: 'Sök i flottan med vanlig text, till exempel "eldriven motviktstruck 2,5 ton", och få matchande maskiner.' },
  { title: 'QR-kod per maskin', desc: 'Skanna maskinens QR-kod för att se aktiv uthyrning och registrera utlämning eller retur direkt i mobilen. Kräver inloggning.' },
];

// Checked against the order form: a start date after today makes the order "reserverad", and
// only machines in stock that match the price template can be picked. There is no calendar
// overlap check, so don't promise that double bookings are blocked.
const booking: Feature[] = [
  { title: 'Boka i förväg', desc: 'Lägg ordern med kund, anläggning, beställare och hyresperiod. Startar hyran senare än i dag blir ordern reserverad, och maskinen är bokad för kunden.' },
  { title: 'Välj bland maskiner i lager', desc: 'På ordern väljer ni bland maskiner som står i lager och passar prismallens kategori och kapacitet.' },
  { title: 'Se bokningarna i flottan', desc: 'Maskinkortet visar när maskinen är bokad från, och både maskinlistan och orderlistan kan filtreras på reserverade.' },
  { title: 'Priset räknas fram direkt', desc: 'Prismallen räknar ut priset för perioden med dag-, vecko- eller månadspris, med eller utan helger. Transport, försäkring och deposition läggs till som artiklar.' },
  { title: 'Avtalet signeras före utlämning', desc: 'Hyresavtalet kan skickas för digital signering redan när bokningen är gjord, så att det är klart när kunden hämtar maskinen.' },
  { title: 'Utlämning med QR-kod', desc: 'När maskinen lämnas ut skannar ni QR-koden och registrerar utlämningen i mobilen.' },
];

const orders: Feature[] = [
  { title: 'Uthyrningsordrar', desc: 'Kund, anläggning, beställare, maskin, period och tillägg på samma order. Ordrar kan reserveras i förväg eller vara öppna utan fast returdatum.' },
  { title: 'Prismallar och artiklar', desc: 'Dag-, vecko- och månadspris per kategori och kapacitetsintervall. Transport, försäkring, deposition och andra tillägg hanteras som artiklar.' },
  { title: 'Hyresavtal med e-signering', desc: 'Hyresavtalet skapas från ordern och kan skickas till kunden för digital signering. Det signerade avtalet sparas på ordern.' },
  { title: 'Retur med kontroll', desc: 'Registrera skick, drifttimmar, foton, kommentar och vilka tillbehör som kom tillbaka. Skadade maskiner går direkt till service.' },
];

const invoicing: Feature[] = [
  { title: 'Fakturaunderlag till Fortnox', desc: 'Skicka en klar order till Fortnox med ett klick, med kund, hyresrader, artikelnummer och kostnadsställe.' },
  { title: 'Avtalshyra', desc: 'Långtidshyror får automatiskt en delfaktura i slutet av varje månad, som ni granskar och skickar till Fortnox.' },
  { title: 'Lönsamhet per maskin', desc: 'Intäkter, beläggning och avkastning per maskin, beräknat mot inköp, leasing, finansiering, försäkring och service.' },
  { title: 'Service och besiktning', desc: 'Planera och följ upp periodisk service, reparationer, besiktningar och kontroller per maskin.' },
];

const faqs = [
  {
    q: 'Vad är ett affärssystem för maskinuthyrning?',
    a: 'Ett system som är byggt för hela flödet i ett uthyrningsföretag: maskinregister, bokningar, hyresavtal, prissättning per hyresperiod, utlämning och retur, service och fakturaunderlag. Till skillnad från ett bokföringsprogram håller det reda på vilken maskin som är uthyrd, till vem och när den ska tillbaka.',
  },
  {
    q: 'Ersätter FleetOS vårt ekonomisystem?',
    a: 'Nej. FleetOS hanterar uthyrningen och skickar fakturaunderlaget till Fortnox, där fakturering och bokföring sker som vanligt.',
  },
  {
    q: 'Vilka maskintyper passar FleetOS för?',
    a: 'FleetOS används för truckar, byggmaskiner och liftar. Truckar och byggmaskiner har egna kategorier med tekniska fält. Övrig utrustning läggs upp under övrigt med egen benämning.',
  },
  {
    q: 'Behöver vi installera något?',
    a: 'Nej. FleetOS körs i webbläsaren på dator, surfplatta och mobil.',
  },
  {
    q: 'Kan vi testa FleetOS innan vi bestämmer oss?',
    a: 'Ja. Boka en demo via formuläret, så går vi igenom systemet med er och berättar hur ni kommer igång. Ni kan också klicka runt i den interaktiva demon med exempeldata.',
  },
];

const JUMP = [
  { href: '#flodet', label: 'Hela flödet' },
  { href: '#maskiner', label: 'Maskiner' },
  { href: '#bokning', label: 'Bokning' },
  { href: '#order-och-retur', label: 'Order och retur' },
  { href: '#fakturering', label: 'Fakturering' },
  { href: '#integrationer', label: 'Integrationer' },
  { href: '#fragor', label: 'Vanliga frågor' },
];

// One demo order through the system, as the notifications in FleetOS tell it (decorative; the
// same order as the flow tour: FR-202605-4421 in src/app/demo/page.tsx).
const HERO_EVENTS = [
  { icon: FileText, tone: 'blue', title: 'Ny order', meta: 'FR-202605-4421 · Lindström Bygg AB', pos: 'left-[6%] top-[2%] rotate-[-3deg]' },
  { icon: QrCode, tone: 'jade', title: 'Retur registrerad via QR', meta: 'FR-202605-4421 · tillbaka i lager', pos: 'left-[30%] top-[27%] rotate-[2deg]' },
  { icon: ReceiptText, tone: 'jade', title: 'Klar för fakturering', meta: 'FR-202605-4421 · 18 600 kr', pos: 'left-0 top-[52%] rotate-[-1.5deg]' },
  { icon: Check, tone: 'jade', title: 'Skickad till Fortnox', meta: 'FR-202605-4421 · 18 600 kr', pos: 'left-[24%] top-[77%] rotate-[2.5deg]' },
] as const;

const FLEETS = [
  { href: '/uthyrning/truckar', title: 'Truckar och gaffeltruckar', desc: 'Tekniska data, avtalshyra och tillbehörskontroll.' },
  { href: '/uthyrning/byggmaskiner', title: 'Byggmaskiner och grävmaskiner', desc: 'Reservationer, transport och skaderegistrering.' },
  { href: '/uthyrning/liftar', title: 'Liftar och skylift', desc: 'Besiktning, kontroll vid retur och service.' },
  { href: '/kunder/wts-machinery-solutions', title: 'Kundcase: WTS Machinery Solutions', desc: 'Så används FleetOS i praktiken, med Fortnox och Serviceprotokoll.' },
];

/** Features as plain rows under a hairline: scannable, no card grid. */
function FeatureList({ items, className = '' }: { items: Feature[]; className?: string }) {
  return (
    <div className={`grid grid-cols-1 gap-x-8 gap-y-7 ${className}`}>
      {items.map(({ title, desc }) => (
        <div key={title} className="border-t border-slate-200 pt-4">
          <h3 className="text-[15.5px] font-semibold text-slate-950 tracking-[-0.01em]">{title}</h3>
          <p className="mt-1.5 text-[14.5px] text-slate-600 leading-relaxed text-pretty">{desc}</p>
        </div>
      ))}
    </div>
  );
}

export default function FunktionerPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <JsonLd data={faqJsonLd(faqs)} />
      <PublicHeader />

      <main>
        {/* Hero: CSS-only entrance so the H1 is visible in the server HTML (LCP) */}
        <section className="pt-32 sm:pt-36 lg:pt-40 pb-14 sm:pb-16 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto">
            <Breadcrumbs crumbs={[{ name: 'Funktioner', path: '/funktioner' }]} className="mb-6" />
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-10 items-center">
              {/* Direct children animate in sequence (globals.css .hero-copy): h1, lead, actions. */}
              <div className="hero-copy max-w-3xl">
                <h1 className="text-[36px] sm:text-[48px] lg:text-[54px] font-semibold text-slate-950 tracking-[-0.035em] leading-[1.04] text-balance">
                  Funktioner i affärssystemet för maskinuthyrning
                </h1>
                <p className="mt-6 text-[17px] sm:text-[18px] text-slate-500 leading-relaxed max-w-[58ch] text-pretty">
                  FleetOS följer varje maskin från registrering till uthyrning, retur och fakturaunderlag i Fortnox. Se hela flödet nedan, eller hoppa direkt till den del ni vill läsa om.
                </p>
                <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
                  <PrimaryCta>Boka demo</PrimaryCta>
                  <TextLink href="/demo">Prova demon</TextLink>
                </div>
              </div>

              {/* Desktop: the flow below in four notifications, drifting slightly */}
              <div aria-hidden="true" className="hidden lg:block relative h-[300px]">
                {HERO_EVENTS.map(({ icon, tone, title, meta, pos }, i) => (
                  <AnimateIn key={title} delay={250 + i * 150} direction="scale" className={`absolute ${pos}`}>
                    <EventCard icon={icon} tone={tone} title={title} meta={meta} className="sticker bg-ink" />
                  </AnimateIn>
                ))}
              </div>
            </div>

            <nav aria-label="Innehåll på sidan" className="mt-14 pt-6 border-t border-slate-100">
              <ul className="flex flex-wrap gap-2">
                {JUMP.map(({ href, label }) => (
                  <li key={href}>
                    <a
                      href={href}
                      className="inline-flex items-center rounded-full px-3.5 py-2 text-[14px] font-medium text-slate-700 ring-1 ring-slate-200 transition-colors duration-200 hover:bg-slate-50 hover:text-slate-950 hover:ring-slate-300"
                    >
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </section>

        {/* The whole flow, animated. overflow-clip, not overflow-hidden: a scroll container would
            break the tour's sticky stage on phones. The glow is desktop-only so the sticky ink
            band blends in. */}
        <section id="flodet" className="relative isolate overflow-clip scroll-mt-24 py-24 sm:py-32 px-4 sm:px-6 bg-ink">
          <div aria-hidden="true" className="hidden lg:block device-glow absolute inset-0 -z-10 opacity-50" />
          <div className="max-w-6xl mx-auto">
            <div className="max-w-3xl">
              <h2 className={sectionHeadingDark}>
                Hela flödet, <span className="text-jade">från maskin till faktura</span>
              </h2>
              <p className={sectionLeadDark}>
                Följ en truck genom FleetOS: den läggs upp, hyrs ut, lämnas tillbaka och blir en order i Fortnox. Notiserna säger till när något behöver göras. Välj ett steg för att stanna där.
              </p>
            </div>
            <FlowTour />
          </div>
        </section>

        {/* Machines */}
        <section id="maskiner" className="scroll-mt-24 py-24 sm:py-32 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            <div className="lg:col-span-5">
              <h2 className={sectionHeading}>Maskiner och flotta</h2>
              <p className={sectionLead}>
                Varje maskin har ett eget maskinkort, och hela flottan syns på ett ställe med status, placering och vad maskinen har dragit in.
              </p>
              <FeatureList items={machines} className="mt-10 sm:grid-cols-2 lg:grid-cols-1" />
            </div>
            <AnimateIn className="lg:col-span-7">
              <Screenshot
                src="/screens/maskiner-v2.png"
                width={3024}
                height={2277}
                alt="Maskinflottan i FleetOS med status, kategori, kapacitet, placering, antal uthyrningar och intäkt per maskin"
                sizes="(min-width: 1024px) 660px, 100vw"
                className="aspect-[4/3]"
              />
            </AnimateIn>
          </div>
        </section>

        {/* Booking (id kept: linked from other pages and ads) */}
        <section id="bokning" className="scroll-mt-24 py-24 sm:py-32 px-4 sm:px-6 bg-slate-50">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            <div className="lg:col-span-7">
              <h2 className={sectionHeading}>Bokning och reservation av maskiner</h2>
              <p className={sectionLead}>
                En bokning i FleetOS är en uthyrningsorder med startdatum framåt i tiden. Kunden, maskinen, perioden, priset och avtalet finns på samma order från början, så att inget behöver föras över när hyran startar.
              </p>
              <FeatureList items={booking} className="mt-10 sm:grid-cols-2" />
              <p className="mt-10 text-[15px] text-slate-600 leading-relaxed max-w-[62ch] text-pretty">
                När hyran är slut skickas ordern till Fortnox som underlag för fakturan.{' '}
                <Link href="/integrationer/fortnox" className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900 transition-colors">Läs hur Fortnox-integrationen fungerar</Link>
                {' '}eller{' '}
                <Link href="/kom-igang" className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900 transition-colors">boka en demo</Link>
                {' '}så visar vi bokningsflödet med era egna maskiner.
              </p>
            </div>

            {/* The same orders in the phone, as the workshop sees them */}
            <AnimateIn className="lg:col-span-5">
              <div className="mx-auto w-[68%] max-w-[290px]">
                <div className="rounded-[46px] bg-[#0b0e14] p-[3.4%] ring-1 ring-slate-900/10 shadow-[0_50px_90px_-40px_rgba(15,23,42,0.6)]">
                  <div className="relative aspect-[390/844] overflow-hidden rounded-[38px] bg-white">
                    <Image
                      src="/screens/orders-mobile.png"
                      alt="Uthyrningsorder i FleetOS i mobilen, med reserverade, aktiva och försenade ordrar"
                      fill
                      sizes="290px"
                      className="object-cover object-top"
                    />
                  </div>
                </div>
              </div>
              <p className="mt-4 text-center text-[12px] text-slate-500">Skärmbild från den interaktiva demon med exempeldata.</p>
            </AnimateIn>
          </div>
        </section>

        {/* Orders, agreements and returns */}
        <section id="order-och-retur" className="scroll-mt-24 py-24 sm:py-32 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            <AnimateIn className="lg:col-span-7 lg:order-none order-last">
              <div className="relative aspect-[4/3] overflow-hidden rounded-[1.25rem]">
                <Image
                  src="/Rental-truck-demo-picture.png"
                  alt="Motviktstruck med pall i ett lager"
                  fill
                  sizes="(min-width: 1024px) 660px, 100vw"
                  className="object-cover object-[22%_center]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/50 via-slate-950/0 to-slate-950/0" />
                <EventCard
                  icon={QrCode}
                  tone="jade"
                  title="Retur registrerad via QR"
                  meta="FR-202605-4421 · tillbaka i lager"
                  className="absolute left-4 bottom-4 sm:left-6 sm:bottom-6 bg-ink"
                />
              </div>
            </AnimateIn>
            <div className="lg:col-span-5">
              <h2 className={sectionHeading}>Order, avtal och retur</h2>
              <p className={sectionLead}>
                Ordern samlar kund, maskin, pris och avtal. När maskinen kommer tillbaka registreras returen med maskinens QR-kod, och ordern blir klar för fakturering.
              </p>
              <FeatureList items={orders} className="mt-10 sm:grid-cols-2 lg:grid-cols-1" />
            </div>
          </div>
        </section>

        {/* Invoicing and follow-up */}
        <section id="fakturering" className="scroll-mt-24 py-24 sm:py-32 px-4 sm:px-6 bg-slate-50">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            <div className="lg:col-span-5">
              <h2 className={sectionHeading}>Fakturering och uppföljning</h2>
              <p className={sectionLead}>
                Klara ordrar och delfakturor går till Fortnox med ett klick. Statistiken visar vilka maskiner som lönar sig och vilka som står still.
              </p>
              <FeatureList items={invoicing} className="mt-10 sm:grid-cols-2 lg:grid-cols-1" />
            </div>
            <AnimateIn className="lg:col-span-7">
              <Screenshot
                src="/screens/statistik-v2.png"
                width={2904}
                height={2340}
                alt="Statistik i FleetOS med total intäkt, kostnad, nettoresultat, beläggning, intäkter per månad och maskinlönsamhet"
                sizes="(min-width: 1024px) 660px, 100vw"
                className="aspect-[4/3]"
              />
            </AnimateIn>
          </div>
        </section>

        {/* Integrations */}
        <section id="integrationer" className="scroll-mt-24 py-24 sm:py-32 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto">
            <div className="max-w-3xl">
              <h2 className={sectionHeading}>Integrationer</h2>
              <p className={sectionLead}>
                FleetOS skickar ordrar och delfakturor till Fortnox och hämtar maskiner och kunder från Serviceprotokoll.
              </p>
            </div>
            <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { href: '/integrationer/fortnox', from: 'FleetOS', to: 'Fortnox', title: 'Fortnox-integration', desc: 'Ordrar och delfakturor blir ordrar i Fortnox med kund, hyresrader och artikelnummer. Kunden skapas i Fortnox om den saknas.' },
                { href: '/integrationer/serviceprotokoll', from: 'Serviceprotokoll', to: 'FleetOS', title: 'Serviceprotokoll-integration', desc: 'Maskiner, kunder och anläggningar hämtas automatiskt, med en synk var 30:e minut.' },
              ].map(({ href, from, to, title, desc }) => (
                <Link
                  key={href}
                  href={href}
                  className="group flex flex-col rounded-[1.25rem] bg-slate-50 p-7 sm:p-9 ring-1 ring-slate-900/[0.04] transition-[transform,box-shadow] duration-300 ease-out-strong hover:-translate-y-1 hover:shadow-[0_24px_48px_-32px_rgba(15,23,42,0.35)]"
                >
                  <FlowDiagram from={from} to={to} />
                  <h3 className="mt-8 text-[20px] font-semibold text-slate-950 tracking-tight">{title}</h3>
                  <p className="mt-3 text-[15px] text-slate-600 leading-relaxed text-pretty">{desc}</p>
                  <CardArrow className="mt-auto pt-8">Läs mer</CardArrow>
                </Link>
              ))}
            </div>
            <TextLink href="/integrationer" className="mt-8">Se alla integrationer, även det som är planerat</TextLink>
          </div>
        </section>

        {/* FAQ: fully visible, same layout as the landing page */}
        <section id="fragor" aria-labelledby="faq-heading" className="scroll-mt-24 py-24 sm:py-32 px-4 sm:px-6 border-t border-slate-100">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] gap-12 lg:gap-16">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <h2 id="faq-heading" className="text-[32px] sm:text-[40px] font-semibold text-slate-950 tracking-[-0.025em] leading-[1.1] text-balance">
                Vanliga frågor om affärssystem för maskinuthyrning
              </h2>
              <p className="mt-4 text-[15px] text-slate-500 leading-relaxed max-w-sm text-pretty">
                Hittar du inte svaret? <Link href="/kontakt" className="text-slate-900 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900 transition-colors">Hör av dig</Link>, vi svarar normalt inom en arbetsdag.
              </p>
            </div>
            <dl className="divide-y divide-slate-100 border-y border-slate-100">
              {faqs.map(({ q, a }) => (
                <div key={q} className="py-6 grid grid-cols-1 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-2 md:gap-8">
                  <dt className="text-[15.5px] font-semibold text-slate-900 text-pretty">{q}</dt>
                  <dd className="text-[14.5px] text-slate-600 leading-relaxed text-pretty">{a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Fleet types */}
        <section className="pb-24 sm:pb-32 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto">
            <h2 className={sectionHeading}>FleetOS för din typ av flotta</h2>
            <ul className="mt-12 border-t border-slate-200">
              {FLEETS.map(({ href, title, desc }) => (
                <li key={href} className="border-b border-slate-200">
                  <Link href={href} className="group grid grid-cols-1 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_auto] gap-2 md:gap-10 items-center py-7 md:-mx-5 md:px-5 rounded-[14px] transition-colors duration-200 hover:bg-slate-50">
                    <h3 className="text-[19px] sm:text-[21px] font-semibold text-slate-950 tracking-tight transition-colors group-hover:text-blue-700">{title}</h3>
                    <p className="text-[15px] text-slate-500 leading-relaxed text-pretty">{desc}</p>
                    <span className="hidden md:flex items-center justify-center w-10 h-10 rounded-xl ring-1 ring-slate-200 text-slate-400 transition-[background-color,color,transform] duration-200 ease-out-strong group-hover:bg-blue-600 group-hover:text-white group-hover:ring-blue-600 group-hover:translate-x-0.5">
                      <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <PageCta />
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
