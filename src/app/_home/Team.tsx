import Image from 'next/image';
import { BatteryFull, Check, Clock, FileText, Signal, Wifi } from 'lucide-react';
import { MachineStatus, ReturnNotice } from './ReturnExample';
import s from './home.module.css';

// The order screen is shared with the desktop handoff. Only the phone
// layout renders the surrounding hardware and system bar.
function OrderPhone() {
  return (
    <div className={s.handset} data-handset>
      <div className={s.glass}>
        <span className={s.statusBar} aria-hidden>
          9:41
          <i />
          <Signal strokeWidth={3} /><Wifi strokeWidth={3} /><BatteryFull />
        </span>
        <picture>
          <Image src="/screens/orders-mobile.png" alt="Verkstadens orderlista i mobilen med FR-202605-4421 och Lindström Bygg AB" width={1170} height={2442} sizes="330px" quality={90} />
        </picture>
      </div>
    </div>
  );
}

export default function Team() {
  return (
    <section className={s.dark} id="team">
      <div className={s.wrap}>
        <div className={`${s.split} ${s.teamIntro}`}>
          <div>
            <p className={`${s.chapter} ${s.wideOnly}`}>Kontoret och verkstaden</p>
            <h2 className={s.heading}>
              <span className={s.wideOnly}>När trucken kommer <em>tillbaka</em></span>
              <span className={s.narrowOnly}>Kontoret och verkstaden <em>ser samma sak</em></span>
            </h2>
          </div>
          <p className={s.lead}>
            <span className={s.wideOnly}>FleetOS fungerar i webbläsaren på dator, surfplatta och mobil. När verkstaden registrerar returen ser säljaren direkt truckens nya status.</span>
            <span className={s.narrowOnly}>FleetOS körs i webbläsaren på dator, surfplatta och mobil. När verkstaden registrerar en retur med QR-koden syns den direkt hos säljarna.</span>
          </p>
        </div>

        <div className={s.showcase}>
          <div className={s.relay} data-relay>
            <div className={s.shared} data-shared>
              <figure className={s.phone}>
                <figcaption>Verkstad · mobil</figcaption>
                <div>
                  <OrderPhone />
                  <ReturnNotice />
                </div>
              </figure>
              <div aria-hidden className={s.signal} data-signal />
              <figure className={s.office}>
                <figcaption>Kontor · dator</figcaption>
                <div>
                  <div className={s.tableCrop}>
                    <Image src="/screens/orders-desktop.png" alt="Orderlistan på kontoret med FR-202605-4421 för Lindström Bygg AB" width={2560} height={1600} sizes="(min-width: 960px) 1320px, 170vw" quality={90} />
                  </div>
                  <div className={s.update} data-office-update>
                    <p>FR-202605-4421 <span>· Retur registrerad via QR</span></p>
                    <div><strong>TRK-001 · Toyota 8FBN25</strong><MachineStatus /></div>
                    <div>Orderstatus <strong>Klar för fakturering</strong></div>
                  </div>
                </div>
              </figure>
            </div>
          </div>
          <p className={s.sample}>Exempeldata från demon</p>
          <ul className={s.events} data-events>
            <li><FileText aria-hidden />Ny order<span>FR-202606-0287 · Lindström Bygg AB</span></li>
            <li><Clock aria-hidden />Försenad retur<span>Volvo L60H · Björk &amp; Söner Anläggning</span></li>
            <li><Check aria-hidden />Klar för fakturering<span>FR-202604-2990 · 15 200 kr</span></li>
          </ul>
        </div>
        <div className={s.roles} id="roller" data-roles>
          <h3>Tre roller</h3>
          <ul>
            <li><span><strong>Admin</strong> hanterar inställningar och användare.</span><i aria-hidden /></li>
            <li><span><strong>Säljare</strong> bokar maskiner och skapar avtal.</span><i aria-hidden /></li>
            <li><span><strong>Verkstad</strong> registrerar utlämning och retur.</span><i aria-hidden /></li>
          </ul>
        </div>
      </div>
    </section>
  );
}
