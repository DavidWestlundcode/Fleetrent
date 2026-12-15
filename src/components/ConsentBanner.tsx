'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  isMarketingPath, openConsentSettings, parseConsent, readConsentRaw, saveConsent, subscribeConsent,
  subscribeConsentOpen,
} from '@/lib/consent';

// Server snapshot. The banner IS part of the server HTML on marketing pages, so it paints with the
// page instead of appearing after hydration (it was the LCP element on mobile, seconds late).
// Visitors who already chose get it hidden before paint by CONSENT_PREFLIGHT_SCRIPT in the root
// layout, and removed on hydration below.
const SERVER = 'server';

/**
 * Cookie banner for the marketing pages. Both choices are equally easy: same size, same style,
 * one click each. Nothing is loaded before a choice (see MarketingTags).
 */
export function ConsentBanner() {
  const pathname = usePathname();
  const raw = useSyncExternalStore(subscribeConsent, readConsentRaw, () => SERVER);
  const [reopened, setReopened] = useState(false);

  useEffect(() => subscribeConsentOpen(() => setReopened(true)), []);

  if (!isMarketingPath(pathname)) return null;
  if (!reopened && raw !== SERVER && parseConsent(raw) !== null) return null;

  const choose = (marketing: boolean) => {
    saveConsent(marketing);
    setReopened(false);
  };

  const button =
    'h-11 whitespace-nowrap rounded-xl bg-slate-900 px-2 text-[14px] font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-slate-800 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600';

  return (
    <div
      data-consent-banner=""
      data-reopened={reopened ? '' : undefined}
      role="region"
      aria-label="Cookie-inställningar"
      className="fixed inset-x-3 bottom-3 z-[60] rounded-2xl bg-white p-5 shadow-xl shadow-slate-900/10 ring-1 ring-slate-900/10 sm:inset-x-auto sm:bottom-5 sm:left-5 sm:max-w-[420px]"
    >
      <p className="text-[15px] font-semibold text-slate-900">Cookies</p>
      <p className="mt-1.5 text-[14px] leading-relaxed text-slate-600">
        Vi vill använda cookies från Google och Meta för att mäta och anpassa våra annonser. De sätts
        bara om du godkänner, och du kan ändra dig när som helst under Cookie-inställningar längst ned
        på sidan.{' '}
        <Link href="/integritetspolicy#cookies" className="font-medium text-slate-900 underline underline-offset-2">
          Läs mer
        </Link>
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => choose(false)} className={button}>
          Endast nödvändiga
        </button>
        <button type="button" onClick={() => choose(true)} className={button}>
          Godkänn alla
        </button>
      </div>
    </div>
  );
}

/** "Cookie-inställningar" link for the footer: reopens the banner. */
export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={openConsentSettings}
      className={className}
    >
      Cookie-inställningar
    </button>
  );
}
