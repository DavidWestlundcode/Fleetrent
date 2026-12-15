// Where a lead came from: search, ad, link, direct, and which page brought them in.
//
// The first time the site loads in a tab we note the referrer, any campaign parameters and the
// landing page. That note lives only in the tab's JavaScript memory: client-side navigation keeps
// it, a reload or a new tab starts over. Nothing is written to the device (no cookie, no
// storage), so it needs no consent. It reaches us only inside a submitted lead form.

import { isMarketingPath } from './consent';

export const LEAD_CHANNELS = [
  'Sök (organisk)', 'Annons', 'AI-assistent', 'Sociala medier', 'Länk från annan sajt', 'E-post',
  'Kampanj', 'Direkt', 'Okänd',
] as const;
export type LeadChannel = (typeof LEAD_CHANNELS)[number];

export type LeadSource = {
  channel: LeadChannel;
  /** Search engine, ad network or referring site, e.g. "Google" or "wtsmachinery.se". */
  source: string;
  /** First page seen in the tab: the path only, never the query string. */
  landingPage: string;
  /** Last public page before the form. */
  previousPage: string;
  /** utm_campaign, if the link had one. */
  campaign: string;
};

type Rule = [RegExp, string];

// Checked in this order: mail and AI before search, since Gmail and Gemini live on google.com.
const MAIL: Rule[] = [
  [/^mail\.google\.com$|^com\.google\.android\.gm$/, 'Gmail'],
  [/^outlook\.(live|office|office365)\.com$/, 'Outlook'],
  [/^mail\.yahoo\.com$/, 'Yahoo Mail'],
];
const AI_ASSISTANTS: Rule[] = [
  [/(^|\.)(chatgpt\.com|chat\.openai\.com)$/, 'ChatGPT'],
  [/(^|\.)perplexity\.ai$/, 'Perplexity'],
  [/^gemini\.google\.com$/, 'Gemini'],
  [/^copilot\.microsoft\.com$/, 'Copilot'],
  [/(^|\.)claude\.ai$/, 'Claude'],
];
const SEARCH_ENGINES: Rule[] = [
  [/(^|\.)google\.[a-z.]+$|googlequicksearchbox/, 'Google'],
  [/(^|\.)bing\.com$/, 'Bing'],
  [/(^|\.)duckduckgo\.com$/, 'DuckDuckGo'],
  [/(^|\.)ecosia\.org$/, 'Ecosia'],
  [/(^|\.)search\.yahoo\.com$|(^|\.)yahoo\.com$/, 'Yahoo'],
  [/(^|\.)search\.brave\.com$/, 'Brave Search'],
  [/(^|\.)startpage\.com$/, 'Startpage'],
  [/(^|\.)qwant\.com$/, 'Qwant'],
];
const SOCIAL: Rule[] = [
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, 'Facebook'],
  [/(^|\.)instagram\.com$/, 'Instagram'],
  [/(^|\.)linkedin\.com$|^lnkd\.in$/, 'LinkedIn'],
  [/^t\.co$|(^|\.)(x\.com|twitter\.com)$/, 'X'],
  [/(^|\.)youtube\.com$/, 'YouTube'],
  [/(^|\.)tiktok\.com$/, 'TikTok'],
];
const PAID_MEDIUMS = ['cpc', 'ppc', 'paid', 'paidsearch', 'paid_search', 'paidsocial', 'paid_social', 'ads', 'display', 'banner'];

const match = (host: string, rules: Rule[]) => rules.find(([re]) => re.test(host))?.[1];
const bare = (host: string) => host.replace(/^www\./, '');

/** Pure, so it can be tested: which channel a first page load came from. */
export function classifySource(referrer: string, params: URLSearchParams, ownHost: string):
  { channel: LeadChannel; source: string; campaign: string; internalPath: string } {
  const utmSource = params.get('utm_source') ?? '';
  const utmMedium = (params.get('utm_medium') ?? '').toLowerCase();
  const campaign = params.get('utm_campaign') ?? '';

  let host = '';
  let refPath = '';
  try {
    const url = new URL(referrer);
    host = url.hostname.toLowerCase(); // android-app://com.google.android.gm → com.google.android.gm
    refPath = url.pathname;
  } catch {
    // No referrer (typed address, bookmark, app) or one we can't parse.
  }
  const refName = host ? (match(host, SEARCH_ENGINES) ?? match(host, SOCIAL) ?? bare(host)) : '';
  const result = (channel: LeadChannel, source: string) => ({ channel, source, campaign, internalPath: '' });

  // Ad clicks first: auto-tagging and paid UTMs win over the referrer.
  if (params.has('gclid') || params.has('gbraid') || params.has('wbraid')) return result('Annons', 'Google Ads');
  if (params.has('msclkid')) return result('Annons', 'Microsoft Ads');
  if (PAID_MEDIUMS.includes(utmMedium)) return result('Annons', utmSource || refName || 'okänd');
  if (params.has('fbclid')) return result('Sociala medier', utmSource || 'Facebook/Instagram');
  if (utmMedium === 'email' || utmMedium === 'e-post') return result('E-post', utmSource || 'okänd');
  if (utmMedium === 'social') return result('Sociala medier', utmSource || refName || 'okänd');
  if (utmSource) return result('Kampanj', utmSource);

  if (!host) return result('Direkt', '');
  if (bare(host) === bare(ownHost.toLowerCase())) {
    // A full page load from one of our own pages: the original source is lost.
    return { channel: 'Okänd', source: 'sidan laddades om', campaign, internalPath: refPath };
  }
  const mail = match(host, MAIL);
  if (mail) return result('E-post', mail);
  const ai = match(host, AI_ASSISTANTS);
  if (ai) return result('AI-assistent', ai);
  const search = match(host, SEARCH_ENGINES);
  if (search) return result('Sök (organisk)', search);
  const social = match(host, SOCIAL);
  if (social) return result('Sociala medier', social);
  return result('Länk från annan sajt', bare(host));
}

// Only public page paths are kept. App URLs carry customer, order and tool ids.
const FORM_PATHS = ['/kom-igang', '/login'];
const safePath = (path: string) => (isMarketingPath(path) || FORM_PATHS.includes(path) ? path : '(annan sida)');

let firstTouch: Omit<LeadSource, 'previousPage'> | null = null;
let previousPage = '';

/** Called on every page view (see LeadSourceTracker). */
export function notePageView(pathname: string) {
  if (typeof window === 'undefined') return;
  if (!firstTouch) {
    const c = classifySource(document.referrer, new URLSearchParams(window.location.search), window.location.hostname);
    firstTouch = { channel: c.channel, source: c.source, campaign: c.campaign, landingPage: safePath(pathname) };
    if (c.internalPath && isMarketingPath(c.internalPath) && !FORM_PATHS.includes(c.internalPath)) previousPage = c.internalPath;
  }
  if (isMarketingPath(pathname) && !FORM_PATHS.includes(pathname)) previousPage = pathname;
}

export function getLeadSource(): LeadSource | null {
  return firstTouch ? { ...firstTouch, previousPage } : null;
}

// ---------------------------------------------------------------------------------------------
// Server side: validate what the form sent and turn it into lines for the lead.

const clean = (v: unknown, max: number) =>
  typeof v === 'string' ? v.replace(/[^\p{L}\p{N} .,\-_/()]/gu, '').trim().slice(0, max) : '';
const cleanPath = (v: unknown) => {
  const s = typeof v === 'string' ? v.trim() : '';
  return s === '(annan sida)' || /^\/[\p{L}\p{N}\-_/]{0,150}$/u.test(s) ? s : '';
};

/** Lines like "Källa: Sök (organisk), Google". Empty when the form sent nothing usable. */
export function formatLeadSource(raw: unknown): string {
  if (!raw || typeof raw !== 'object') return '';
  const r = raw as Record<string, unknown>;
  const channel = LEAD_CHANNELS.includes(r.channel as LeadChannel) ? (r.channel as LeadChannel) : 'Okänd';
  const source = clean(r.source, 80);
  const landing = cleanPath(r.landingPage);
  const previous = cleanPath(r.previousPage);
  const campaign = clean(r.campaign, 80);
  return [
    `Källa: ${channel}${source ? `, ${source}` : ''}`,
    landing ? `Kom in på: ${landing}` : null,
    previous && previous !== landing ? `Sida före formuläret: ${previous}` : null,
    campaign ? `Kampanj: ${campaign}` : null,
  ].filter(Boolean).join('\n');
}
