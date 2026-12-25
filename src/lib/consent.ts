// Cookie consent for the public marketing site.
//
// The visitor's choice is stored in localStorage (strictly necessary: it only remembers the
// choice itself). Marketing tags (Google Ads, Meta Pixel) load only after "Godkänn", and only on
// marketing pages: never inside the app, where URLs carry customer, order and tool ids.

const STORAGE_KEY = 'fleetos-consent';
const CHANGE_EVENT = 'fleetos:consent-change';
const OPEN_EVENT = 'fleetos:consent-open';
/** Ask again after a year, as the consent is then stale. */
const MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

export type Consent = { marketing: boolean; at: string };

/** Marketing pages: tracking may run here (with consent) and the banner is shown here.
 *  Allowlist on purpose: a new app route must never inherit tracking by default. */
const MARKETING_PREFIXES = [
  '/funktioner', '/uthyrning', '/integrationer', '/priser', '/kunder', '/kom-igang', '/om-oss',
  '/kontakt', '/sakerhet', '/handelser', '/changelog', '/roadmap', '/press', '/karriar', '/villkor',
  '/integritetspolicy', '/gdpr', '/skraddarsydd-dashboard', '/verktygshantering', '/mallar', '/demo',
  '/truckutbildning',
];

/**
 * Inline script for <head>, run before the page paints. The banner is part of the server HTML (so
 * it paints with the page and doesn't become a late LCP element); this hides it at once for
 * visitors who already made a valid choice, so it never flashes. Same rules as parseConsent.
 */
// Joined at runtime on purpose: the build's minifier folded the template-literal version wrongly
// and dropped part of the string (a syntax error in the page).
export const CONSENT_PREFLIGHT_SCRIPT = [
  'try{',
  'var r=localStorage.getItem(' + JSON.stringify(STORAGE_KEY) + ');',
  'var c=r?JSON.parse(r):null;',
  'if(c&&typeof c.marketing==="boolean"&&typeof c.at==="string"&&!(Date.now()-new Date(c.at).getTime()>' + MAX_AGE_MS + ')){',
  'var s=document.createElement("style");',
  's.textContent="[data-consent-banner]:not([data-reopened]){display:none}";',
  'document.head.appendChild(s)',
  '}}catch(e){}',
].join('');

export function isMarketingPath(pathname: string | null): boolean {
  if (!pathname) return false;
  // Vercel regenerates the cached home page (ISR) as "/index", so usePathname() says "/index" on
  // the server while the browser says "/". Treat both as home, or the banner is missing from the
  // server HTML and hydration fails (React #418).
  if (pathname === '/' || pathname === '/index') return true;
  return MARKETING_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'));
}

/** Raw stored value: a string, so useSyncExternalStore gets a stable snapshot. */
export function readConsentRaw(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function parseConsent(raw: string | null): Consent | null {
  if (!raw) return null;
  try {
    const c = JSON.parse(raw) as Consent;
    if (typeof c.marketing !== 'boolean' || typeof c.at !== 'string') return null;
    if (Date.now() - new Date(c.at).getTime() > MAX_AGE_MS) return null;
    return c;
  } catch {
    return null;
  }
}

export function saveConsent(marketing: boolean) {
  const value: Consent = { marketing, at: new Date().toISOString() };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Private mode etc.: the choice then lasts for this page view only.
  }
  if (!marketing) clearMarketingCookies();
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribeConsent(onChange: () => void) {
  const onStorage = (e: StorageEvent) => { if (e.key === STORAGE_KEY) onChange(); };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

/** Opens the banner again (the "Cookie-inställningar" link in the footer). */
export function openConsentSettings() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function subscribeConsentOpen(onOpen: () => void) {
  window.addEventListener(OPEN_EVENT, onOpen);
  return () => window.removeEventListener(OPEN_EVENT, onOpen);
}

/** First-party cookies set by Google Ads and the Meta Pixel. Removed when consent is withdrawn. */
const MARKETING_COOKIES = ['_gcl_au', '_gcl_aw', '_gcl_dc', '_fbp', '_fbc'];

function clearMarketingCookies() {
  const host = window.location.hostname;
  const domains = ['', host, `.${host}`, `.${host.replace(/^www\./, '')}`];
  for (const name of MARKETING_COOKIES) {
    for (const d of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/${d ? `; domain=${d}` : ''}`;
    }
  }
}
