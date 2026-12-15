import type { Metadata } from 'next';
import Link from 'next/link';
import PublicLayout from '@/components/layout/PublicLayout';

// Shown for every unmatched URL and for notFound(). Next.js sends the 404 status itself.
export const metadata: Metadata = {
  title: 'Sidan hittades inte',
  robots: { index: false, follow: true },
};

const LINKS = [
  { href: '/', label: 'Startsidan', desc: 'Översikt över FleetOS' },
  { href: '/funktioner', label: 'Funktioner', desc: 'Order, avtal, QR-returer och fakturaunderlag' },
  { href: '/priser', label: 'Priser', desc: 'Planer och vad som ingår' },
  { href: '/uthyrning/truckar', label: 'Truckuthyrning', desc: 'FleetOS för företag som hyr ut truckar' },
  { href: '/uthyrning/byggmaskiner', label: 'Maskinuthyrning', desc: 'FleetOS för uthyrning av byggmaskiner' },
  { href: '/uthyrning/liftar', label: 'Liftuthyrning', desc: 'FleetOS för företag som hyr ut liftar' },
];

export default function NotFound() {
  return (
    <PublicLayout title="Sidan hittades inte">
      <p className="text-lg text-slate-500 mb-8">
        Sidan du letar efter finns inte, eller så har den flyttats. Här är några sidor som kan hjälpa dig vidare.
      </p>
      <div className="not-prose grid grid-cols-1 sm:grid-cols-2 gap-3 mb-10">
        {LINKS.map(({ href, label, desc }) => (
          <Link
            key={href}
            href={href}
            className="block p-5 bg-slate-50 rounded-xl border border-slate-200 hover:border-slate-300 hover:bg-white transition-colors"
          >
            <span className="block text-sm font-semibold text-slate-900 mb-1">{label}</span>
            <span className="block text-sm text-slate-500">{desc}</span>
          </Link>
        ))}
      </div>
      <p>
        Hittar du inte det du söker? <Link href="/kontakt" className="text-blue-600 hover:underline">Kontakta oss</Link> eller{' '}
        <Link href="/kom-igang" className="text-blue-600 hover:underline">boka en demo</Link>.
      </p>
    </PublicLayout>
  );
}
