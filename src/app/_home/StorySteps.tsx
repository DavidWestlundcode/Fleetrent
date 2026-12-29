'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Image from 'next/image';
import s from './story.module.css';

type Step = { id: string; label: string; title: string; text: ReactNode; view: ReactNode };

export default function StorySteps({ intro, steps }: { intro: ReactNode; steps: Step[] }) {
  const section = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    // The browser handles navigation and scroll. Only the highlighted step changes here.
    const rows = Array.from(section.current!.querySelectorAll<HTMLElement>('[data-step]'));
    let frame = 0;
    function measure() {
      frame = 0;
      // The text and its view share a row on narrow screens. Track the next
      // heading, so the current view remains selected while reading it.
      const line = Math.min(window.innerHeight * 0.52, 560);
      const next = rows.findIndex(row => row.getBoundingClientRect().top > line);
      setActive(next < 0 ? rows.length - 1 : Math.max(0, next - 1));
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(measure);
    }
    const observer = new ResizeObserver(schedule);
    rows.forEach(row => observer.observe(row));
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={section} className={s.steps} data-steps>
      <div className={s.intro}>{intro}</div>
      <nav data-progress className={s.progress} aria-label="Följ en uthyrning">
        {steps.map(({ id, label }, i) => (
          <a key={id} href={`#${id}`} aria-current={i === active ? 'step' : undefined}>
            <span>0{i + 1}</span>{label}
          </a>
        ))}
      </nav>
      {steps.map(({ id, title, text, view }, i) => (
        <div key={id} className={s.pair} data-active={active === i}>
          <div
            className={s.copy}
            data-step={i}
            id={id}
            tabIndex={-1}
            onFocus={() => setActive(i)}
          >
            <h3><a href={`#${id}`}><span>0{i + 1}</span>{title}</a></h3>
            {text}
          </div>
          <div className={s.panel} data-panel>
            <div className={s.laptop} data-laptop>
              <div className={s.screen}>
                <div className={s.header}><strong>FR-202605-4421</strong><span>Exempeldata</span></div>
                {view}
              </div>
              {i === 0 && (
                <div className={s.dashboard} data-dashboard aria-hidden>
                  <Image src="/screens/dashboard-v2.png" width={3840} height={2400}
                    sizes="(min-width: 1280px) 610px, 44vw" quality={90} alt="" />
                </div>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
