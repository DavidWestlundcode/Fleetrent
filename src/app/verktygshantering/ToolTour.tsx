'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import styles from './tools.module.css';

const steps = [
  { title: 'Skanna etiketten', short: 'Skanna', text: 'Mia skannar borrmaskin 042 med mobilkameran. Verktyget öppnas direkt i webbläsaren.' },
  { title: 'Välj projekt', short: 'Välj projekt', text: 'Hon väljer Sjöskolan och trycker på ”Ta ut till 214”. Nu står borrmaskinen på Mia.' },
  { title: 'Se vem som har den', short: 'Följ upp', text: 'Joel söker på 042 i mobilen. Han ser att Mia tog med den till Sjöskolan för sju minuter sedan.' },
];

// Captured from MobileTool with fictional data, not connected to a customer register.
export default function ToolTour() {
  const [step, setStep] = useState(0);
  const phone = useRef<HTMLButtonElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    if (!phone.current || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setInView(true);
        observer.disconnect();
      }
    }, { threshold: 0.3 });
    observer.observe(phone.current);
    return () => observer.disconnect();
  }, []);

  const advance = () => setStep(i => (i + 1) % steps.length);
  const last = step === steps.length - 1;

  return (
    <section id="sa-fungerar-det" aria-labelledby="tour-title" className={styles.tour}>
      <div className={styles.instructions}>
        <h2 id="tour-title" className={styles.heading}>Ett uttag i tre steg</h2>
        <ol>
          {steps.map(({ title, short, text }, i) => (
            <li key={title}>
              <button type="button" aria-pressed={step === i} onClick={() => setStep(i)}>
                <span className={styles.number}>0{i + 1}</span>
                <span className={styles.fullLabel}>{title}</span>
                <span className={styles.shortLabel}>{short}</span>
                <ArrowRight size={20} aria-hidden />
              </button>
              <p hidden={step !== i}>{text}</p>
            </li>
          ))}
        </ol>
        <p className={styles.explanation}>{steps[step].text}</p>
        <button type="button" onClick={advance} className={styles.next}>
          {last ? <>Visa igen <RotateCcw size={17} aria-hidden /></> : <>Nästa steg <ArrowRight size={18} aria-hidden /></>}
        </button>
      </div>
      <div className={styles.desk}>
        <Image src="/verktygsbilder/arbetsbank.webp" fill sizes="(max-width: 760px) 100vw, 620px" alt="" />
        <button type="button" ref={phone} className={styles.phone} onClick={advance}
          aria-label={last ? 'Visa uttaget igen' : 'Visa nästa steg i mobilen'}>
          <span key={step} className={styles.screen}>
            {step === 0 ? (
              <span className={styles.camera}>
                <Image src="/verktygsbilder/borrmaskin.webp" fill sizes="1152px" alt="" />
                <span className={styles.focus} data-ready={inView} />
              </span>
            ) : (
              <Image src={step === 1 ? '/verktygsbilder/projekt.png' : '/verktygsbilder/utlanad.png'}
                fill sizes="320px" quality={90} alt="" />
            )}
          </span>
        </button>
        <p className="sr-only" aria-live="polite" aria-atomic="true">Steg {step + 1} av 3. {steps[step].text}</p>
      </div>
    </section>
  );
}
