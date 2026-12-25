import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { ChunkErrorReload } from '@/components/ChunkErrorReload';
import { MarketingTags } from '@/components/MarketingTags';
import { ConsentBanner } from '@/components/ConsentBanner';
import { LeadSourceTracker } from '@/components/LeadSourceTracker';
import { SITE_URL } from '@/lib/seo';
import { CONSENT_PREFLIGHT_SCRIPT } from '@/lib/consent';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  display: 'swap',
  variable: '--font-jakarta',
});


// No `alternates.canonical` here on purpose: a canonical in the root layout is inherited by
// every page that doesn't set its own, which pointed /demo, /press etc. at the home page.
// Public pages set a self-referencing canonical via pageMetadata() in src/lib/seo.ts.
// The social image comes from the opengraph-image.tsx file convention.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'FleetOS – uthyrningssystem för maskiner, truckar och liftar',
    template: '%s | FleetOS',
  },
  description: 'FleetOS är ett svenskt uthyrningssystem för företag som hyr ut maskiner, truckar och liftar. Order, hyresavtal, QR-returer och fakturaunderlag till Fortnox.',
  applicationName: 'FleetOS',
  authors: [{ name: 'FleetOS', url: SITE_URL }],
  creator: 'FleetOS',
  publisher: 'DSE ENTERPRISE AB',
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large' },
  },
  openGraph: {
    type: 'website',
    locale: 'sv_SE',
    siteName: 'FleetOS',
  },
  twitter: {
    card: 'summary_large_image',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // data-scroll-behavior: smooth scrolling (globals.css) is for links within a page. Without it, a
    // link far down one page opens the next one far down too, and glides to the top for over a second.
    <html lang="sv" data-scroll-behavior="smooth" className={`h-full ${jakarta.variable}`}>
      <head>
        {/* Must run before paint, so a plain inline script (next/script runs later). */}
        <script dangerouslySetInnerHTML={{ __html: CONSENT_PREFLIGHT_SCRIPT }} />
      </head>
      <body className="h-full bg-slate-50">
        <ChunkErrorReload />
        {/* Google Ads + Meta Pixel: only after cookie consent, and only on marketing pages. */}
        <MarketingTags />
        {/* Where a lead came from: in memory only, no cookie, sent with the demo form. */}
        <LeadSourceTracker />
        {children}
        <ConsentBanner />
      </body>
    </html>
  );
}
