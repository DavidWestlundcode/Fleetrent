'use client';

import { useEffect, useRef, type ReactNode } from 'react';

// Keep the server-rendered page usable before or without the motion bundle.
export default function HomeContent({ children }: { children: ReactNode }) {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const main = root.current!;
    const preference = window.matchMedia('(prefers-reduced-motion: no-preference)');
    let dispose: (() => void) | undefined;
    let version = 0;
    async function sync() {
      const current = ++version;
      dispose?.();
      dispose = undefined;
      if (!preference.matches) return;
      const motion = await import('./motion').catch(() => null);
      if (motion && current === version) dispose = motion.mountMotion(main);
    }
    sync();
    preference.addEventListener('change', sync);
    return () => {
      version++;
      preference.removeEventListener('change', sync);
      dispose?.();
    };
  }, []);

  return <main ref={root} id="innehall" tabIndex={-1}>{children}</main>;
}
