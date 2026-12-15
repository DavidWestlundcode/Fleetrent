// Ids for the marketing tags (loaded by MarketingTags) and the lead conversion event.

import { isMarketingPath, parseConsent, readConsentRaw } from './consent';

export const GOOGLE_ADS_ID = 'AW-18424604044';
export const META_PIXEL_ID = '1762274715029175';

/**
 * Label of the lead conversion action in Google Ads (Mål → Konverteringar → the action →
 * Tagginstallation → "send_to": 'AW-18424604044/<label>'). Empty means no conversion is sent
 * to Google Ads; Meta still gets its standard Lead event.
 */
const GOOGLE_ADS_LEAD_LABEL = '';

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    gtag?: (...args: unknown[]) => void;
  }
}

/**
 * A submitted demo/lead form, reported as a conversion to Meta and Google Ads. Only with
 * marketing consent and on a marketing page, where the tags are loaded. No form data is sent.
 */
export function trackLeadConversion(product: 'uthyrning' | 'verktyg') {
  if (!isMarketingPath(window.location.pathname)) return;
  if (parseConsent(readConsentRaw())?.marketing !== true) return;
  window.fbq?.('track', 'Lead', { content_category: product });
  if (GOOGLE_ADS_LEAD_LABEL) {
    window.gtag?.('event', 'conversion', { send_to: `${GOOGLE_ADS_ID}/${GOOGLE_ADS_LEAD_LABEL}` });
  }
}
