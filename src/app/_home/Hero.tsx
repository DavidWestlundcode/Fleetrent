import { getImageProps } from 'next/image';
import Link from 'next/link';
import { ArrowRight, Check, Play } from 'lucide-react';
import { PrimaryCta, EventCard } from '@/components/public/Marketing';
import { PLANS } from '@/lib/plans';
import { ReturnNotice } from './ReturnExample';
import s from './home.module.css';

function Devices() {
  const alt = 'FleetOS i webbläsaren med flottans status, intäkter per månad och varningar för sena returer';
  const desktop = getImageProps({
    src: '/screens/hero-devices.webp', alt, width: 2752, height: 1916,
    sizes: '(min-width: 1420px) 1210px, 85.2vw', quality: 90,
  }).props;
  const phone = getImageProps({
    src: '/screens/hero-phone.webp', alt, width: 450, height: 631,
    sizes: '(min-width: 640px) 280px, min(64vw, 340px)', loading: 'eager', fetchPriority: 'high',
  }).props;

  return (
    <figure className={s.devices} data-device-slot>
      <div className={s.camera} data-camera>
        <div className={s.product} data-product>
          <picture>
            <source media="(min-width: 960px)" srcSet={desktop.srcSet} sizes={desktop.sizes} />
            <img {...phone} alt={alt} />
          </picture>
        </div>
        <div className={s.notifications} data-notices>
          <ReturnNotice />
          <EventCard icon={Check} tone="jade" title="Order skickad till Fortnox" meta="FR-202605-4421 · 18 600 kr" />
        </div>
      </div>
      <figcaption>Bilderna visar exempeldata.</figcaption>
    </figure>
  );
}

export default function Hero() {
  const start = PLANS.find(plan => plan.name === 'Start')!;
  return (
    <section className={s.hero} aria-labelledby="huvudrubrik">
      <div className={s.wrap}>
        <div className={s.heroGrid}>
          <div className={s.copy}>
            <p className={s.chapter}>För maskinuthyrare</p>
            <h1 id="huvudrubrik"><span>Uthyrningssystem</span> för maskiner, <span>truckar och liftar</span></h1>
            <p className={s.phoneIntro}>Bokningar, hyresavtal, utlämning, retur och fakturaunderlag till Fortnox i ett system.</p>
            <p className={s.intro}>
              <span>Se vilka maskiner som är lediga, vem som hyr dem och när de ska tillbaka.</span>{' '}
              Samla bokning, hyresavtal, utlämning och retur på samma order och skicka fakturaunderlaget till Fortnox.
            </p>
            <div className={s.actions}>
              <PrimaryCta>Boka demo</PrimaryCta>
              <Link href="/demo" className={s.try}><Play size={16} aria-hidden /> Prova demon <ArrowRight size={16} aria-hidden /></Link>
            </div>
            <p className={s.phoneCaption}>Skärmbild från den interaktiva demon med exempeldata.</p>
            <p className={s.help}>Prova själv utan inloggning</p>
          </div>
          <Devices />
          <div className={s.rail}>
            <div className={s.customers} role="group" aria-label="Kunder">
              <span>Används av</span>
              <Link href="/kunder/wts-machinery-solutions">
                {/* eslint-disable-next-line @next/next/no-img-element -- Small local wordmarks */}
                <img src="/wts-logo.png" alt="WTS Machinery Solutions" width="200" height="56" loading="lazy" />
              </Link>
              <Link href="/kunder/strandcon">
                {/* eslint-disable-next-line @next/next/no-img-element -- Small local wordmarks */}
                <img src="/strandcon-logo.png" alt="Strandcon AB" width="600" height="80" loading="lazy" />
              </Link>
            </div>
            <Link className={s.price} href="/priser">
              <span>Start från <strong>{start.price.toLocaleString('sv-SE')} kr/mån</strong> exkl. moms</span>
              <span>0 kr i installationsavgift</span>
              <span>Ingen bindningstid</span>
              <strong>Se priser <ArrowRight size={16} aria-hidden /></strong>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
