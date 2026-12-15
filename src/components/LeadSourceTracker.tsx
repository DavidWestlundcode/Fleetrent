'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { notePageView } from '@/lib/attribution';

/** Notes where the visitor came from, in memory only, for the lead forms (see lib/attribution). */
export function LeadSourceTracker() {
  const pathname = usePathname();
  useEffect(() => { notePageView(pathname); }, [pathname]);
  return null;
}
