'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ScanQrCode } from 'lucide-react';
import styles from './tools.module.css';

const stories = [
  {
    label: 'Verktyg',
    title: ['Vem har', 'borrmaskinen?'],
    text: 'Skanna QR-koden och välj projekt i mobilen. Då ser kollegorna vem som tog ut verktyget och när.',
    image: '/verktygsbilder/borrmaskin.webp',
    alt: 'En borrmaskin med QR-etikett och verktygsnummer 042 på arbetsbänken.',
  },
  {
    label: 'Servicebilar',
    title: ['Vad saknas', 'i bilen?'],
    text: 'Se vilka verktyg som hör hemma i servicebilen och vad som saknas innan du åker.',
    image: '/verktygsbilder/servicebil.webp',
    alt: 'En tekniker lastar en verktygslåda i servicebilen.',
  },
  {
    label: 'Förbrukning',
    title: ['Räcker skruven', 'till nästa jobb?'],
    text: 'Registrera uttag på rätt projekt och få en påminnelse när det är dags att beställa mer.',
    image: '/verktygsbilder/forbrukning.webp',
    alt: 'En hantverkare plockar skruv i förrådet.',
  },
];

export default function ToolStories({ demoHref }: { demoHref: string }) {
  const [index, setIndex] = useState(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const move = (delta: number) => setIndex(i => (i + delta + stories.length) % stories.length);

  return (
    <section aria-label="FleetOS Verktyg" aria-roledescription="bildspel"
      onTouchStart={e => {
        const { clientX, clientY } = e.touches[0];
        start.current = e.touches.length === 1 ? { x: clientX, y: clientY } : null;
      }}
      onTouchEnd={e => {
        if (!start.current) return;
        const dx = e.changedTouches[0].clientX - start.current.x;
        const dy = e.changedTouches[0].clientY - start.current.y;
        if (Math.abs(dx) > Math.max(50, Math.abs(dy) * 1.5)) move(dx < 0 ? 1 : -1);
        start.current = null;
      }}
    >
      <div className={styles.hero}>
        <div className={styles.photos}>
          {stories.map(({ image, alt }, i) => (
            <Image key={image} src={image} alt={alt} fill sizes="(max-width: 760px) 145vw, 100vw"
              preload={i === 0} aria-hidden={i !== index}
              className={i === index ? styles.visible : undefined} />
          ))}
        </div>
        <div className={styles.copy}>
          <h1 className="inline-flex items-center gap-3 text-[15px] sm:text-base font-semibold">
            <ScanQrCode size={22} strokeWidth={1.7} aria-hidden /> Verktygshantering med QR-kod
          </h1>
          <div aria-live="polite" aria-atomic="true">
            {stories.map(({ label, title, text }, i) => (
              <div key={label} className={styles.intro} hidden={i !== index}>
                <h2>{title[0]}<br />{title[1]}</h2>
                <p>{text}</p>
              </div>
            ))}
          </div>
          <div className={styles.actions}>
            <Link href={demoHref} className={styles.primary}>Boka demo <ArrowRight size={19} aria-hidden /></Link>
            <a href="#sa-fungerar-det" className={styles.secondary}>Så fungerar det <ArrowDown size={17} aria-hidden /></a>
          </div>
        </div>
      </div>
      <div className="border-b border-slate-200">
        <div className={styles.rail}>
          {stories.map(({ image, label }, i) => (
            <button type="button" className={styles.choice} key={label} aria-pressed={i === index} onClick={() => setIndex(i)}>
              <span className={styles.thumb}><Image fill sizes="144px" src={image} alt="" /></span>
              {label}
            </button>
          ))}
          <div className={styles.arrows}>
            <button type="button" aria-label="Föregående bild" onClick={() => move(-1)}><ArrowLeft aria-hidden /></button>
            <button type="button" aria-label="Nästa bild" onClick={() => move(1)}><ArrowRight aria-hidden /></button>
          </div>
        </div>
      </div>
    </section>
  );
}
