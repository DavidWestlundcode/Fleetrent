import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, ArrowUpRight, Check } from 'lucide-react';
import { TextLink } from '@/components/public/Marketing';
import Equipment from './Equipment';
import s from './home.module.css';

const comparisons = [
  ['Ligger uppgifterna i Excel, mejl och pärmar?', 'Samla dem på ordern. När ni lägger till en maskin fyller ett foto av typskylten i uppgifterna åt er.'],
  ['Måste säljaren ringa lagret om varje bokning?', 'Säljaren och verkstaden ser samma aktuella status, vem som hyr maskinen och när den ska tillbaka.'],
  ['Har hyran löpt ut medan maskinen är kvar hos kunden?', 'En notis om sen retur hjälper er att följa upp kunden och få med extra hyresdagar i underlaget.'],
  ['Var skrevs skadan upp vid returen?', 'Skanna QR-koden vid utlämning och retur. Dokumentera skick och skador med bilder direkt på ordern.'],
  ['Är en ofta uthyrd maskin också lönsam?', 'Jämför intäkter med kostnader per maskin och se vilka maskiner som står still.'],
];

const industries = [
  ['truckar', 'Truckar', 'Kontrollera kapacitet och lyfthöjd på maskinkortet. Delfakturera långtidshyror varje månad och stäm av laddare och tillbehör vid retur.'],
  ['byggmaskiner', 'Byggmaskiner', 'Reservera maskinen och lägg till transport och deposition på ordern. Läs av drifttimmar och fotografera skador när den kommer tillbaka.'],
  ['liftar', 'Liftar', 'Planera korta hyror utifrån besiktningar och kontroller. Vid retur avgör skicket om liften går till lager eller service.'],
];

export default function Fleet() {
  return (
    <div className={s.paper} data-paper>
      <section className={`${s.wrap} ${s.section} ${s.problems}`}>
        <div>
          <p className={s.chapter}>Excel, mejl och pärmar</p>
          <h2 className={s.heading}>Vad slipper ni leta efter?</h2>
        </div>
        <dl className={s.compare} data-compare>
          {comparisons.map(([question, answer]) => (
            <div key={question}>
              <dt>{question}</dt>
              <dd><Check size={18} aria-hidden />{answer}</dd>
            </div>
          ))}
        </dl>
      </section>
      <div className={`${s.wrap} ${s.stats}`} id="statistik">
        <section>
          <p className={s.chapter}>Statistik</p>
          <h2 className={s.heading}>Vilka maskiner lönar sig?</h2>
          <p className={s.lead}>Följ upp varje maskin och kund. Jämför hyrorna med kostnaderna för inköp, leasing, försäkring och service.</p>
          <p className={s.example}>Exempeldata · hela flottan</p>
          <dl data-metrics>
            <div><dt>Intäkt</dt><dd>527 000 kr</dd><dd>Vad uthyrningen drar in.</dd></div>
            <div><dt>Kostnad</dt><dd>221 340 kr</dd><dd>Uppskattade kostnader för samma period.</dd></div>
            <div><dt>Resultat</dt><dd>305 660 kr</dd><dd>Det som återstår efter kostnaderna.</dd></div>
            <div><dt>Beläggning</dt><dd>38 %</dd><dd>Andelen maskiner som är uthyrda eller reserverade.</dd></div>
          </dl>
          <TextLink href="/funktioner">Se alla funktioner</TextLink>
        </section>
        <div className={s.stage} data-stage>
          <div className={s.surface} data-surface>
            <figure>
              <div className={s.plot} data-plot>
                <Image src="/screens/statistik-v2.png" alt="Statistik i demon. Flottans intäkter per månad och kategori samt 38 procent beläggning." width={2904} height={2340} quality={90} sizes="(min-width: 1024px) 700px, 94vw" />
              </div>
              <figcaption>
                <span>Exempeldata · intäkt minus kostnad</span>
                <strong>527 000 kr − 221 340 kr = <em>305 660 kr i resultat</em></strong>
              </figcaption>
            </figure>
            <Equipment />
          </div>
        </div>
        <section className={s.branches} id="branscher">
          <p className={s.chapter}>Branscher</p>
          <h2 className={s.heading}>Hur fungerar det för er maskinpark?</h2>
          <div className={s.industries} data-industries>
            {industries.map(([slug, name, text]) => (
              <Link href={`/uthyrning/${slug}`} key={slug}>
                <h3>{name}</h3>
                <p>{text}</p>
                <ArrowUpRight aria-hidden />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export function Integrations() {
  return (
    <section className={s.section} id="integrations">
      <svg className={s.roleLinks} data-role-links aria-hidden focusable="false">
        {['admin', 'sales', 'workshop', 'team'].map(role => (
          <g key={role}>
            <path pathLength="1" strokeDasharray="1 1" strokeDashoffset="1" />
            <path pathLength="1" strokeDasharray="0.0001 1.1" strokeWidth="7" />
          </g>
        ))}
      </svg>
      <div className={s.wrap}>
        <p className={s.chapter} data-integration-label>Integrationer</p>
        <h2 className={s.heading}>Hur passar FleetOS med era andra system?</h2>
        <div className={s.flow} data-flow>
          <h3>Serviceprotokoll</h3>
          <div>
            <strong>FleetOS hämtar</strong>
            <ArrowRight aria-hidden />
            <p>Var 30:e minut hämtar FleetOS automatiskt hyresmaskiner med tekniska data, kunder, anläggningar och kontakter.</p>
          </div>
          <h3 data-hub>FleetOS</h3>
          <div>
            <strong>Ni granskar och skickar</strong>
            <ArrowRight aria-hidden />
            <p>När ni har granskat underlagen skickar ni dem som ordrar till Fortnox. Det gäller både avslutade hyror och delfakturor.</p>
          </div>
          <h3>Fortnox</h3>
        </div>
        <div className={s.detailsLinks}>
          <TextLink href="/integrationer/serviceprotokoll">Om Serviceprotokoll</TextLink>
          <TextLink href="/integrationer/fortnox">Om Fortnox</TextLink>
          <TextLink href="/integrationer">Alla integrationer</TextLink>
        </div>
        <p className={s.systems}>Visma är planerad men ännu inte tillgänglig. Har ni ett annat system för GPS eller ekonomi? <Link href="/kontakt">Berätta vad ni behöver</Link> så bedömer vi vad som går att anpassa.</p>
        <article className={s.case} id="wts">
          <div className={s.caseLogo}><Image src="/wts-logo.png" alt="WTS Machinery Solutions" width={200} height={56} /></div>
          <div>
            <h3>Månadsskifte hos WTS Machinery Solutions</h3>
            <p>WTS har löpande avtal med kunder som ofta har flera anläggningar. FleetOS hämtar maskiner, kunder och anläggningar från Serviceprotokoll. WTS kopplar varje order till rätt anläggning och beställare.</p>
            <p>Vid månadsskiftet skapar FleetOS en delfaktura för varje aktiv avtalsorder. WTS granskar underlagen i FleetOS och skickar dem vidare som ordrar till Fortnox.</p>
            <TextLink href="/kunder/wts-machinery-solutions">Läs om uthyrningen hos WTS</TextLink>
          </div>
        </article>
      </div>
    </section>
  );
}

const steps = [
  ['Boka en genomgång', 'Vi går igenom era behov och sätter upp kontot. Ni bjuder in teamet.'],
  ['Lägg upp maskinerna', 'Fotografera typskylten och kontrollera uppgifterna, eller hämta maskiner från Serviceprotokoll. Vi hjälper er också att importera befintliga Excel-data.'],
  ['Skapa första ordern', 'Välj kund, maskin och prismall. FleetOS räknar ut priset och skapar hyresavtalet från ordern.'],
  ['Följ upp uthyrningen', 'Kontrollera beläggning, sena returer och ekonomin för varje maskin.'],
];

export function GettingStarted() {
  return (
    <>
      <section className={s.start} id="how-it-works">
        <div className={s.wrap}>
          <div>
            <p className={s.chapter}>Uppstart</p>
            <h2 className={s.heading}>Så kommer ni igång</h2>
            <ol>
              {steps.map(([title, text], i) => <li key={title}>
                <span>0{i + 1}</span><div><h3>{title}</h3><p>{text}</p></div>
              </li>)}
            </ol>
          </div>
          <figure data-registration>
            <div className={s.focus} aria-hidden />
            <Image src="/Rental-truck-demo-picture.png" alt="Motviktstruck med pall i ett lager" fill sizes="(min-width: 960px) 580px, 90vw" />
            <figcaption>
              <strong>Kontrollera uppgifterna från fotot</strong>
              <span>Exempeldata från en typskylt</span>
              <dl>
                <div><dt>Fabrikat</dt><dd>Toyota</dd></div><div><dt>Modell</dt><dd>8FBN25</dd></div>
                <div><dt>Serienummer</dt><dd>31842</dd></div><div><dt>Kapacitet</dt><dd>2 500 kg</dd></div>
              </dl>
            </figcaption>
          </figure>
        </div>
      </section>
      <section className={s.tools}>
        <div className={s.wrap}>
          <div>
            <p className={s.chapter}>FleetOS Verktyg</p>
            <h2 className={s.heading}>Vem har borrmaskinen?</h2>
            <p className={s.lead}>Med QR-etiketter ser teamet vem som har verktyget och om det är i förrådet, i en servicebil eller på ett projekt.</p>
            <TextLink href="/verktygshantering" dark>Se hur verktygshantering fungerar</TextLink>
          </div>
          <div data-drill>
            <Image src="/verktygsbilder/borrmaskin.webp" alt="Borrmaskin med QR-etikett för utlåning" width={1921} height={819} sizes="(min-width: 960px) 720px, 100vw" />
          </div>
        </div>
      </section>
    </>
  );
}
