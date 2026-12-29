import Image from 'next/image';
import TruckIcon from '@/components/public/TruckIcon';
import { ArrowRight, Camera, Check, Clock, FileCheck2, Mail, PackageCheck, QrCode } from 'lucide-react';
import { TextLink } from '@/components/public/Marketing';
import { Condition, MachineStatus, TestReturn } from './ReturnExample';
import StorySteps from './StorySteps';
import h from './home.module.css';
import s from './story.module.css';

function MachineRow({ initial = false }: { initial?: boolean }) {
  return (
    <div className={s.machine} data-machine>
      <TruckIcon id="b1" className="[--truck:var(--color-ink)] [--truck-load:var(--color-brand)]" />
      <div><strong>Toyota 8FBN25</strong><span>TRK-001 · 2 500 kg</span></div>
      <MachineStatus initial={initial} />
    </div>
  );
}

function Booking() {
  return (
    <div className={s.body}>
      <h4>Maskinflotta</h4>
      {/* The demo's existing rental badge sits outside this crop. Show availability for the requested period. */}
      <div className={s.fleetCrop}>
        <Image src="/screens/maskiner-v2.png" alt="Maskinkort för Toyota 8FBN25, intern kod TRK-001 i Lager A" width={3024} height={2277} quality={90} sizes="(min-width: 960px) 1180px, 150vw" />
      </div>
      <MachineRow initial />
      <dl className={s.fields}>
        <div><dt>Kund</dt><dd>Lindström Bygg AB</dd></div>
        <div><dt>Beställare</dt><dd>Erik Lindström</dd></div>
        <div><dt>Hyresperiod i demon</dt><dd>10 maj – 10 juni 2026</dd></div>
        <div><dt>Order</dt><dd>Reserverad</dd></div>
      </dl>
    </div>
  );
}

function Agreement() {
  return (
    <div className={s.body}>
      <h4>Hyresavtal</h4>
      <div className={s.orderCrop}>
        <Image src="/screens/order-v2.png" alt="Order FR-202605-4421 med referens PO-4421, Lindström Bygg AB och Toyota 8FBN25" width={3024} height={2280} quality={90} sizes="(min-width: 960px) 940px, 150vw" />
      </div>
      <ol className={s.log} data-log>
        <li><Mail aria-hidden /><div>Skickat till beställaren<span>Erik Lindström · Lindström Bygg AB</span></div></li>
        <li><FileCheck2 aria-hidden /><div>Signerat med BankID<span>Avtalet är sparat på ordern</span></div></li>
        <li><QrCode aria-hidden /><div>Utlämning via QR<span>Toyota 8FBN25 · Uthyrd</span></div></li>
      </ol>
    </div>
  );
}

function Return() {
  return (
    <div className={s.body}>
      <h4>Returregistrering</h4>
      {/* Summary fields and demo readings from FlowQrScene, without the simulated camera. */}
      <div className={s.summary}>
        <div><Check /><span>Skick</span><strong><Condition /></strong></div>
        <div><Clock /><span>Drifttimmar</span><strong>1 248 h</strong></div>
        <div><Camera /><span>Foton</span><strong>2 st</strong></div>
        <div><PackageCheck /><span>Tillbehör</span><strong>Laddare</strong></div>
      </div>
      <p className={s.caption}>Maskinstatus på kontoret</p>
      <MachineRow />
    </div>
  );
}

function Billing() {
  return (
    <div className={s.body}>
      <h4>Fakturaunderlag</h4>
      <dl className={s.fields}>
        <div><dt>Kund</dt><dd>Lindström Bygg AB</dd></div>
        <div><dt>Hyresperiod i demon</dt><dd>10 maj – 10 juni 2026</dd></div>
        <div><dt>Beställare · referens</dt><dd>Erik Lindström · PO-4421</dd></div>
        <div><dt>Kostnadsställe</dt><dd>Från användaren</dd></div>
      </dl>
      <dl className={s.lines} data-lines>
        <div><dt>Hyresrad</dt><dd>Toyota 8FBN25</dd></div>
        <div><dt>Tillägg · artikelnr</dt><dd>Försäkring 1002 · Transport 1003</dd></div>
        <div><dt>Rabatt</dt><dd>Enligt ordern</dd></div>
        <div><dt>Orderbelopp</dt><dd>18 600 kr</dd></div>
      </dl>
      <div className={s.states}>Klar för fakturering <ArrowRight size={16} aria-hidden /> <strong>Skickad till Fortnox</strong></div>
    </div>
  );
}

export default function RentalStory() {
  return (
    <section className={s.story} id="uthyrning" aria-labelledby="flode">
      <div className={h.wrap}>
        <StorySteps intro={
          <>
            <p className={h.chapter}>Så fungerar FleetOS</p>
            <h2 id="flode" className={h.heading}>Från bokning till <span>fakturaunderlag</span></h2>
            <p className={h.lead}>En kund ringer och behöver en truck på fredag. Följ uthyrningen från första samtalet tills ekonomi har underlaget i Fortnox.</p>
          </>
        } steps={[
          {
            id: 'bokning', label: 'Bokning', title: 'Vilken truck är ledig?',
            text: <>
              <p>På måndag morgon söker säljaren på TRK-001 för att se om Toyota 8FBN25 är ledig på fredag. Säljaren väljer Lindström Bygg AB, anläggning, beställare och period och reserverar trucken i förväg.</p>
              <p>Prismallen räknar ut hyran per dag, vecka eller månad. Transport och försäkring kan läggas till på ordern.</p>
            </>,
            view: <Booking />,
          },
          {
            id: 'avtal', label: 'Avtal', title: 'Är avtalet klart?',
            text: <>
              <p>Säljaren skapar avtalet från ordern och mejlar det till beställaren, eller till kunden om beställare saknas. Kunden signerar med BankID utan eget FleetOS-konto.</p>
              <p className={s.fee}>En rörlig avgift tillkommer per skickat avtal.</p>
              <p>Teamet följer signeringen på ordern. Där sparas också det signerade avtalet. Vid utlämningen skannar verkstaden truckens QR-kod med mobilen.</p>
            </>,
            view: <Agreement />,
          },
          {
            id: 'retur', label: 'Retur', title: 'Kan trucken hyras ut igen?',
            text: <>
              <p>Inloggad personal skannar QR-koden och registrerar drifttimmar, skick och tillbehör. Bilder på trucken och eventuella skador sparas med returen.</p>
              <TestReturn />
            </>,
            view: <Return />,
          },
          {
            id: 'underlag', label: 'Underlag', title: 'Vad ska faktureras?',
            text: <>
              <p>Efter returen får ekonomi en notis om att ordern är klar för fakturering. De granskar kund, period, hyresrader, artikelnummer, rabatt, tillägg, referenser, beställare och kostnadsställe.</p>
              <p>När ekonomi skickar underlaget skapas en <strong>order i Fortnox</strong>. Saknas kunden skapas den automatiskt. Fakturering och bokföring sker i Fortnox.</p>
              <aside>
                <h4>Om kunden hyr över flera månader</h4>
                <p>FleetOS påminner när det är dags att delfakturera. Vid avtalshyra skapas månadens delfaktura automatiskt vid månadsskiftet. Ekonomi granskar den före överföring medan trucken är kvar hos kunden.</p>
              </aside>
            </>,
            view: <Billing />,
          },
        ]} />
        <div className={s.links}>
          <TextLink href="/funktioner" dark>Se alla funktioner</TextLink>
          <TextLink href="/demo" dark>Prova den interaktiva demon</TextLink>
        </div>
      </div>
    </section>
  );
}
