'use client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

const noopSubscribe = () => () => {};

export function AnimateIn({
  children,
  className = '',
  delay = 0,
  direction = 'up',
  threshold = 0.08,
  rootMargin = '0px 0px -20px 0px',
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  direction?: 'up' | 'left' | 'right' | 'scale' | 'none';
  /** How much of the element must be visible before it triggers (0-1). Raise this for large
   *  elements (e.g. tall cards) — at the default 0.08, a big card's fade finishes before the
   *  user has scrolled far enough to actually see it happen. */
  threshold?: number;
  rootMargin?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setVisible(true); io.disconnect(); } },
      { threshold, rootMargin }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold, rootMargin]);

  // Reduced motion keeps the fade (it aids comprehension of what's changing) but drops
  // the translate/scale movement, per prefers-reduced-motion guidance.
  const from = reducedMotion ? 'none' :
    direction === 'up' ? 'translateY(20px)' :
    direction === 'left' ? 'translateX(-28px)' :
    direction === 'right' ? 'translateX(28px)' :
    direction === 'scale' ? 'scale(0.95) translateY(10px)' : 'none';

  return (
    <div
      ref={ref}
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'none' : from,
        // iOS-like drawer curve (emil-design-eng) for a heavier, calmer settle.
        transition: `opacity 0.8s cubic-bezier(0.32,0.72,0,1) ${delay}ms, transform 0.8s cubic-bezier(0.32,0.72,0,1) ${delay}ms`,
      }}
    >
      {children}
    </div>
  );
}

export function CountUp({
  end, suffix = '', prefix = '', format = false,
}: {
  end: number; suffix?: string; prefix?: string;
  /** Thousands-separated sv-SE formatting (e.g. 1495 -> "1 495"). A function prop can't cross
   *  the server/client boundary, so this is a flag the client component formats itself. */
  format?: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [count, setCount] = useState(0);
  const [on, setOn] = useState(false);
  // false on the server and during hydration, true afterwards. The server HTML must carry
  // the real value: crawlers and AI bots that don't run JS otherwise read "0 kr per månad".
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const animate = hydrated && !reducedMotion;

  useEffect(() => {
    const el = ref.current;
    if (!el || on || !animate) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, [on, animate]);

  useEffect(() => {
    if (!on) return;
    const t0 = Date.now();
    const dur = 1800;
    let frame = 0;
    const tick = () => {
      const p = Math.min((Date.now() - t0) / dur, 1);
      setCount(Math.round((1 - Math.pow(1 - p, 4)) * end));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [on, end]);

  // Server / no animation: the final value. After hydration the number drops to 0 while it is
  // still off-screen (its AnimateIn parent is at opacity 0) and counts up once scrolled into view.
  const shown = animate ? count : end;
  return <span ref={ref}>{prefix}{format ? shown.toLocaleString('sv-SE') : shown}{suffix}</span>;
}
