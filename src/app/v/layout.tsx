import type { Metadata, Viewport } from 'next';
import { VerktygGate } from '@/components/verktyg/Gate';

// What a scanned QR label opens: https://www.fleetos.se/v/<tool id>
export const metadata: Metadata = {
  title: 'Verktyg – FleetOS',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: '#0B1120',
};

export default function ScanLayout({ children }: { children: React.ReactNode }) {
  return <VerktygGate mobile>{children}</VerktygGate>;
}
