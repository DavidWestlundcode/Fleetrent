import { type ClassValue, clsx } from 'clsx';
import type { Machine, Order } from './types';

export function cn(...inputs: ClassValue[]) {
  return inputs.filter(Boolean).join(' ');
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('sv-SE', {
    style: 'currency',
    currency: 'SEK',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('sv-SE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(dateString: string): string {
  return new Date(dateString).toLocaleString('sv-SE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// Inclusive of both endpoints: the start day and the return day both count as a
// day of possession (a machine returned the same day it started is still 1 day).
export function daysBetween(startDate: string, endDate: string): number {
  const start = new Date(startDate);
  const end = new Date(endDate);
  return Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

export function isOverdue(plannedReturnDate: string, status: string): boolean {
  if (status !== 'aktiv') return false;
  return new Date(plannedReturnDate) < new Date();
}

export function daysUntil(dateString: string): number {
  const target = new Date(dateString);
  const now = new Date();
  return Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function calcBreakdown(days: number, daily: number, weekly: number, monthly: number) {
  let rem = days;
  const months = monthly > 0 ? Math.floor(rem / 30) : 0;
  if (monthly > 0) rem %= 30;
  const weeks = weekly > 0 ? Math.floor(rem / 7) : 0;
  if (weekly > 0) rem %= 7;
  const remainingDays = rem;
  return {
    months,
    weeks,
    days: remainingDays,
    total: months * monthly + weeks * weekly + remainingDays * daily,
  };
}

// Adds exactly one real calendar month to a date, clamping to the target month's
// last day if the original day-of-month doesn't exist there (e.g. Jan 31 -> Feb 28).
// Always computed in UTC regardless of runtime timezone, since ISO date-only
// strings ("2026-08-17") are parsed as UTC midnight throughout this file.
function addCalendarMonth(dateStr: string): string {
  const d = new Date(dateStr);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth();
  const day = d.getUTCDate();
  const daysInTargetMonth = new Date(Date.UTC(year, month + 2, 0)).getUTCDate();
  return isoDate(new Date(Date.UTC(year, month + 1, Math.min(day, daysInTargetMonth))));
}

// Date-aware version of calcBreakdown for pricing an actual rental span. Whether a full month was
// rented is decided by real calendar-month boundaries (e.g. 17 Aug–16 Sep is exactly one month, even
// though August has 31 days) — NOT a fixed 30-day chunk, which would wrongly add a leftover day for
// any month longer than 30 days, and just as wrongly fail to reach the monthly tier at all for a
// full month spent in February. Weeks are still counted from raw calendar days of whatever remains
// after whole months are removed. Only the final leftover tail is priced using actual billable days,
// respecting chargeWeekends, matching how the daily rate has always been meant to apply to that
// remainder.
export function calcRentalBreakdown(
  startDate: string, endDate: string, chargeWeekends: boolean,
  daily: number, weekly: number, monthly: number
) {
  let months = 0;
  let cursor = startDate;
  const monthsStart = startDate;

  if (monthly > 0) {
    while (true) {
      const nextCursor = addCalendarMonth(cursor);
      // Last day of the [cursor, nextCursor) one-month block, inclusive.
      const blockEnd = isoDate(new Date(new Date(nextCursor).getTime() - 86400000));
      if (blockEnd > endDate) break;
      months++;
      cursor = nextCursor;
    }
  }
  // Last day actually covered by the month tier, for labeling that row's own date range below —
  // distinct from `cursor`, which is already the (exclusive) start of the next tier.
  const monthsEnd = isoDate(new Date(new Date(cursor).getTime() - 86400000));

  const weeksStart = cursor;
  let weeks = 0;
  if (weekly > 0 && cursor <= endDate) {
    weeks = Math.floor(daysBetween(cursor, endDate) / 7);
    if (weeks > 0) {
      cursor = isoDate(new Date(new Date(cursor).getTime() + weeks * 7 * 86400000));
    }
  }
  const weeksEnd = isoDate(new Date(new Date(cursor).getTime() - 86400000));

  // A month/week block's rate is understood to cover its full span through the boundary day
  // where the next block would start (e.g. "1 månad från den 28:e" covers through the 28:e nästa
  // månad) — so once at least one such block has been counted, leftover daily billing starts the
  // day AFTER that boundary, not on it. Without this, an end date landing exactly on the
  // month/week anniversary — the common case right when the "en månad sedan senaste fakturan"
  // reminder fires — always produced one stray extra day on top of an otherwise-clean period.
  if (months > 0 || weeks > 0) {
    cursor = isoDate(new Date(new Date(cursor).getTime() + 86400000));
  }

  // A leftover tail made up of nothing but weekends/holidays costs nothing on top of a month or
  // week block — 30 nov–31 dec is one month, not one month plus nyårsafton. Only a rental with no
  // block at all keeps countBusinessDays' one-day minimum (a machine out just over a weekend).
  const daysStart = cursor;
  const countTail = months > 0 || weeks > 0 ? countWeekdays : countBusinessDays;
  const days = cursor <= endDate
    ? (chargeWeekends ? daysBetween(cursor, endDate) : countTail(cursor, endDate))
    : 0;

  return {
    months,
    weeks,
    days,
    total: months * monthly + weeks * weekly + days * daily,
    // Each tier's OWN date range — a weekly-priced tier and a leftover-days tier never cover the
    // same days, so an invoice line for each should say so, not repeat the whole period's range.
    monthsRange: months > 0 ? `${monthsStart} - ${monthsEnd}` : null,
    weeksRange: weeks > 0 ? `${weeksStart} - ${weeksEnd}` : null,
    daysRange: days > 0 ? `${daysStart} - ${endDate}` : null,
  };
}

// Applies each price tier's own discount % to its own portion of a breakdown, rather than one
// blended discount to the total — a rental billed mostly by month with a 40% monthly discount
// but 0% daily discount needs the 40% applied only to the monthly portion.
export function calcDiscountedTotal(
  breakdown: { months: number; weeks: number; days: number },
  daily: number, weekly: number, monthly: number,
  dailyDiscount = 0, weeklyDiscount = 0, monthlyDiscount = 0
): number {
  return (
    breakdown.months * monthly * (1 - monthlyDiscount / 100) +
    breakdown.weeks * weekly * (1 - weeklyDiscount / 100) +
    breakdown.days * daily * (1 - dailyDiscount / 100)
  );
}

// Just the machine-rental portion (no insurance, no extra articles like transport or
// förlängningsgaffel) — what machine ROI/revenue should be measured against, since those are
// ancillary services, not the machine earning its keep.
export function calcOrderRentalTotal(order: {
  startDate: string; billingEndDate?: string; actualReturnDate?: string; plannedReturnDate?: string;
  chargeWeekends?: boolean; dailyPrice: number; weeklyPrice: number; monthlyPrice: number;
  rentalDiscount?: number; weeklyDiscount?: number; monthlyDiscount?: number;
}): number {
  const endDate = order.billingEndDate || order.actualReturnDate || order.plannedReturnDate || null;
  if (!endDate) return 0;
  const breakdown = calcRentalBreakdown(order.startDate, endDate, order.chargeWeekends ?? false, order.dailyPrice, order.weeklyPrice, order.monthlyPrice);
  return calcDiscountedTotal(
    breakdown, order.dailyPrice, order.weeklyPrice, order.monthlyPrice,
    order.rentalDiscount, order.weeklyDiscount, order.monthlyDiscount
  );
}

// The order's real total: hyra + försäkring + artiklar, computed the same way regardless of
// where it's shown (order detail's Ekonomi box, the orders list, CSV export, …) — replaces
// order.totalPrice, a snapshot saved at creation/return that goes stale once billingEndDate is
// set/changed afterward.
export function calcOrderTotal(order: Order): number {
  const insDisc = order.insuranceDiscount ?? 0;
  const insuranceNet = (order.insuranceCost ?? 0) * (1 - insDisc / 100);
  const articlesNet = (order.orderArticles ?? []).reduce(
    (sum, row) => sum + row.quantity * row.unitPrice * (1 - (row.discountPercent ?? 0) / 100),
    0
  );
  return calcOrderRentalTotal(order) + insuranceNet + articlesNet;
}

function getEasterSunday(year: number): Date {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

function isoDate(d: Date): string {
  return d.toISOString().split('T')[0];
}

// All date arithmetic here is done in UTC (Date.UTC / getUTCDay / setUTCDate), matching how
// ISO date-only strings are parsed and formatted throughout this file. Mixing in local-time
// Date methods previously shifted the movable holidays (midsommar, alla helgons dag, påsk, …)
// back a day in any UTC+ timezone (e.g. Sweden), since isoDate() always formats via UTC.
export function getSwedishHolidays(year: number): Set<string> {
  const easter = getEasterSunday(year);
  const add = (d: Date, n: number) => { const r = new Date(d); r.setUTCDate(r.getUTCDate() + n); return r; };
  const s = new Set<string>();

  // Fixed
  s.add(`${year}-01-01`); s.add(`${year}-01-06`);
  s.add(`${year}-05-01`); s.add(`${year}-06-06`);
  s.add(`${year}-12-24`); s.add(`${year}-12-25`);
  s.add(`${year}-12-26`); s.add(`${year}-12-31`);

  // Midsommarafton — fredag 19-25 juni
  const mid = new Date(Date.UTC(year, 5, 19));
  while (mid.getUTCDay() !== 5) mid.setUTCDate(mid.getUTCDate() + 1);
  s.add(isoDate(mid)); s.add(isoDate(add(mid, 1)));

  // Alla helgons dag — lördag 31 okt–6 nov
  const allS = new Date(Date.UTC(year, 9, 31));
  while (allS.getUTCDay() !== 6) allS.setUTCDate(allS.getUTCDate() + 1);
  s.add(isoDate(allS));

  // Easter-based
  s.add(isoDate(add(easter, -2)));  // Långfredag
  s.add(isoDate(easter));           // Påskdagen
  s.add(isoDate(add(easter, 1)));   // Annandag påsk
  s.add(isoDate(add(easter, 39)));  // Kristi himmelsfärdsdag
  s.add(isoDate(add(easter, 49)));  // Pingstdagen

  return s;
}

// Inclusive of both endpoints, matching daysBetween — the return day is a billable day too.
// Walks the days in UTC like the rest of this file. Stepping with local-time setDate() in a
// Swedish browser kept the clock at local midnight+offset, so after the October DST switch the
// cursor ran an hour past the UTC end and the last day was dropped (10 okt–9 nov gave 20, not 21),
// and after the March switch isoDate() lagged a day and misplaced the Easter holidays.
// Returns 0 for a span of only weekends/holidays; see countBusinessDays for the billable minimum.
export function countWeekdays(start: string, end: string): number {
  const startDate = new Date(`${start.slice(0, 10)}T00:00:00Z`);
  const endDate = new Date(`${end.slice(0, 10)}T00:00:00Z`);
  const holidays = new Set<string>();
  for (let y = startDate.getUTCFullYear(); y <= endDate.getUTCFullYear(); y++) {
    getSwedishHolidays(y).forEach((h) => holidays.add(h));
  }
  let count = 0;
  const cur = new Date(startDate);
  while (cur <= endDate) {
    const day = cur.getUTCDay();
    if (day !== 0 && day !== 6 && !holidays.has(isoDate(cur))) count++;
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return count;
}

// countWeekdays with a one-day minimum: a rental that only spans a weekend is still billed a day.
export function countBusinessDays(start: string, end: string): number {
  return Math.max(1, countWeekdays(start, end));
}

export function generateId(): string {
  return crypto.randomUUID();
}

export function generateOrderNumber(): string {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const random = Math.floor(Math.random() * 9000) + 1000;
  return `FR-${year}${month}-${random}`;
}

export function calculateOccupancyRate(totalRentalDays: number, machineAge: number): number {
  const totalPossibleDays = machineAge * 365;
  if (totalPossibleDays === 0) return 0;
  return Math.min(100, Math.round((totalRentalDays / totalPossibleDays) * 100));
}

export function calculateROI(totalRevenue: number, totalCosts: number): number {
  if (totalCosts === 0) return 0;
  return Math.round(((totalRevenue - totalCosts) / totalCosts) * 100);
}

// Fallback when a machine has no (valid) purchase date, e.g. machines imported from
// Serviceprotokoll. Matches the 12 months the cost calculation always used before.
export const DEFAULT_COST_MONTHS = 12;

/**
 * Total cost of owning a machine, comparable to its lifetime revenue: purchase price plus
 * service records, plus the monthly costs (leasing, financing, insurance, other) for every
 * month since the purchase date. Shared by Statistik and the machine page so they agree.
 */
export function getMachineCost(
  machine: Pick<Machine, 'purchasePrice' | 'purchaseDate' | 'leasingCost' | 'financingCost' | 'insuranceCost' | 'otherCosts' | 'totalServiceCost'>,
  now: Date = new Date(),
): { total: number; monthlyCost: number; months: number; monthsEstimated: boolean } {
  const monthlyCost = machine.leasingCost + machine.financingCost + machine.insuranceCost + machine.otherCosts;
  const purchased = machine.purchaseDate ? new Date(machine.purchaseDate) : null;
  const validDate = purchased && !Number.isNaN(purchased.getTime()) && purchased <= now;
  const months = validDate
    ? Math.max(1, Math.ceil((now.getTime() - purchased.getTime()) / (1000 * 60 * 60 * 24 * 30.44)))
    : DEFAULT_COST_MONTHS;
  return {
    total: machine.purchasePrice + machine.totalServiceCost + monthlyCost * months,
    monthlyCost,
    months,
    monthsEstimated: !validDate,
  };
}

export function calculateRecoveryPercent(totalRevenue: number, purchasePrice: number): number {
  if (purchasePrice === 0) return 0;
  return Math.min(100, Math.round((totalRevenue / purchasePrice) * 100));
}

export function getMatchingTemplate<T extends { category: string; capacityMin: number; capacityMax: number; customerIds?: string[] }>(
  machine: { category: string; capacity: number },
  templates: T[],
  customerId?: string
): T | undefined {
  return templates.find((t) => {
    if (t.category !== machine.category) return false;
    const minOk = t.capacityMin === 0 || machine.capacity >= t.capacityMin;
    const maxOk = t.capacityMax === 0 || machine.capacity <= t.capacityMax;
    if (!minOk || !maxOk) return false;
    // Only enforce the customer restriction when a customerId is actually given — callers
    // asking "which machines fit this template" (no customer in play) get the old behavior.
    if (t.customerIds?.length && customerId) return t.customerIds.includes(customerId);
    return true;
  });
}

type RevenueOrder = {
  status: string;
  startDate: string;
  actualReturnDate?: string;
  plannedReturnDate?: string;
  billingEndDate?: string;
  chargeWeekends?: boolean;
  dailyPrice: number;
  weeklyPrice: number;
  monthlyPrice: number;
  rentalDiscount?: number;
  weeklyDiscount?: number;
  monthlyDiscount?: number;
  invoicePeriods?: { amount: number; endDate: string }[];
};

// Reconstructs *realized* (booked) revenue as dated events — mirrors exactly how the store books
// machine.totalRevenue: each delfaktura books its amount on its period end date, and the remaining
// balance books on the order's actual return date once the machine is returned. Active orders with
// no invoicing yet, and cancelled orders, contribute nothing — matching accounting-accurate revenue
// rather than pipeline/projected revenue. Rental only — insurance/extra articles (transport,
// förlängningsgaffel, …) are ancillary revenue, not the machine's own rental earnings.
export function getRealizedRevenueEvents(orders: RevenueOrder[]): { date: string; amount: number }[] {
  const events: { date: string; amount: number }[] = [];
  orders.forEach((order) => {
    if (order.status === 'annullerad') return;
    const periods = order.invoicePeriods ?? [];
    let invoiced = 0;
    periods.forEach((p) => {
      events.push({ date: p.endDate, amount: p.amount });
      invoiced += p.amount;
    });
    if (order.status === 'avslutad' || order.status === 'klar_for_fakturering') {
      const remaining = Math.max(0, calcOrderRentalTotal(order) - invoiced);
      if (remaining > 0 && order.actualReturnDate) {
        events.push({ date: order.actualReturnDate, amount: remaining });
      }
    }
  });
  return events;
}

type StatsOrder = {
  status: string;
  totalPrice: number;
  startDate: string;
  actualReturnDate?: string;
  plannedReturnDate?: string;
  billingEndDate?: string;
  chargeWeekends?: boolean;
  dailyPrice: number;
  weeklyPrice: number;
  monthlyPrice: number;
  rentalDiscount?: number;
  weeklyDiscount?: number;
  monthlyDiscount?: number;
  machineId: string;
  customerId: string;
  invoicePeriods?: { id: string; amount: number; days: number }[];
  machineSwaps?: { fromMachineId: string; invoicePeriodId?: string }[];
};

// Computed live from orders/invoicePeriods instead of a stored running counter, so it's always
// correct regardless of which code path created a given delfaktura (manual "Ny delfaktura", the
// avtalshyra cron, or a Fortnox send) — there's no separate counter that a code path can forget
// to update. "Realized" = invoiced periods, plus the remaining un-invoiced rental balance once an
// order actually closes (avslutad/klar_for_fakturering) — matches getRealizedRevenueEvents above.
// Rental only — a machine's ROI is about its own earning power, not ancillary services like
// insurance or a transport/förlängningsgaffel article riding along on the same order.
export function getMachineStats(orders: StatsOrder[], machineId: string) {
  let totalRevenue = 0;
  let totalRentalDays = 0;
  let totalRentals = 0;

  for (const order of orders) {
    if (order.status === 'annullerad') continue;
    const periods = order.invoicePeriods ?? [];
    const swaps = order.machineSwaps ?? [];
    let invoicedAmount = 0;
    let invoicedDays = 0;

    for (const p of periods) {
      invoicedAmount += p.amount;
      invoicedDays += p.days;
      // A period referenced by a swap's invoicePeriodId billed the OUTGOING machine's usage.
      const swap = swaps.find((s) => s.invoicePeriodId === p.id);
      const periodMachineId = swap ? swap.fromMachineId : order.machineId;
      if (periodMachineId === machineId) {
        totalRevenue += p.amount;
        totalRentalDays += p.days;
      }
    }

    const isClosed = order.status === 'avslutad' || order.status === 'klar_for_fakturering';
    if (order.machineId === machineId && isClosed) {
      totalRevenue += Math.max(0, calcOrderRentalTotal(order) - invoicedAmount);
      if (order.actualReturnDate) {
        const totalDays = daysBetween(order.startDate, order.actualReturnDate);
        totalRentalDays += Math.max(0, totalDays - invoicedDays);
      }
    }

    if (order.machineId === machineId && order.status !== 'reserverad') totalRentals += 1;
    if (swaps.some((s) => s.fromMachineId === machineId)) totalRentals += 1;
  }

  return { totalRevenue, totalRentalDays, totalRentals };
}

// Per period, not per order — a period keeps whichever customer it was actually billed to
// (period.customerId, snapshotted by editOrder when the order's customer changes), so moving an
// order to a new customer never retroactively moves already-invoiced revenue along with it. Only
// the still-open remaining balance follows the order's current customer, since that hasn't been
// billed to anyone yet.
export function getCustomerTotalSpent(orders: Order[], customerId: string): number {
  let total = 0;
  for (const order of orders) {
    if (order.status === 'annullerad') continue;
    const periods = order.invoicePeriods ?? [];
    let invoicedAmountForThisOrder = 0;
    for (const p of periods) {
      invoicedAmountForThisOrder += p.amount;
      if ((p.customerId ?? order.customerId) === customerId) total += p.amount;
    }
    if (order.customerId === customerId && (order.status === 'avslutad' || order.status === 'klar_for_fakturering')) {
      total += Math.max(0, calcOrderTotal(order) - invoicedAmountForThisOrder);
    }
  }
  return total;
}

type PartialInvoiceOrder = {
  status: string;
  isLongTerm?: boolean;
  startDate: string;
  invoicePeriods?: { endDate: string }[];
};

function lastInvoiceReferenceDate(order: PartialInvoiceOrder): string {
  const periods = order.invoicePeriods ?? [];
  return periods.length > 0
    ? periods.reduce((latest, p) => p.endDate > latest ? p.endDate : latest, periods[0].endDate)
    : order.startDate;
}

export function daysSinceLastInvoice(order: PartialInvoiceOrder): number {
  const referenceDate = lastInvoiceReferenceDate(order);
  return Math.floor((Date.now() - new Date(referenceDate).getTime()) / 86400000);
}

// Last day of the one-month block the next delfaktura covers: it starts the day after the last
// invoiced day (or on the start date), and ends the day before the same date next month — the
// same block calcRentalBreakdown prices as exactly one month. 12 okt -> 11 nov, 12 nov -> 11 dec.
export function nextPartialInvoiceDue(order: PartialInvoiceOrder): string {
  const periods = order.invoicePeriods ?? [];
  const nextStart = periods.length > 0
    ? isoDate(new Date(new Date(lastInvoiceReferenceDate(order)).getTime() + 86400000))
    : order.startDate;
  return isoDate(new Date(new Date(addCalendarMonth(nextStart)).getTime() - 86400000));
}

// Short-term (non-avtalshyra) active orders don't get auto-invoiced by the cron — this flags
// them on the last day of each rental month, so a delfaktura created that day (its end date
// defaults to today) covers exactly one calendar month and the next one starts on the same
// day-of-month: 12 okt–11 nov, 12 nov–11 dec, … A monthly-priced customer then sees the same
// amount on every delfaktura. The first reminder used to be measured from the start date and
// later ones from the last invoiced day, so the first period ran one day long (12 okt–12 nov)
// and every later one started a day later (13 nov–12 dec). Long-term orders are excluded since
// the cron already handles them.
export function needsPartialInvoice(order: PartialInvoiceOrder): boolean {
  if (order.status !== 'aktiv' || order.isLongTerm) return false;
  return nextPartialInvoiceDue(order) <= isoDate(new Date());
}

// "Försenad" isn't a status that ever gets written to an order — it's computed from
// plannedReturnDate so it's always accurate, the same way needsPartialInvoice is.
export function isOrderOverdue(order: { status: string; plannedReturnDate?: string }): boolean {
  return order.status === 'aktiv' && !!order.plannedReturnDate && new Date(order.plannedReturnDate) < new Date();
}

export function getMonthlyRevenueData(orders: RevenueOrder[]) {
  const months: Record<string, number> = {};
  const now = new Date();
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    months[key] = 0;
  }
  getRealizedRevenueEvents(orders).forEach(({ date, amount }) => {
    const d = new Date(date);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (key in months) months[key] += amount;
  });
  return Object.entries(months).map(([month, revenue]) => ({
    month: month.substring(5) + '/' + month.substring(2, 4),
    revenue,
  }));
}

const MONTH_NAMES_SV = ['Jan', 'Feb', 'Mar', 'Apr', 'Maj', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dec'];

// Month-by-month realized revenue for a given calendar year, alongside the same months the year
// before — lets you compare e.g. August this year directly against August last year.
export function getYearlyRevenueComparison(orders: RevenueOrder[], year: number) {
  const current = new Array(12).fill(0);
  const previous = new Array(12).fill(0);

  getRealizedRevenueEvents(orders).forEach(({ date, amount }) => {
    const d = new Date(date);
    const y = d.getFullYear();
    const m = d.getMonth();
    if (y === year) current[m] += amount;
    else if (y === year - 1) previous[m] += amount;
  });

  return MONTH_NAMES_SV.map((month, i) => ({ month, current: current[i], previous: previous[i] }));
}

// Earliest and latest year with any order activity, plus the current year — used to bound year navigation.
export function getOrderYearRange(orders: { startDate: string }[]): { min: number; max: number } {
  const currentYear = new Date().getFullYear();
  if (orders.length === 0) return { min: currentYear, max: currentYear };
  const years = orders.map((o) => new Date(o.startDate).getFullYear());
  return { min: Math.min(...years, currentYear), max: Math.max(...years, currentYear) };
}

// Total realized revenue split by calendar year — e.g. { 2025: 120000, 2026: 45000 }.
export function getRealizedRevenueByYear(orders: RevenueOrder[]): Record<number, number> {
  const byYear: Record<number, number> = {};
  getRealizedRevenueEvents(orders).forEach(({ date, amount }) => {
    const y = new Date(date).getFullYear();
    byYear[y] = (byYear[y] ?? 0) + amount;
  });
  return byYear;
}
