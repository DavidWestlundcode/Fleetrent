import type { Metadata } from 'next';
import { DemoRoot } from './_components/DemoRoot';

// Customer demo of FleetOS Verktyg (tool tracking) for Strandcon AB. Fictional data, not
// linked from the site and kept out of search results.
export const metadata: Metadata = {
  title: 'Verktygshantering – demo för Strandcon AB',
  description: 'Demo av FleetOS Verktyg: uttag, återlämning och överblick över verktyg och maskiner per projekt och person.',
  robots: { index: false, follow: false },
};

export default function VerktygDemoLayout({ children }: { children: React.ReactNode }) {
  return <DemoRoot>{children}</DemoRoot>;
}
