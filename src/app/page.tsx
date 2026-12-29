import type { Metadata } from 'next';
import { PrimaryCta, TextLink } from '@/components/public/Marketing';
import PublicHeader from '@/components/public/PublicHeader';
import PublicFooter from '@/components/public/PublicFooter';
import FAQSection from '@/components/public/FAQSection';
import LatestEventsSection from '@/components/public/LatestEventsSection';
import TruckTrainingSection from '@/components/public/TruckTrainingSection';
import JsonLd from '@/components/public/JsonLd';
import { organizationJsonLd, pageMetadata, softwareApplicationJsonLd, websiteJsonLd } from '@/lib/seo';
import HomeContent from './_home/HomeContent';
import Hero from './_home/Hero';
import TruckIcon from '@/components/public/TruckIcon';
import Fleet, { Integrations, GettingStarted } from './_home/Fleet';
import Team from './_home/Team';
import RentalStory from './_home/RentalStory';
import { ReturnExample, MachineStatus } from './_home/ReturnExample';
import s from './_home/home.module.css';

export const metadata: Metadata = pageMetadata({
  path: '/',
  absoluteTitle: true,
  title: 'Uthyrningssystem för maskiner, truckar och liftar | FleetOS',
  description: 'Samla bokningar, hyresavtal, QR-returer och fakturaunderlag till Fortnox i FleetOS. Uthyrningssystem för maskiner, truckar och liftar. Boka en demo.',
});

// Statically cached; the only dynamic content (LatestEventsSection) is revalidated on
// admin writes and at most every 5 minutes.
export const revalidate = 300;

// Prices come from src/lib/plans.ts, the same list /priser shows.
const jsonLd = [organizationJsonLd(), websiteJsonLd(), softwareApplicationJsonLd()];

export default function LandingPage() {
  return (
    <div className={s.page}>
      <JsonLd data={jsonLd} />
      <a className={s.skip} href="#innehall">Hoppa till innehållet</a>
      <PublicHeader />
      <HomeContent>
        <ReturnExample>
          <div className={s.opening} data-opening>
            <Hero />
            <RentalStory />
          </div>
          <Fleet />
          <Team />
          <Integrations />
          <GettingStarted />
          <TruckTrainingSection />
          <LatestEventsSection />
          <FAQSection />
          <section className={s.dark} id="demo">
            <div className={s.wrap}>
              <div className={s.closing}>
                <h2 className={s.heading}>Vill ni se FleetOS med era egna maskiner?</h2>
                <p className={s.lead}>Vi går igenom hur ni bokar, lämnar ut och tar tillbaka en maskin och hur underlaget hamnar i Fortnox.</p>
                <div className={s.actions}>
                  <PrimaryCta>Boka demo</PrimaryCta>
                  <TextLink href="/kontakt" dark>Kontakta oss</TextLink>
                </div>
                <p className={s.month}>Ni betalar månad för månad utan bindningstid.</p>
              </div>
              <div className={s.detail} data-final-order>
                <span>FR-202605-4421 · Exempeldata</span>
                <div className={s.finalTruck}>
                  <TruckIcon id="b1" aria-hidden className="[--truck:var(--color-ice)] [--truck-load:var(--color-jade)]" />
                  <div><strong>Toyota 8FBN25</strong><span>TRK-001</span></div>
                </div>
                <div>Maskinstatus <MachineStatus /></div>
              </div>
            </div>
          </section>
        </ReturnExample>
      </HomeContent>
      <PublicFooter />
    </div>
  );
}
