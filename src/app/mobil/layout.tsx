import type { Metadata, Viewport } from 'next';
import { VerktygGate } from '@/components/verktyg/Gate';
import { appViewport } from '@/lib/viewport';

// FleetOS Verktyg on the phone. Outside the (app) layout: no sidebar, built for one hand.
export const metadata: Metadata = {
  title: 'Mina verktyg – FleetOS',
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: 'Verktyg', statusBarStyle: 'black-translucent' },
};

export const viewport: Viewport = {
  ...appViewport,
  themeColor: '#0B1120',
};

export default function MobilLayout({ children }: { children: React.ReactNode }) {
  return <VerktygGate mobile>{children}</VerktygGate>;
}
