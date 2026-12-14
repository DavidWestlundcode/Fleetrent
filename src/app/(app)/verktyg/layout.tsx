import type { Metadata } from 'next';
import { VerktygGate } from '@/components/verktyg/Gate';

export const metadata: Metadata = {
  title: 'Verktyg – FleetOS',
  robots: { index: false, follow: false },
};

export default function VerktygLayout({ children }: { children: React.ReactNode }) {
  return <VerktygGate>{children}</VerktygGate>;
}
