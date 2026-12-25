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

/**
 * The same for quote requests on /truckutbildning. A conversion action of its own, so that training
 * and software leads are never added together. Count either this or an imported generate_lead in
 * Google Ads, not both.
 */
const GOOGLE_ADS_TRAINING_LABEL = '';

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    gtag?: (...args: unknown[]) => void;
  }
}

/** The visitor accepted marketing cookies, and this is a page where the tags are loaded. */
function canTrack(): boolean {
  return isMarketingPath(window.location.pathname) && parseConsent(readConsentRaw())?.marketing === true;
}

/**
 * A submitted demo/lead form, reported as a conversion to Meta and Google Ads. Only with
 * marketing consent and on a marketing page, where the tags are loaded. No form data is sent.
 */
export function trackLeadConversion(product: 'uthyrning' | 'verktyg') {
  if (!canTrack()) return;
  window.fbq?.('track', 'Lead', { content_category: product });
  if (GOOGLE_ADS_LEAD_LABEL) {
    window.gtag?.('event', 'conversion', { send_to: `${GOOGLE_ADS_ID}/${GOOGLE_ADS_LEAD_LABEL}` });
  }
}

/**
 * Steps on /truckutbildning before the request itself, so that clicks on a quote button and started
 * forms can be told apart from received requests. `button` says where on the page the click was.
 */
export function trackTrainingStep(step: 'offert_klick' | 'formular_start', button?: string) {
  if (!canTrack()) return;
  const params = button ? { knapp: button } : {};
  window.gtag?.('event', `truckutbildning_${step}`, params);
  window.fbq?.('trackCustom', `truckutbildning_${step}`, params);
}

/** A quote request for truck training that the server has confirmed. Once per request, no form data. */
export function trackTrainingLead() {
  if (!canTrack()) return;
  window.gtag?.('event', 'generate_lead', { lead_type: 'truckutbildning' });
  window.fbq?.('track', 'Lead', { content_category: 'truckutbildning' });
  if (GOOGLE_ADS_TRAINING_LABEL) {
    window.gtag?.('event', 'conversion', { send_to: `${GOOGLE_ADS_ID}/${GOOGLE_ADS_TRAINING_LABEL}` });
  }
}
