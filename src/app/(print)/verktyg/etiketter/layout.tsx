import type { Metadata } from 'next';
import { VerktygGate } from '@/components/verktyg/Gate';

// Outside the (app) layout on purpose: the label sheet prints without the sidebar.
export const metadata: Metadata = {
  title: 'QR-etiketter – FleetOS Verktyg',
  robots: { index: false, follow: false },
};

export default function EtiketterLayout({ children }: { children: React.ReactNode }) {
  return <VerktygGate mobile>{children}</VerktygGate>;
}
