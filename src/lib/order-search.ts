import type { Article, Customer, Machine, Order } from '@/lib/types';

// Free-text order search shared by the orders list and the global search box.
//
// Every word in the query has to match somewhere in the order (in any field), so
// "lindström laddare" finds Lindström's orders that mention a charger. Matching ignores case
// and accents ("bjork" finds "Björk") and also tries a digits-and-letters-only form, so
// "5594831561" finds org.nr 559483-1561 and "2026108425" finds FR-202610-8425.

export type OrderSearchField = {
  label: string;
  text: string;
  // Already shown as its own column/line in the list, so a match there needs no extra hint.
  visible?: boolean;
};

export type OrderSearchEntry = {
  order: Order;
  fields: (OrderSearchField & { norm: string; compact: string })[];
};

export type OrderSearchHit = { label: string; text: string; start: number; end: number };

const normalize = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const compactOf = (s: string) => s.replace(/[^a-z0-9]/g, '');

export function buildOrderSearchIndex(
  orders: Order[],
  machines: Machine[],
  customers: Customer[],
  articles: Article[] = [],
): OrderSearchEntry[] {
  const machineById = new Map(machines.map((m) => [m.id, m]));
  const customerById = new Map(customers.map((c) => [c.id, c]));
  const articleById = new Map(articles.map((a) => [a.id, a]));

  return orders.map((o) => {
    const customer = customerById.get(o.customerId);
    const machine = machineById.get(o.machineId);
    const swapped = (o.machineSwaps ?? [])
      .flatMap((s) => [s.fromMachineId, s.toMachineId])
      .filter((id) => id !== o.machineId)
      .map((id) => machineById.get(id))
      .filter((m): m is Machine => !!m);

    const raw: OrderSearchField[] = [
      { label: 'Ordernr', text: o.orderNumber, visible: true },
      { label: 'Kund', text: customer?.companyName ?? '', visible: true },
      { label: 'Maskin', text: machine?.name ?? '', visible: true },
      { label: 'Internnr', text: machine?.internalCode ?? '', visible: true },
      { label: 'Maskin', text: [machine?.brand, machine?.model].filter(Boolean).join(' ') },
      { label: 'Serienr', text: machine?.serialNumber ?? '' },
      { label: 'Regnr', text: machine?.registrationNumber ?? '' },
      ...swapped.map((m) => ({ label: 'Utbytt maskin', text: [m.name, m.internalCode, m.serialNumber].filter(Boolean).join(' · ') })),
      { label: 'Intern anteckning', text: o.internalNotes ?? '' },
      { label: 'Anteckning till kund', text: o.customerNotes ?? '' },
      { label: 'Utlämning', text: o.pickupNotes ?? '' },
      { label: 'Retur', text: o.returnNotes ?? '' },
      { label: 'Referens', text: o.orderReference ?? '' },
      { label: 'Beställare', text: [o.ordererName, o.ordererPhone, o.ordererEmail].filter(Boolean).join(' · ') },
      { label: 'Anläggning', text: o.facilityName ?? '' },
      { label: 'Fortnox', text: [o.fortnoxOrderNumber, ...(o.invoicePeriods ?? []).map((p) => p.fortnoxOrderNumber)].filter(Boolean).join(' · ') },
      { label: 'Org.nr', text: customer?.orgNumber ?? '' },
      { label: 'Kundnr', text: customer?.fortnoxCustomerNumber ?? '' },
      { label: 'Kontakt', text: [customer?.contactPerson, customer?.email, customer?.phone].filter(Boolean).join(' · ') },
      { label: 'Tillbehör', text: (o.accessories ?? []).join(', ') },
      {
        label: 'Artiklar',
        text: (o.orderArticles ?? [])
          .map((a) => [articleById.get(a.articleId)?.name, a.description].filter(Boolean).join(' '))
          .filter(Boolean)
          .join(', '),
      },
    ];

    return {
      order: o,
      fields: raw
        .map((f) => ({ ...f, text: f.text.replace(/\s+/g, ' ').trim() })) // notes span lines
        .filter((f) => f.text)
        .map((f) => {
          const norm = normalize(f.text);
          return { ...f, norm, compact: compactOf(norm) };
        }),
    };
  });
}

/**
 * Returns null when the order doesn't match. Otherwise returns the first hit in a field that
 * isn't already shown in the list (e.g. a note), so the list can say why the order matched —
 * or undefined when everything matched in visible columns.
 */
export function matchOrderSearch(entry: OrderSearchEntry, query: string): OrderSearchHit | undefined | null {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return undefined;

  let hint: OrderSearchHit | undefined;
  for (const word of words) {
    const compactWord = compactOf(word);
    let matched = false;
    for (const f of entry.fields) {
      const at = f.norm.indexOf(word);
      // The compact form only helps for words with digits (numbers typed without dashes or
      // spaces); for plain words it would let "abc" match "a-b-c" across unrelated text.
      const compactHit = at < 0 && /\d/.test(compactWord) && compactWord.length >= 3 && f.compact.includes(compactWord);
      if (at < 0 && !compactHit) continue;
      matched = true;
      if (!hint && !f.visible) {
        hint = at >= 0
          ? { label: f.label, text: f.text, start: at, end: at + word.length }
          : { label: f.label, text: f.text, start: -1, end: -1 };
      }
      if (f.visible || hint) break;
    }
    if (!matched) return null;
  }
  return hint;
}

/**
 * A short excerpt of a hit's field around the match, for showing under a search result. Little
 * context before the match and more after, so the highlighted word survives a one-line truncate.
 */
export function searchHitExcerpt(hit: OrderSearchHit, before = 18, after = 60): { before: string; match: string; after: string } {
  const text = hit.text;
  if (hit.start < 0) return { before: text.length > after ? `${text.slice(0, after)}…` : text, match: '', after: '' };
  // NFD-stripping never changes the length of Swedish text (å/ä/ö decompose to 2 chars but the
  // combining mark is removed again), so indices from the normalized field map onto `text`.
  let start = Math.max(0, hit.start - before);
  if (start > 0) {
    // Start on a word, not halfway through one.
    const space = text.indexOf(' ', start);
    if (space >= 0 && space < hit.start) start = space + 1;
  }
  const end = Math.min(text.length, hit.end + after);
  return {
    before: `${start > 0 ? '…' : ''}${text.slice(start, hit.start)}`,
    match: text.slice(hit.start, hit.end),
    after: `${text.slice(hit.end, end)}${end < text.length ? '…' : ''}`,
  };
}
