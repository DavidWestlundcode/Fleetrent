import { SITE_URL } from '@/lib/seo';
import type { Tool } from './types';

export const DAY = 24 * 3_600_000;

/**
 * What a QR label encodes. Always the production address, so a label printed from a preview
 * or from a laptop on localhost still opens the right page when a phone scans it.
 */
export function toolQrUrl(toolId: string) {
  return `${SITE_URL}/v/${toolId}`;
}

/** The tool's own page in the management view, with its whole history. */
export function toolPageHref(toolId: string) {
  return `/verktyg/lista/${toolId}`;
}

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** Compares internal numbers the way people type them: case, spaces and dashes don't matter. */
export function normalizeNumber(v: string) {
  return v.toLowerCase().replace(/[\s\-_.]/g, '');
}

/**
 * Finds a tool from what was typed or scanned: the internal number ("1042", "bh-12"), or the
 * QR code's address, which a hand scanner types out in full.
 */
export function findTool(tools: Tool[], input: string): Tool | undefined {
  const raw = input.trim();
  if (!raw) return undefined;
  const uuid = raw.match(UUID_RE)?.[0]?.toLowerCase();
  if (uuid) {
    const byId = tools.find((t) => t.id === uuid);
    if (byId) return byId;
  }
  const n = normalizeNumber(raw);
  return tools.find((t) => normalizeNumber(t.number) === n);
}

/**
 * Every tool that matches a search, best first. The internal number counts most (exact, then the
 * start of it, then anywhere in it). Otherwise every word must appear somewhere in the number,
 * name, category, brand, model or serial, so "hilti borr" finds "Borrhammare Hilti TE 30".
 */
export function rankTools(tools: Tool[], q: string): { tool: Tool; score: number }[] {
  const term = q.trim().toLowerCase();
  if (!term) return [];
  const n = normalizeNumber(term);
  const words = term.split(/\s+/);
  return tools
    .map((tool) => {
      const num = normalizeNumber(tool.number);
      let score = 0;
      if (n && num === n) score = 100;
      else if (n && num.startsWith(n)) score = 60;
      else if (n && num.includes(n)) score = 40;
      else {
        const name = tool.name.toLowerCase();
        const text = [tool.number, tool.name, tool.category, tool.brand, tool.model, tool.serial].join(' ').toLowerCase();
        if (words.every((w) => text.includes(w))) score = name.startsWith(term) ? 30 : name.includes(term) ? 25 : 20;
      }
      return { tool, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || compareNumbers(a.tool, b.tool));
}

export function searchTools(tools: Tool[], q: string, limit = 8): Tool[] {
  return rankTools(tools, q).slice(0, limit).map((x) => x.tool);
}

export function compareNumbers(a: Tool, b: Tool) {
  return a.number.localeCompare(b.number, 'sv', { numeric: true, sensitivity: 'base' });
}

export function timeAgo(ts: number, now: number): string {
  const diff = Math.max(0, now - ts);
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'nyss';
  if (min < 60) return `${min} min sedan`;
  const h = Math.floor(min / 60);
  if (h < 24 && new Date(ts).getDate() === new Date(now).getDate()) return `${h} tim sedan`;
  const days = Math.floor(diff / DAY);
  if (days <= 1) return 'igår';
  if (days < 60) return `${days} dagar sedan`;
  return formatDate(ts);
}

export function daysSince(ts: number, now: number): number {
  return Math.max(0, Math.floor((now - ts) / DAY));
}

export function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString('sv-SE', { day: 'numeric', month: 'short', year: new Date(ts).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
}

export function formatDateTime(ts: number): string {
  return new Date(ts).toLocaleString('sv-SE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function formatKr(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString('sv-SE', { maximumFractionDigits: 1 })} Mkr`;
  return `${Math.round(n).toLocaleString('sv-SE')} kr`;
}

export function formatQty(n: number): string {
  return n.toLocaleString('sv-SE', { maximumFractionDigits: 2 });
}

export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase() || '?';
}

export function firstName(name: string | undefined | null): string {
  return name?.split(' ')[0] ?? '';
}

export function telHref(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}
