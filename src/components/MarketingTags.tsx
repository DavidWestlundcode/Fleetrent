'use client';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { isMarketingPath, parseConsent, readConsentRaw, subscribeConsent } from '@/lib/consent';

const GOOGLE_ADS_ID = 'AW-18424604044';
const META_PIXEL_ID = '1762274715029175';

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    gtag?: (...args: unknown[]) => void;
  }
}

/**
 * Google Ads (gtag) and the Meta Pixel. They load only when the visitor has accepted marketing
 * cookies, and only on marketing pages (see isMarketingPath). Inside the app, URLs carry
 * customer, order and tool ids, which must not be sent to Google or Meta.
 */
export function MarketingTags() {
  const pathname = usePathname();
  const raw = useSyncExternalStore(subscribeConsent, readConsentRaw, () => null);
  const consented = parseConsent(raw)?.marketing === true;
  const active = consented && isMarketingPath(pathname);
  const firstView = useRef(true);

  // Loaded scripts survive client-side navigation. Pause them whenever the visitor leaves the
  // marketing pages (e.g. logs in and lands in the app) or withdraws consent; resume on return.
  useEffect(() => {
    const state = active ? 'granted' : 'denied';
    window.gtag?.('consent', 'update', { ad_storage: state, ad_user_data: state, ad_personalization: state });
    window.fbq?.('consent', active ? 'grant' : 'revoke');
  }, [active]);

  // The pixel snippet tracks the first PageView itself. Client-side navigations don't reload
  // the page, so later marketing-page views are tracked here.
  useEffect(() => {
    if (!active) return;
    if (firstView.current) { firstView.current = false; return; }
    window.fbq?.('track', 'PageView');
  }, [pathname, active]);

  if (!active) return null;

  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ADS_ID}`} strategy="afterInteractive" />
      <Script id="google-ads-gtag" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          window.gtag = gtag;
          gtag('consent', 'default', {
            ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted',
            analytics_storage: 'denied'
          });
          gtag('js', new Date());
          gtag('config', '${GOOGLE_ADS_ID}');
        `}
      </Script>
      <Script id="meta-pixel" strategy="afterInteractive">
        {`
          !function(f,b,e,v,n,t,s)
          {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
          n.callMethod.apply(n,arguments):n.queue.push(arguments)};
          if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
          n.queue=[];t=b.createElement(e);t.async=!0;
          t.src=v;s=b.getElementsByTagName(e)[0];
          s.parentNode.insertBefore(t,s)}(window, document,'script',
          'https://connect.facebook.net/en_US/fbevents.js');
          fbq('init', '${META_PIXEL_ID}');
          fbq('track', 'PageView');
        `}
      </Script>
    </>
  );
}
