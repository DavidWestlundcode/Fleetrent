'use client';
import { create } from 'zustand';
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { isConnectionFailure } from '@/lib/supabase/resilient-fetch';
import type {
  Machine, Customer, Order, PriceTemplate, ServiceRecord, Article,
  MachineCategory, MachineStatus, FuelType, OrderStatus, ReturnCondition,
  ServiceType, ServiceStatus, ArticleType, ArticleUnit, OrderArticle, ContactPerson, CustomerFacility, SpMachine,
  InvoicePeriod, MachineSwap, ReturnArticleCheck,
} from '@/lib/types';
import { generateOrderNumber, calcRentalBreakdown, calcDiscountedTotal, countBusinessDays, countWeekdays, daysBetween } from '@/lib/utils';

type DbRow = Record<string, unknown>;

function syncQuery(query: unknown, label: string) {
  (query as Promise<{ error: unknown }>).then(({ error }) => {
    if (error) console.error(label, error);
  });
}

// ---- MAPPERS ----

function fromDbMachine(r: DbRow): Machine {
  return {
    id: r.id as string,
    name: r.name as string,
    model: (r.model as string) ?? '',
    brand: (r.brand as string) ?? '',
    serialNumber: (r.serial_number as string) ?? '',
    registrationNumber: (r.registration_number as string) ?? '',
    internalCode: (r.internal_code as string) ?? '',
    category: r.category as MachineCategory,
    capacity: (r.capacity as number) ?? 0,
    fuelType: r.fuel_type as FuelType,
    liftHeight: r.lift_height != null ? (r.lift_height as number) : undefined,
    buildHeight: r.build_height != null ? (r.build_height as number) : undefined,
    forkLength: r.fork_length != null ? (r.fork_length as number) : undefined,
    freeLift: r.free_lift != null ? (r.free_lift as number) : undefined,
    maxReach: r.max_reach != null ? (r.max_reach as number) : undefined,
    digDepth: r.dig_depth != null ? (r.dig_depth as number) : undefined,
    bucketVolume: r.bucket_volume != null ? (r.bucket_volume as number) : undefined,
    workingWeight: r.working_weight != null ? (r.working_weight as number) : undefined,
    enginePower: r.engine_power != null ? (r.engine_power as number) : undefined,
    mastType: (r.mast_type as string) ?? undefined,
    powerUnit: (r.power_unit as string) ?? undefined,
    cabin: (r.cabin as string) ?? undefined,
    year: (r.year as number) ?? 0,
    operatingHours: (r.operating_hours as number) ?? 0,
    status: r.status as MachineStatus,
    images: (r.images as string[]) ?? [],
    documents: (r.documents as string[]) ?? [],
    notes: (r.notes as string) ?? '',
    location: (r.location as string) ?? '',
    qrCode: (r.qr_code as string) ?? '',
    purchasePrice: (r.purchase_price as number) ?? 0,
    purchaseDate: (r.purchase_date as string) ?? '',
    leasingCost: (r.leasing_cost as number) ?? 0,
    financingCost: (r.financing_cost as number) ?? 0,
    insuranceCost: (r.insurance_cost as number) ?? 0,
    serviceCost: (r.service_cost as number) ?? 0,
    otherCosts: (r.other_costs as number) ?? 0,
    totalRevenue: (r.total_revenue as number) ?? 0,
    totalRentals: (r.total_rentals as number) ?? 0,
    totalRentalDays: (r.total_rental_days as number) ?? 0,
    totalServiceCost: (r.total_service_cost as number) ?? 0,
    createdAt: r.created_at as string,
    updatedAt: r.updated_at as string,
  };
}

function toDbMachine(m: Machine, orgId: string): DbRow {
  return {
    id: m.id,
    organization_id: orgId,
    name: m.name,
    model: m.model,
    brand: m.brand,
    serial_number: m.serialNumber,
    registration_number: m.registrationNumber,
    internal_code: m.internalCode,
    category: m.category,
    capacity: m.capacity,
    fuel_type: m.fuelType,
    lift_height: m.liftHeight ?? null,
    build_height: m.buildHeight ?? null,
    fork_length: m.forkLength ?? null,
    free_lift: m.freeLift ?? null,
    max_reach: m.maxReach ?? null,
    dig_depth: m.digDepth ?? null,
    bucket_volume: m.bucketVolume ?? null,
    working_weight: m.workingWeight ?? null,
    engine_power: m.enginePower ?? null,
    mast_type: m.mastType ?? null,
    power_unit: m.powerUnit ?? null,
    cabin: m.cabin ?? null,
    year: m.year,
    operating_hours: m.operatingHours,
    status: m.status,
    images: m.images,
    documents: m.documents,
    notes: m.notes,
    location: m.location,
    qr_code: m.qrCode,
    purchase_price: m.purchasePrice,
    purchase_date: m.purchaseDate || '',
    leasing_cost: m.leasingCost,
    financing_cost: m.financingCost,
    insurance_cost: m.insuranceCost,
    service_cost: m.serviceCost,
    other_costs: m.otherCosts,
    total_revenue: m.totalRevenue,
    total_rentals: m.totalRentals,
    total_rental_days: m.totalRentalDays,
    total_service_cost: m.totalServiceCost,
    created_at: m.createdAt,
    updated_at: m.updatedAt,
  };
}

function fromDbCustomer(r: DbRow): Customer {
  return {
    id: r.id as string,
    companyName: r.company_name as string,
    orgNumber: (r.org_number as string) ?? '',
    contactPerson: (r.contact_person as string) ?? '',
    phone: (r.phone as string) ?? '',
    email: (r.email as string) ?? '',
    invoiceAddress: (r.invoice_address as string) ?? '',
    deliveryAddress: (r.delivery_address as string) ?? '',
    notes: (r.notes as string) ?? '',
    creditLimit: (r.credit_limit as number) ?? 0,
    totalSpent: (r.total_spent as number) ?? 0,
    activeOrders: (r.active_orders as number) ?? 0,
    fortnoxCustomerNumber: (r.fortnox_customer_number as string) || undefined,
    contacts: (r.contacts as ContactPerson[]) ?? [],
    facilities: (r.facilities as CustomerFacility[]) ?? [],
    spMachines: (r.sp_machines as SpMachine[] | null) ?? undefined,
    isActive: (r.is_active as boolean) ?? true,
    createdAt: r.created_at as string,
    spId: (r.sp_id as string) || undefined,
  };
}

function toDbCustomer(c: Customer, orgId: string): DbRow {
  return {
    id: c.id,
    organization_id: orgId,
    company_name: c.companyName,
    org_number: c.orgNumber,
    contact_person: c.contactPerson,
    phone: c.phone,
    email: c.email,
    invoice_address: c.invoiceAddress,
    delivery_address: c.deliveryAddress,
    notes: c.notes,
    credit_limit: c.creditLimit,
    total_spent: c.totalSpent,
    active_orders: c.activeOrders,
    fortnox_customer_number: c.fortnoxCustomerNumber ?? null,
    contacts: c.contacts ?? [],
    facilities: c.facilities ?? [],
    sp_machines: c.spMachines ?? [],
    is_active: c.isActive ?? true,
    created_at: c.createdAt,
    sp_id: c.spId ?? null,
  };
}

function fromDbOrder(r: DbRow): Order {
  const events = ((r.order_events as DbRow[]) ?? []).map((e) => ({
    id: e.id as string,
    type: e.type as string,
    description: (e.description as string) ?? '',
    timestamp: e.timestamp as string,
    userId: (e.user_id as string) ?? '',
  }));
  return {
    id: r.id as string,
    orderNumber: r.order_number as string,
    machineId: r.machine_id as string,
    customerId: r.customer_id as string,
    templateId: r.template_id as string | undefined,
    startDate: r.start_date as string,
    plannedReturnDate: (r.planned_return_date as string) ?? '',
    actualReturnDate: r.actual_return_date as string | undefined,
    billingEndDate: (r.billing_end_date as string) || undefined,
    dailyPrice: (r.daily_price as number) ?? 0,
    weeklyPrice: (r.weekly_price as number) ?? 0,
    monthlyPrice: (r.monthly_price as number) ?? 0,
    transportCost: (r.transport_cost as number) ?? 0,
    deposit: (r.deposit as number) ?? 0,
    totalPrice: (r.total_price as number) ?? 0,
    status: r.status as OrderStatus,
    orderReference: (r.order_reference as string) ?? '',
    internalNotes: (r.internal_notes as string) ?? '',
    customerNotes: (r.customer_notes as string) ?? '',
    accessories: (r.accessories as string[]) ?? [],
    facilityName: (r.facility_name as string) || undefined,
    ordererName: (r.orderer_name as string) || undefined,
    ordererPhone: (r.orderer_phone as string) || undefined,
    ordererEmail: (r.orderer_email as string) || undefined,
    insuranceCost: r.insurance_cost != null ? (r.insurance_cost as number) : undefined,
    returnCondition: r.return_condition as ReturnCondition | undefined,
    returnNotes: r.return_notes as string | undefined,
    returnImages: (r.return_images as string[]) ?? [],
    returnOperatingHours: r.return_operating_hours != null ? (r.return_operating_hours as number) : undefined,
    returnArticleChecks: (r.return_article_checks as ReturnArticleCheck[]) ?? [],
    pickupCondition: r.pickup_condition as ReturnCondition | undefined,
    pickupNotes: r.pickup_notes as string | undefined,
    pickupImages: (r.pickup_images as string[]) ?? [],
    pickupOperatingHours: r.pickup_operating_hours != null ? (r.pickup_operating_hours as number) : undefined,
    pickupCompletedAt: r.pickup_completed_at as string | undefined,
    events,
    rentalArticleId: r.rental_article_id as string | undefined,
    insuranceArticleId: r.insurance_article_id as string | undefined,
    transportArticleId: r.transport_article_id as string | undefined,
    depositArticleId: r.deposit_article_id as string | undefined,
    openEnded: (r.open_ended as boolean) ?? false,
    chargeWeekends: (r.charge_weekends as boolean) ?? false,
    isLongTerm: (r.is_long_term as boolean) ?? false,
    insuranceMonthlyRate: r.insurance_monthly_rate != null ? (r.insurance_monthly_rate as number) : undefined,
    discountPercent: (r.discount_percent as number) ?? 0,
    rentalDiscount: (r.rental_discount as number) ?? 0,
    weeklyDiscount: (r.weekly_discount as number) ?? 0,
    monthlyDiscount: (r.monthly_discount as number) ?? 0,
    transportDiscount: (r.transport_discount as number) ?? 0,
    insuranceDiscount: (r.insurance_discount as number) ?? 0,
    sentToAccounting: (r.sent_to_accounting as boolean) ?? false,
    fortnoxOrderNumber: (r.fortnox_order_number as string) || undefined,
    orderArticles: (r.order_articles as OrderArticle[]) ?? [],
    invoicePeriods: (r.invoice_periods as InvoicePeriod[]) ?? [],
    machineSwaps: (r.machine_swaps as MachineSwap[]) ?? [],
    zignedAgreementId: (r.zigned_agreement_id as string) || undefined,
    signingStatus: (r.signing_status as Order['signingStatus']) || undefined,
    signingUrl: (r.signing_url as string) || undefined,
    createdAt: r.created_at as string,
    createdBy: (r.created_by as string) ?? '',
  };
}

function toDbOrder(o: Order, orgId: string): DbRow {
  return {
    id: o.id,
    organization_id: orgId,
    order_number: o.orderNumber,
    machine_id: o.machineId,
    customer_id: o.customerId,
    template_id: o.templateId ?? null,
    start_date: o.startDate,
    planned_return_date: o.plannedReturnDate || null,
    actual_return_date: o.actualReturnDate ?? null,
    billing_end_date: o.billingEndDate || null,
    daily_price: o.dailyPrice,
    weekly_price: o.weeklyPrice,
    monthly_price: o.monthlyPrice,
    transport_cost: o.transportCost,
    deposit: o.deposit,
    total_price: o.totalPrice,
    status: o.status,
    order_reference: o.orderReference,
    internal_notes: o.internalNotes,
    customer_notes: o.customerNotes,
    facility_name: o.facilityName ?? null,
    orderer_name: o.ordererName ?? null,
    orderer_phone: o.ordererPhone ?? null,
    orderer_email: o.ordererEmail ?? null,
    accessories: o.accessories,
    insurance_cost: o.insuranceCost ?? null,
    return_condition: o.returnCondition ?? null,
    return_notes: o.returnNotes ?? null,
    return_images: o.returnImages,
    return_operating_hours: o.returnOperatingHours ?? null,
    return_article_checks: o.returnArticleChecks ?? [],
    pickup_condition: o.pickupCondition ?? null,
    pickup_notes: o.pickupNotes ?? null,
    pickup_images: o.pickupImages,
    pickup_operating_hours: o.pickupOperatingHours ?? null,
    pickup_completed_at: o.pickupCompletedAt ?? null,
    rental_article_id: o.rentalArticleId ?? null,
    insurance_article_id: o.insuranceArticleId ?? null,
    transport_article_id: o.transportArticleId ?? null,
    deposit_article_id: o.depositArticleId ?? null,
    open_ended: o.openEnded ?? false,
    charge_weekends: o.chargeWeekends ?? false,
    is_long_term: o.isLongTerm ?? false,
    insurance_monthly_rate: o.insuranceMonthlyRate ?? null,
    discount_percent: o.discountPercent ?? 0,
    rental_discount: o.rentalDiscount ?? 0,
    weekly_discount: o.weeklyDiscount ?? 0,
    monthly_discount: o.monthlyDiscount ?? 0,
    transport_discount: o.transportDiscount ?? 0,
    insurance_discount: o.insuranceDiscount ?? 0,
    sent_to_accounting: o.sentToAccounting ?? false,
    fortnox_order_number: o.fortnoxOrderNumber ?? null,
    order_articles: o.orderArticles ?? [],
    invoice_periods: o.invoicePeriods ?? [],
    machine_swaps: o.machineSwaps ?? [],
    zigned_agreement_id: o.zignedAgreementId ?? null,
    signing_status: o.signingStatus ?? null,
    signing_url: o.signingUrl ?? null,
    created_by: o.createdBy || null,
    created_at: o.createdAt,
  };
}

function fromDbTemplate(r: DbRow): PriceTemplate {
  return {
    id: r.id as string,
    name: r.name as string,
    description: (r.description as string) ?? '',
    category: r.category as MachineCategory,
    capacityMin: (r.capacity_min as number) ?? 0,
    capacityMax: (r.capacity_max as number) ?? 0,
    dailyPrice: (r.daily_price as number) ?? 0,
    dailyPriceDiscount: (r.daily_price_discount as number) ?? 0,
    weeklyPrice: (r.weekly_price as number) ?? 0,
    weeklyPriceDiscount: (r.weekly_price_discount as number) ?? 0,
    monthlyPrice: (r.monthly_price as number) ?? 0,
    monthlyPriceDiscount: (r.monthly_price_discount as number) ?? 0,
    longTermDailyPrice: (r.long_term_daily_price as number) ?? 0,
    longTermDailyDiscount: (r.long_term_daily_discount as number) ?? 0,
    longTermWeeklyPrice: (r.long_term_weekly_price as number) ?? 0,
    longTermWeeklyDiscount: (r.long_term_weekly_discount as number) ?? 0,
    longTermMonthlyPrice: (r.long_term_monthly_price as number) ?? 0,
    longTermMonthlyDiscount: (r.long_term_monthly_discount as number) ?? 0,
    insuranceDailyPrice: (r.insurance_daily_price as number) ?? 0,
    insuranceDailyDiscount: (r.insurance_daily_discount as number) ?? 0,
    insuranceWeeklyPrice: (r.insurance_weekly_price as number) ?? 0,
    insuranceWeeklyDiscount: (r.insurance_weekly_discount as number) ?? 0,
    insuranceMonthlyPrice: (r.insurance_monthly_price as number) ?? 0,
    insuranceMonthlyDiscount: (r.insurance_monthly_discount as number) ?? 0,
    startFee: (r.start_fee as number) ?? 0,
    startFeeDiscount: (r.start_fee_discount as number) ?? 0,
    transportCost: (r.transport_cost as number) ?? 0,
    transportDiscount: (r.transport_discount as number) ?? 0,
    deposit: (r.deposit as number) ?? 0,
    minRentalDays: (r.min_rental_days as number) ?? 0,
    standardTerms: (r.standard_terms as string) ?? '',
    internalNote: (r.internal_note as string) ?? '',
    discountPercent: (r.discount_percent as number) ?? 0,
    rentalArticleId: r.rental_article_id as string | undefined,
    insuranceArticleId: r.insurance_article_id as string | undefined,
    transportArticleId: r.transport_article_id as string | undefined,
    depositArticleId: r.deposit_article_id as string | undefined,
    customerIds: (r.customer_ids as string[]) ?? [],
    customerType: (r.customer_type as PriceTemplate['customerType']) ?? 'alla',
    createdAt: r.created_at as string,
  };
}

function toDbTemplate(t: PriceTemplate, orgId: string): DbRow {
  return {
    id: t.id,
    organization_id: orgId,
    name: t.name,
    description: t.description,
    category: t.category,
    capacity_min: t.capacityMin,
    capacity_max: t.capacityMax,
    daily_price: t.dailyPrice,
    daily_price_discount: t.dailyPriceDiscount ?? 0,
    weekly_price: t.weeklyPrice,
    weekly_price_discount: t.weeklyPriceDiscount ?? 0,
    monthly_price: t.monthlyPrice,
    monthly_price_discount: t.monthlyPriceDiscount ?? 0,
    long_term_daily_price: t.longTermDailyPrice,
    long_term_daily_discount: t.longTermDailyDiscount ?? 0,
    long_term_weekly_price: t.longTermWeeklyPrice,
    long_term_weekly_discount: t.longTermWeeklyDiscount ?? 0,
    long_term_monthly_price: t.longTermMonthlyPrice,
    long_term_monthly_discount: t.longTermMonthlyDiscount ?? 0,
    insurance_daily_price: t.insuranceDailyPrice,
    insurance_daily_discount: t.insuranceDailyDiscount ?? 0,
    insurance_weekly_price: t.insuranceWeeklyPrice,
    insurance_weekly_discount: t.insuranceWeeklyDiscount ?? 0,
    insurance_monthly_price: t.insuranceMonthlyPrice,
    insurance_monthly_discount: t.insuranceMonthlyDiscount ?? 0,
    start_fee: t.startFee,
    start_fee_discount: t.startFeeDiscount ?? 0,
    transport_cost: t.transportCost,
    transport_discount: t.transportDiscount ?? 0,
    deposit: t.deposit,
    min_rental_days: t.minRentalDays,
    standard_terms: t.standardTerms,
    internal_note: t.internalNote,
    discount_percent: t.discountPercent ?? 0,
    rental_article_id: t.rentalArticleId || null,
    insurance_article_id: t.insuranceArticleId || null,
    transport_article_id: t.transportArticleId || null,
    deposit_article_id: t.depositArticleId || null,
    customer_ids: t.customerIds ?? [],
    customer_type: t.customerType ?? 'alla',
    created_at: t.createdAt,
  };
}

function fromDbArticle(r: DbRow): Article {
  return {
    id: r.id as string,
    articleNumber: (r.article_number as string) ?? '',
    name: r.name as string,
    description: (r.description as string) ?? '',
    type: r.type as ArticleType,
    unit: r.unit as ArticleUnit,
    defaultPrice: (r.default_price as number) ?? 0,
    accountNumber: (r.account_number as string) ?? '',
    vatRate: (r.vat_rate as number) ?? 25,
    isActive: (r.is_active as boolean) ?? true,
    createdAt: r.created_at as string,
  };
}

function toDbArticle(a: Article, orgId: string): DbRow {
  return {
    id: a.id,
    organization_id: orgId,
    article_number: a.articleNumber,
    name: a.name,
    description: a.description,
    type: a.type,
    unit: a.unit,
    default_price: a.defaultPrice,
    account_number: a.accountNumber,
    vat_rate: a.vatRate,
    is_active: a.isActive,
    created_at: a.createdAt,
  };
}

function fromDbServiceRecord(r: DbRow): ServiceRecord {
  return {
    id: r.id as string,
    machineId: r.machine_id as string,
    type: r.type as ServiceType,
    status: r.status as ServiceStatus,
    description: (r.description as string) ?? '',
    technicianName: (r.technician_name as string) ?? '',
    startDate: r.start_date as string,
    completedDate: r.completed_date as string | undefined,
    cost: (r.cost as number) ?? 0,
    notes: (r.notes as string) ?? '',
    images: (r.images as string[]) ?? [],
    createdAt: r.created_at as string,
  };
}

function toDbServiceRecord(s: ServiceRecord, orgId: string): DbRow {
  return {
    id: s.id,
    organization_id: orgId,
    machine_id: s.machineId,
    type: s.type,
    status: s.status,
    description: s.description,
    technician_name: s.technicianName,
    start_date: s.startDate,
    completed_date: s.completedDate ?? null,
    cost: s.cost,
    notes: s.notes,
    images: s.images,
    created_at: s.createdAt,
  };
}

// Singleton Supabase browser client
let _client: ReturnType<typeof createClient> | null = null;
function sb() {
  if (!_client) _client = createClient();
  return _client;
}

// Throws when a table could not be read, so a lost connection is never shown as an empty fleet.
function assertAnswered(...results: { error: { message: string } | null; status: number }[]) {
  const failed = results.find(isConnectionFailure);
  if (failed) throw new Error(failed.error?.message || 'No answer from the database');
}

// Shared by initialize() and refreshData() — the full set of per-org entity tables the store
// holds. Kept as one function so a plain in-app page navigation (which doesn't refetch on its
// own — the store persists across client-side route changes) can cheaply pull fresh data as a
// baseline under the realtime feed, without duplicating the query list in two places.
async function fetchOrgEntities(orgId: string) {
  const [machinesRes, customersRes, ordersRes, templatesRes, articlesRes, serviceRes] = await Promise.all([
    sb().from('machines').select('*').eq('organization_id', orgId).limit(5000).order('created_at', { ascending: false }),
    sb().from('customers').select('*').eq('organization_id', orgId).limit(5000).order('created_at', { ascending: false }),
    sb().from('orders').select('*, order_events(*)').eq('organization_id', orgId).limit(5000).order('created_at', { ascending: false }),
    sb().from('templates').select('*').eq('organization_id', orgId).limit(500),
    sb().from('articles').select('*').eq('organization_id', orgId).limit(500),
    sb().from('service_records').select('*').eq('organization_id', orgId).limit(5000).order('created_at', { ascending: false }),
  ]);
  assertAnswered(machinesRes, customersRes, ordersRes, templatesRes, articlesRes, serviceRes);
  return {
    machines: (machinesRes.data ?? []).map((r) => fromDbMachine(r as DbRow)),
    customers: (customersRes.data ?? []).map((r) => fromDbCustomer(r as DbRow)),
    orders: (ordersRes.data ?? []).map((r) => fromDbOrder(r as DbRow)),
    templates: (templatesRes.data ?? []).map((r) => fromDbTemplate(r as DbRow)),
    articles: (articlesRes.data ?? []).map((r) => fromDbArticle(r as DbRow)),
    serviceRecords: (serviceRes.data ?? []).map((r) => fromDbServiceRecord(r as DbRow)),
  };
}

// Idempotent apply helpers for realtime echoes — every store write is
// optimistic-first with a client-generated id, so the acting user's own
// write always echoes back through their own realtime subscription a
// moment later. Replacing/removing by id makes re-applying that echo safe.
function upsertById<T extends { id: string }>(list: T[], item: T): T[] {
  const idx = list.findIndex((x) => x.id === item.id);
  if (idx === -1) return [...list, item];
  const next = list.slice();
  next[idx] = item;
  return next;
}
function removeById<T extends { id: string }>(list: T[], id: string): T[] {
  return list.filter((x) => x.id !== id);
}

// ---- STORE INTERFACE ----

interface AppStore {
  machines: Machine[];
  customers: Customer[];
  orders: Order[];
  templates: PriceTemplate[];
  serviceRecords: ServiceRecord[];
  articles: Article[];
  members: { id: string; fullName: string }[];
  organizationId: string | null;
  userId: string | null;
  userName: string | null;
  plan: string;
  maxMachines: number;
  maxUsers: number;
  loading: boolean;
  initialized: boolean;
  /** The first load failed: nothing is known about the organization's data yet. */
  loadError: boolean;
  refreshing: boolean;

  initialize: () => Promise<void>;
  refreshData: () => Promise<void>;
  reset: () => void;

  addMachine: (machine: Omit<Machine, 'id' | 'createdAt' | 'updatedAt'>) => string;
  updateMachine: (id: string, updates: Partial<Machine>) => void;
  deleteMachine: (id: string) => void;

  addCustomer: (customer: Omit<Customer, 'id' | 'createdAt'>) => string;
  updateCustomer: (id: string, updates: Partial<Customer>) => void;
  deleteCustomer: (id: string) => void;

  addOrder: (order: Omit<Order, 'id' | 'orderNumber' | 'createdAt' | 'events' | 'returnImages' | 'pickupImages'>) => string;
  updateOrder: (id: string, updates: Partial<Order>) => void;
  editOrder: (orderId: string, data: {
    machineId: string;
    customerId: string;
    templateId?: string;
    startDate: string;
    plannedReturnDate: string;
    billingEndDate?: string;
    dailyPrice: number;
    weeklyPrice: number;
    monthlyPrice: number;
    transportCost: number;
    deposit: number;
    insuranceCost?: number;
    totalPrice: number;
    internalNotes: string;
    customerNotes: string;
    accessories: string[];
    rentalDiscount?: number;
    weeklyDiscount?: number;
    monthlyDiscount?: number;
    rentalArticleId?: string;
    insuranceArticleId?: string;
    transportArticleId?: string;
    depositArticleId?: string;
    openEnded?: boolean;
    chargeWeekends?: boolean;
    isLongTerm?: boolean;
    insuranceMonthlyRate?: number;
    orderReference?: string;
    orderArticles?: OrderArticle[];
    facilityName?: string;
    ordererName?: string;
    ordererPhone?: string;
    ordererEmail?: string;
  }) => void;
  deleteOrder: (id: string) => void;
  cancelOrder: (id: string) => void;
  returnMachine: (orderId: string, data: {
    returnCondition: string;
    returnNotes: string;
    returnOperatingHours: number;
    returnImages: string[];
    sendToService: boolean;
    finalTotalPrice?: number;
    rentalRevenue?: number;
    returnArticleChecks?: ReturnArticleCheck[];
  }) => void;
  pickupMachine: (orderId: string, data: {
    pickupCondition: string;
    pickupNotes: string;
    pickupOperatingHours: number;
    pickupImages: string[];
  }) => void;

  addTemplate: (template: Omit<PriceTemplate, 'id' | 'createdAt'>) => string;
  updateTemplate: (id: string, updates: Partial<PriceTemplate>) => void;
  deleteTemplate: (id: string) => void;

  addServiceRecord: (record: Omit<ServiceRecord, 'id' | 'createdAt'>) => string;
  updateServiceRecord: (id: string, updates: Partial<ServiceRecord>) => void;

  addArticle: (article: Omit<Article, 'id' | 'createdAt'>) => string;
  updateArticle: (id: string, updates: Partial<Article>) => void;
  deleteArticle: (id: string) => void;

  activateReservedOrders: () => void;

  addInvoicePeriod: (orderId: string, period: Omit<InvoicePeriod, 'id' | 'createdAt'>) => void;
  editInvoicePeriod: (orderId: string, periodId: string, updates: { days: number; amount: number; manualAmount?: boolean }) => void;
  markInvoicePeriodSent: (orderId: string, periodId: string, fortnoxOrderNumber: string) => void;
  swapOrderMachine: (orderId: string, data: { newMachineId: string; reason?: string; sendOldToService?: boolean }) => void;
}

const EMPTY_STATE = {
  machines: [] as Machine[],
  customers: [] as Customer[],
  orders: [] as Order[],
  templates: [] as PriceTemplate[],
  serviceRecords: [] as ServiceRecord[],
  articles: [] as Article[],
  members: [] as { id: string; fullName: string }[],
  organizationId: null as string | null,
  userId: null as string | null,
  userName: null as string | null,
  plan: 'basic',
  maxMachines: 15,
  maxUsers: 5,
  loading: false,
  initialized: false,
  loadError: false,
  refreshing: false,
};

// ---- STORE ----

export const useStore = create<AppStore>()((set, get) => ({
  ...EMPTY_STATE,

  initialize: async () => {
    const { initialized, loading } = get();
    if (initialized || loading) return;
    set({ loading: true, loadError: false });

    try {
      const { data: { user }, error: userError } = await sb().auth.getUser();
      if (!user) {
        if (isAuthRetryableFetchError(userError)) throw userError;
        set({ loading: false, initialized: true });
        return;
      }

      const profileRes = await sb()
        .from('profiles')
        .select('organization_id')
        .eq('id', user.id)
        .single();
      assertAnswered(profileRes);
      const profile = profileRes.data;

      let orgId: string | null = profile?.organization_id as string ?? null;

      if (!orgId) {
        // Profile missing or has no org — auto-create via server route
        let unanswered = false;
        try {
          const res = await fetch('/api/ensure-org', { method: 'POST' });
          if (res.ok) {
            const data = await res.json();
            orgId = data.organization_id ?? null;
          }
          unanswered = res.status === 503;
        } catch {
          // Schema not yet applied — swallow and show empty state
        }
        if (unanswered) throw new Error('Could not check the profile');
      }

      if (!orgId) {
        set({ loading: false, initialized: true });
        return;
      }

      // organization_members and profiles don't share a direct FK (both point
      // to auth.users independently), so this can't be embedded in one query —
      // fetch member ids for this org, then look up their profiles. This also
      // means someone who has since switched their active org elsewhere still
      // resolves correctly here, since membership (not "currently active org")
      // is what determines who belongs to this org's member list.
      const membersPromise = (async () => {
        const { data: rows } = await sb().from('organization_members').select('user_id').eq('organization_id', orgId);
        const ids = (rows ?? []).map((r) => r.user_id as string);
        if (!ids.length) return [];
        const { data } = await sb().from('profiles').select('id, full_name').in('id', ids);
        return data ?? [];
      })();

      const [entities, memberRows, orgRes] = await Promise.all([
        fetchOrgEntities(orgId),
        membersPromise,
        sb().from('organizations').select('plan, max_machines, max_users').eq('id', orgId).single(),
      ]);

      assertAnswered(orgRes);

      const members = memberRows.map((r) => ({
        id: r.id as string,
        fullName: (r.full_name as string) || 'Okänd användare',
      }));

      const currentMember = members.find((m) => m.id === user.id);

      set({
        organizationId: orgId,
        userId: user.id,
        userName: currentMember?.fullName ?? null,
        plan: (orgRes.data?.plan as string) ?? 'basic',
        maxMachines: (orgRes.data?.max_machines as number) ?? 15,
        maxUsers: (orgRes.data?.max_users as number) ?? 5,
        members,
        ...entities,
        loading: false,
        initialized: true,
      });
      get().activateReservedOrders();
      subscribeRealtime(orgId);
    } catch (e) {
      console.error('Store initialization failed:', e);
      set({ loading: false, loadError: true });
    }
  },

  // Baseline freshness under the realtime feed: a plain in-app navigation between pages doesn't
  // refetch on its own (the store persists across client-side route changes, initialize() only
  // ever runs once), so if the realtime socket ever misses something, data could sit stale
  // indefinitely with no other way to notice. Called on every pathname change (see
  // AppInitializer) so switching e.g. dashboard → orders always shows the latest.
  refreshData: async () => {
    const { organizationId, initialized, refreshing } = get();
    if (!organizationId || !initialized || refreshing) return;
    set({ refreshing: true });
    try {
      const entities = await fetchOrgEntities(organizationId);
      set({ ...entities, refreshing: false });
    } catch (e) {
      console.error('refreshData failed:', e);
      set({ refreshing: false });
    }
  },

  addInvoicePeriod: (orderId, periodData) => {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const period: InvoicePeriod = { ...periodData, id, createdAt: now };
    const order = get().orders.find((o) => o.id === orderId);
    if (!order) return;

    set((s) => ({
      orders: s.orders.map((o) =>
        o.id === orderId ? { ...o, invoicePeriods: [...(o.invoicePeriods ?? []), period] } : o
      ),
      machines: s.machines.map((m) =>
        m.id === order.machineId
          ? { ...m, totalRevenue: m.totalRevenue + period.amount, totalRentalDays: m.totalRentalDays + period.days, updatedAt: now }
          : m
      ),
      customers: s.customers.map((c) =>
        c.id === order.customerId ? { ...c, totalSpent: c.totalSpent + period.amount } : c
      ),
    }));

    const { organizationId } = get();
    if (organizationId) {
      const updatedOrder = get().orders.find((o) => o.id === orderId);
      const updatedMachine = get().machines.find((m) => m.id === order.machineId);
      const updatedCustomer = get().customers.find((c) => c.id === order.customerId);
      const client = sb();
      Promise.all([
        updatedOrder ? client.from('orders').update({ invoice_periods: updatedOrder.invoicePeriods ?? [] }).eq('id', orderId) : Promise.resolve({ error: null }),
        updatedMachine ? client.from('machines').update({ total_revenue: updatedMachine.totalRevenue, total_rental_days: updatedMachine.totalRentalDays, updated_at: now }).eq('id', order.machineId) : Promise.resolve({ error: null }),
        updatedCustomer ? client.from('customers').update({ total_spent: updatedCustomer.totalSpent }).eq('id', order.customerId) : Promise.resolve({ error: null }),
      ]).then((results) => {
        results.forEach((r, i) => { if (r.error) console.error(`sync addInvoicePeriod[${i}]:`, r.error); });
      });
    }
  },

  editInvoicePeriod: (orderId, periodId, updates) => {
    const now = new Date().toISOString();
    const order = get().orders.find((o) => o.id === orderId);
    if (!order) return;
    const period = (order.invoicePeriods ?? []).find((p) => p.id === periodId);
    if (!period || period.sentToAccounting) return;

    const deltaDays = updates.days - period.days;
    const deltaAmount = updates.amount - period.amount;

    // A period generated by a machine swap booked its revenue against the OUTGOING machine —
    // correct that machine's stats, not whatever machine is currently on the order.
    const swap = (order.machineSwaps ?? []).find((s) => s.invoicePeriodId === periodId);
    const targetMachineId = swap?.fromMachineId ?? order.machineId;

    set((s) => ({
      orders: s.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              invoicePeriods: (o.invoicePeriods ?? []).map((p) =>
                p.id === periodId ? { ...p, days: updates.days, amount: updates.amount, ...(updates.manualAmount !== undefined ? { manualAmount: updates.manualAmount } : {}) } : p
              ),
            }
          : o
      ),
      machines: s.machines.map((m) =>
        m.id === targetMachineId
          ? { ...m, totalRevenue: m.totalRevenue + deltaAmount, totalRentalDays: m.totalRentalDays + deltaDays, updatedAt: now }
          : m
      ),
      customers: s.customers.map((c) =>
        c.id === order.customerId ? { ...c, totalSpent: c.totalSpent + deltaAmount } : c
      ),
    }));

    const { organizationId } = get();
    if (organizationId) {
      const updatedOrder = get().orders.find((o) => o.id === orderId);
      const updatedMachine = get().machines.find((m) => m.id === targetMachineId);
      const updatedCustomer = get().customers.find((c) => c.id === order.customerId);
      const client = sb();
      Promise.all([
        updatedOrder ? client.from('orders').update({ invoice_periods: updatedOrder.invoicePeriods ?? [] }).eq('id', orderId) : Promise.resolve({ error: null }),
        updatedMachine ? client.from('machines').update({ total_revenue: updatedMachine.totalRevenue, total_rental_days: updatedMachine.totalRentalDays, updated_at: now }).eq('id', targetMachineId) : Promise.resolve({ error: null }),
        updatedCustomer ? client.from('customers').update({ total_spent: updatedCustomer.totalSpent }).eq('id', order.customerId) : Promise.resolve({ error: null }),
      ]).then((results) => {
        results.forEach((r, i) => { if (r.error) console.error(`sync editInvoicePeriod[${i}]:`, r.error); });
      });
    }
  },

  markInvoicePeriodSent: (orderId, periodId, fortnoxOrderNumber) => {
    set((s) => ({
      orders: s.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              invoicePeriods: (o.invoicePeriods ?? []).map((p) =>
                p.id === periodId ? { ...p, fortnoxOrderNumber, sentToAccounting: true } : p
              ),
            }
          : o
      ),
    }));
    const { organizationId } = get();
    if (organizationId) {
      const updated = get().orders.find((o) => o.id === orderId);
      if (updated) {
        syncQuery(
          sb().from('orders').update({ invoice_periods: updated.invoicePeriods ?? [] }).eq('id', orderId),
          'sync markInvoicePeriodSent:'
        );
      }
    }
  },

  swapOrderMachine: (orderId, data) => {
    const now = new Date().toISOString();
    const today = now.split('T')[0];
    const { organizationId, userId, userName } = get();
    const order = get().orders.find((o) => o.id === orderId);
    if (!order) return;
    const oldMachine = get().machines.find((m) => m.id === order.machineId);
    const newMachine = get().machines.find((m) => m.id === data.newMachineId);
    if (!oldMachine || !newMachine) return;

    const byName = userName ? ` av ${userName}` : '';
    const swapId = crypto.randomUUID();
    const eventId = crypto.randomUUID();

    // Bill the old machine for its share of usage since the last invoice period — same logic as
    // the manual "Ny delfaktura" flow and the avtalshyra cron, so its revenue/rental stats stay correct.
    const sortedPeriods = [...(order.invoicePeriods ?? [])].sort((a, b) => a.startDate.localeCompare(b.startDate));
    const lastInvoiceEnd = sortedPeriods.length > 0 ? sortedPeriods[sortedPeriods.length - 1].endDate : null;
    const periodStart = lastInvoiceEnd
      ? new Date(new Date(lastInvoiceEnd).getTime() + 86400000).toISOString().split('T')[0]
      : order.startDate;

    let newPeriod: InvoicePeriod | null = null;
    if (periodStart <= today) {
      const days = order.chargeWeekends ? daysBetween(periodStart, today) : (lastInvoiceEnd ? countWeekdays : countBusinessDays)(periodStart, today);
      if (days > 0) {
        const breakdown = calcRentalBreakdown(periodStart, today, order.chargeWeekends ?? false, order.dailyPrice, order.weeklyPrice, order.monthlyPrice);
        const amount = calcDiscountedTotal(
          breakdown, order.dailyPrice, order.weeklyPrice, order.monthlyPrice,
          order.rentalDiscount, order.weeklyDiscount, order.monthlyDiscount
        );
        newPeriod = { id: crypto.randomUUID(), startDate: periodStart, endDate: today, days, amount, sentToAccounting: false, createdAt: now };
      }
    }

    const swap: MachineSwap = {
      id: swapId,
      fromMachineId: oldMachine.id,
      toMachineId: newMachine.id,
      date: today,
      reason: data.reason,
      invoicePeriodId: newPeriod?.id,
      createdAt: now,
    };

    const oldMachineStatus = data.sendOldToService ? 'service' : 'i_lager';
    const eventDescription = `Maskin utbytt${byName}: ${oldMachine.name} → ${newMachine.name}${data.reason ? `. Anledning: ${data.reason}` : ''}`;

    set((s) => ({
      orders: s.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              machineId: newMachine.id,
              invoicePeriods: newPeriod ? [...(o.invoicePeriods ?? []), newPeriod] : (o.invoicePeriods ?? []),
              machineSwaps: [...(o.machineSwaps ?? []), swap],
              events: [
                ...o.events,
                { id: eventId, type: 'maskinbyte', description: eventDescription, timestamp: now, userId: userId ?? '' },
              ],
            }
          : o
      ),
      machines: s.machines.map((m) => {
        if (m.id === oldMachine.id) {
          return {
            ...m,
            status: oldMachineStatus as Machine['status'],
            totalRevenue: m.totalRevenue + (newPeriod?.amount ?? 0),
            totalRentalDays: m.totalRentalDays + (newPeriod?.days ?? 0),
            totalRentals: m.totalRentals + 1,
            updatedAt: now,
          };
        }
        if (m.id === newMachine.id) {
          return { ...m, status: 'uthyrd' as const, updatedAt: now };
        }
        return m;
      }),
      customers: newPeriod
        ? s.customers.map((c) => (c.id === order.customerId ? { ...c, totalSpent: c.totalSpent + newPeriod!.amount } : c))
        : s.customers,
    }));

    if (organizationId) {
      const updatedOrder = get().orders.find((o) => o.id === orderId);
      const updatedOldMachine = get().machines.find((m) => m.id === oldMachine.id);
      const updatedNewMachine = get().machines.find((m) => m.id === newMachine.id);
      const client = sb();
      const ops: Promise<{ error: unknown }>[] = [
        client.from('orders').update({
          machine_id: updatedOrder?.machineId,
          invoice_periods: updatedOrder?.invoicePeriods ?? [],
          machine_swaps: updatedOrder?.machineSwaps ?? [],
        }).eq('id', orderId) as unknown as Promise<{ error: unknown }>,
        client.from('order_events').insert({
          id: eventId, order_id: orderId, organization_id: organizationId,
          type: 'maskinbyte', description: eventDescription, timestamp: now, user_id: userId ?? null,
        }) as unknown as Promise<{ error: unknown }>,
        client.from('machines').update({
          status: updatedOldMachine?.status,
          total_revenue: updatedOldMachine?.totalRevenue,
          total_rental_days: updatedOldMachine?.totalRentalDays,
          total_rentals: updatedOldMachine?.totalRentals,
          updated_at: now,
        }).eq('id', oldMachine.id) as unknown as Promise<{ error: unknown }>,
        client.from('machines').update({
          status: updatedNewMachine?.status, updated_at: now,
        }).eq('id', newMachine.id) as unknown as Promise<{ error: unknown }>,
      ];
      if (newPeriod) {
        const updatedCustomer = get().customers.find((c) => c.id === order.customerId);
        ops.push(client.from('customers').update({ total_spent: updatedCustomer?.totalSpent }).eq('id', order.customerId) as unknown as Promise<{ error: unknown }>);
      }
      Promise.all(ops).then((results) => {
        results.forEach((r, i) => { if (r.error) console.error(`sync swapOrderMachine[${i}]:`, r.error); });
      });
    }
  },

  activateReservedOrders: () => {
    const today = new Date().toISOString().split('T')[0];
    const { orders, organizationId } = get();
    const toActivate = orders.filter(
      (o) => o.status === 'reserverad' && o.startDate <= today
    );
    if (toActivate.length === 0) return;
    const now = new Date().toISOString();
    set((s) => ({
      orders: s.orders.map((o) =>
        toActivate.some((a) => a.id === o.id) ? { ...o, status: 'aktiv' as const } : o
      ),
      machines: s.machines.map((m) => {
        const activated = toActivate.find((o) => o.machineId === m.id);
        return activated ? { ...m, status: 'uthyrd' as const, updatedAt: now } : m;
      }),
    }));
    if (organizationId) {
      for (const order of toActivate) {
        syncQuery(
          sb().from('orders').update({ status: 'aktiv' }).eq('id', order.id),
          'sync activateReservedOrders order:'
        );
        syncQuery(
          sb().from('machines').update({ status: 'uthyrd', updated_at: now }).eq('id', order.machineId),
          'sync activateReservedOrders machine:'
        );
      }
    }
  },

  reset: () => {
    _client = null;
    set({ ...EMPTY_STATE });
  },

  // ---- MACHINES ----

  addMachine: (machine) => {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const newMachine: Machine = { ...machine, id, qrCode: id, createdAt: now, updatedAt: now };
    set((s) => ({ machines: [...s.machines, newMachine] }));
    const { organizationId } = get();
    if (organizationId) {
      syncQuery(sb().from('machines').insert(toDbMachine(newMachine, organizationId)), 'sync addMachine:');
    }
    return id;
  },

  updateMachine: (id, updates) => {
    const now = new Date().toISOString();
    set((s) => ({
      machines: s.machines.map((m) =>
        m.id === id ? { ...m, ...updates, updatedAt: now } : m
      ),
    }));
    const { organizationId } = get();
    if (organizationId) {
      const updated = get().machines.find((m) => m.id === id);
      if (updated) {
        syncQuery(sb().from('machines').update(toDbMachine(updated, organizationId)).eq('id', id), 'sync updateMachine:');
      }
    }
  },

  deleteMachine: (id) => {
    set((s) => ({ machines: s.machines.filter((m) => m.id !== id) }));
    const { organizationId } = get();
    if (organizationId) {
      syncQuery(sb().from('machines').delete().eq('id', id).eq('organization_id', organizationId), 'sync deleteMachine:');
    }
  },

  // ---- CUSTOMERS ----

  addCustomer: (customer) => {
    const id = crypto.randomUUID();
    const newCustomer: Customer = { ...customer, id, createdAt: new Date().toISOString() };
    set((s) => ({ customers: [...s.customers, newCustomer] }));
    const { organizationId } = get();
    if (organizationId) {
      syncQuery(sb().from('customers').insert(toDbCustomer(newCustomer, organizationId)), 'sync addCustomer:');
    }
    return id;
  },

  updateCustomer: (id, updates) => {
    set((s) => ({
      customers: s.customers.map((c) => (c.id === id ? { ...c, ...updates } : c)),
    }));
    const { organizationId } = get();
    if (organizationId) {
      const updated = get().customers.find((c) => c.id === id);
      if (updated) {
        syncQuery(sb().from('customers').update(toDbCustomer(updated, organizationId)).eq('id', id), 'sync updateCustomer:');
      }
    }
  },

  deleteCustomer: (id) => {
    set((s) => ({ customers: s.customers.filter((c) => c.id !== id) }));
    const { organizationId } = get();
    if (organizationId) {
      syncQuery(sb().from('customers').delete().eq('id', id).eq('organization_id', organizationId), 'sync deleteCustomer:');
    }
  },

  // ---- ORDERS ----

  addOrder: (orderData) => {
    const id = crypto.randomUUID();
    const orderNumber = generateOrderNumber();
    const now = new Date().toISOString();
    const { organizationId, userId, userName } = get();
    const eventId = crypto.randomUUID();
    const byName = userName ? ` av ${userName}` : '';

    const newOrder: Order = {
      ...orderData,
      id,
      orderNumber,
      returnImages: [],
      pickupImages: [],
      events: [{ id: eventId, type: 'skapad', description: `Order skapad${byName}`, timestamp: now, userId: userId ?? '' }],
      createdAt: now,
      createdBy: userId ?? '',
    };

    const isReservation = orderData.status === 'reserverad';

    set((s) => ({
      orders: [...s.orders, newOrder],
      // Reservations keep machine as i_lager; active orders set it to uthyrd
      machines: isReservation ? s.machines : s.machines.map((m) =>
        m.id === orderData.machineId ? { ...m, status: 'uthyrd' as const, updatedAt: now } : m
      ),
      customers: s.customers.map((c) =>
        c.id === orderData.customerId ? { ...c, activeOrders: c.activeOrders + 1 } : c
      ),
    }));

    if (organizationId) {
      const client = sb();
      const newActiveOrders = get().customers.find((c) => c.id === orderData.customerId)?.activeOrders ?? 1;
      // order_events has a FK on order_id, so the order row must commit before it — can't run in the same Promise.all.
      client.from('orders').insert(toDbOrder(newOrder, organizationId)).then(({ error }) => {
        if (error) {
          console.error('sync addOrder[orders]:', error);
          return;
        }
        const ops: Promise<{ error: unknown }>[] = [
          client.from('order_events').insert({
            id: eventId, order_id: id, organization_id: organizationId,
            type: 'skapad', description: 'Order skapad', timestamp: now, user_id: userId ?? null,
          }) as unknown as Promise<{ error: unknown }>,
          client.from('customers').update({ active_orders: newActiveOrders }).eq('id', orderData.customerId) as unknown as Promise<{ error: unknown }>,
        ];
        if (!isReservation) {
          ops.push(client.from('machines').update({ status: 'uthyrd', updated_at: now }).eq('id', orderData.machineId) as unknown as Promise<{ error: unknown }>);
        }
        Promise.all(ops).then((results) => {
          results.forEach((r, i) => {
            if (r.error) console.error(`sync addOrder[${i}]:`, r.error);
          });
        });
      });
    }

    return id;
  },

  updateOrder: (id, updates) => {
    set((s) => ({
      orders: s.orders.map((o) => (o.id === id ? { ...o, ...updates } : o)),
    }));
    const { organizationId } = get();
    if (organizationId) {
      const dbUpdates: DbRow = {};
      if (updates.status !== undefined) dbUpdates.status = updates.status;
      if (updates.totalPrice !== undefined) dbUpdates.total_price = updates.totalPrice;
      if (updates.actualReturnDate !== undefined) dbUpdates.actual_return_date = updates.actualReturnDate;
      if (updates.billingEndDate !== undefined) dbUpdates.billing_end_date = updates.billingEndDate;
      if (updates.returnCondition !== undefined) dbUpdates.return_condition = updates.returnCondition;
      if (updates.returnNotes !== undefined) dbUpdates.return_notes = updates.returnNotes;
      if (updates.returnOperatingHours !== undefined) dbUpdates.return_operating_hours = updates.returnOperatingHours;
      if (updates.returnImages !== undefined) dbUpdates.return_images = updates.returnImages;
      if (updates.sentToAccounting !== undefined) dbUpdates.sent_to_accounting = updates.sentToAccounting;
      if (updates.fortnoxOrderNumber !== undefined) dbUpdates.fortnox_order_number = updates.fortnoxOrderNumber;
      if (updates.orderArticles !== undefined) dbUpdates.order_articles = updates.orderArticles;
      if (updates.invoicePeriods !== undefined) dbUpdates.invoice_periods = updates.invoicePeriods;
      if (updates.internalNotes !== undefined) dbUpdates.internal_notes = updates.internalNotes;
      if (updates.signingStatus !== undefined) dbUpdates.signing_status = updates.signingStatus;
      if (updates.zignedAgreementId !== undefined) dbUpdates.zigned_agreement_id = updates.zignedAgreementId;
      if (updates.signingUrl !== undefined) dbUpdates.signing_url = updates.signingUrl;
      if (Object.keys(dbUpdates).length > 0) {
        syncQuery(sb().from('orders').update(dbUpdates).eq('id', id), 'sync updateOrder:');
      }
    }
  },

  editOrder: (orderId, data) => {
    const now = new Date().toISOString();
    const { organizationId, userId } = get();
    const oldOrder = get().orders.find((o) => o.id === orderId);
    if (!oldOrder) return;
    const eventId = crypto.randomUUID();
    const isActive = oldOrder.status === 'aktiv' || oldOrder.status === 'reserverad';
    const machineChanged = data.machineId !== oldOrder.machineId;
    const customerChanged = data.customerId !== oldOrder.customerId;

    // Moving startDate across "today" should flip aktiv <-> reserverad, same as the status this
    // order would've gotten had it been created with the new date — otherwise pushing a just-created
    // order's start to tomorrow leaves it stuck showing "Aktiv" (and the machine stuck "Uthyrd")
    // until nothing ever corrects it, since activateReservedOrders only moves reserverad -> aktiv,
    // never the other way.
    const today = new Date().toISOString().split('T')[0];
    const statusManaged = oldOrder.status === 'aktiv' || oldOrder.status === 'reserverad';
    const recomputedStatus: Order['status'] | undefined =
      statusManaged && data.startDate !== oldOrder.startDate
        ? (data.startDate > today ? 'reserverad' : 'aktiv')
        : undefined;
    const effectiveStatus = recomputedStatus ?? oldOrder.status;
    const statusChanged = effectiveStatus !== oldOrder.status;

    // Changing the customer shouldn't retroactively move already-invoiced revenue to the new
    // customer — snapshot the old customer onto every existing period that doesn't already carry
    // one, so getCustomerTotalSpent keeps attributing past delfakturor to whoever was actually
    // billed at the time (mirrors how machineSwaps preserves attribution across a machine swap).
    const invoicePeriodsAfterSwap = customerChanged && (oldOrder.invoicePeriods?.length ?? 0) > 0
      ? oldOrder.invoicePeriods!.map((p) => p.customerId ? p : { ...p, customerId: oldOrder.customerId })
      : undefined;

    set((s) => {
      let machines = s.machines;
      if (machineChanged) {
        machines = machines.map((m) => {
          if (m.id === oldOrder.machineId) return { ...m, status: 'i_lager' as const, updatedAt: now };
          if (m.id === data.machineId) return { ...m, status: statusManaged && effectiveStatus === 'reserverad' ? 'i_lager' as const : 'uthyrd' as const, updatedAt: now };
          return m;
        });
      } else if (statusChanged && statusManaged) {
        machines = machines.map((m) =>
          m.id === data.machineId ? { ...m, status: effectiveStatus === 'aktiv' ? 'uthyrd' as const : 'i_lager' as const, updatedAt: now } : m
        );
      }
      let customers = s.customers;
      if (customerChanged && isActive) {
        customers = customers.map((c) => {
          if (c.id === oldOrder.customerId) return { ...c, activeOrders: Math.max(0, c.activeOrders - 1) };
          if (c.id === data.customerId) return { ...c, activeOrders: c.activeOrders + 1 };
          return c;
        });
      }
      const orders = s.orders.map((o) =>
        o.id === orderId
          ? {
              ...o, ...data, status: effectiveStatus,
              ...(invoicePeriodsAfterSwap ? { invoicePeriods: invoicePeriodsAfterSwap } : {}),
              events: [
                ...o.events,
                { id: eventId, type: 'redigerad', description: 'Order redigerad', timestamp: now, userId: userId ?? '' },
              ],
            }
          : o
      );
      return { orders, machines, customers };
    });

    if (organizationId) {
      const client = sb();
      const updatedOrder = get().orders.find((o) => o.id === orderId);
      const ops: Promise<{ error: unknown }>[] = [];
      if (updatedOrder) {
        ops.push(client.from('orders').update(toDbOrder(updatedOrder, organizationId)).eq('id', orderId) as unknown as Promise<{ error: unknown }>);
      }
      ops.push(client.from('order_events').insert({
        id: eventId, order_id: orderId, organization_id: organizationId,
        type: 'redigerad', description: 'Order redigerad', timestamp: now, user_id: userId ?? null,
      }) as unknown as Promise<{ error: unknown }>);
      if (machineChanged) {
        ops.push(client.from('machines').update({ status: 'i_lager', updated_at: now }).eq('id', oldOrder.machineId) as unknown as Promise<{ error: unknown }>);
        ops.push(client.from('machines').update({ status: statusManaged && effectiveStatus === 'reserverad' ? 'i_lager' : 'uthyrd', updated_at: now }).eq('id', data.machineId) as unknown as Promise<{ error: unknown }>);
      } else if (statusChanged && statusManaged) {
        ops.push(client.from('machines').update({ status: effectiveStatus === 'aktiv' ? 'uthyrd' : 'i_lager', updated_at: now }).eq('id', data.machineId) as unknown as Promise<{ error: unknown }>);
      }
      if (customerChanged && isActive) {
        const updatedOldCust = get().customers.find((c) => c.id === oldOrder.customerId);
        const updatedNewCust = get().customers.find((c) => c.id === data.customerId);
        if (updatedOldCust) ops.push(client.from('customers').update({ active_orders: updatedOldCust.activeOrders }).eq('id', oldOrder.customerId) as unknown as Promise<{ error: unknown }>);
        if (updatedNewCust) ops.push(client.from('customers').update({ active_orders: updatedNewCust.activeOrders }).eq('id', data.customerId) as unknown as Promise<{ error: unknown }>);
      }
      Promise.all(ops).then((results) => {
        results.forEach((r, i) => { if (r.error) console.error(`sync editOrder[${i}]:`, r.error); });
      });
    }
  },

  // Annulling an order used to be a plain status update (updateOrder), which never released the
  // machine — a machine cancelled mid-rental stayed stuck on "uthyrd" forever, with no order left
  // to point back to it. Mirrors the same releasesMachine check deleteOrder already does.
  cancelOrder: (id) => {
    const { organizationId } = get();
    const order = get().orders.find((o) => o.id === id);
    if (!order) return;
    const now = new Date().toISOString();
    const releasesMachine = order.status === 'aktiv' || order.status === 'reserverad';

    set((s) => ({
      orders: s.orders.map((o) => (o.id === id ? { ...o, status: 'annullerad' as const } : o)),
      machines: releasesMachine
        ? s.machines.map((m) => (m.id === order.machineId ? { ...m, status: 'i_lager' as const, updatedAt: now } : m))
        : s.machines,
    }));

    if (organizationId) {
      const ops: Promise<{ error: unknown }>[] = [
        sb().from('orders').update({ status: 'annullerad' }).eq('id', id) as unknown as Promise<{ error: unknown }>,
      ];
      if (releasesMachine) {
        ops.push(sb().from('machines').update({ status: 'i_lager', updated_at: now }).eq('id', order.machineId) as unknown as Promise<{ error: unknown }>);
      }
      Promise.all(ops).then((results) => {
        results.forEach((r, i) => { if (r.error) console.error(`sync cancelOrder[${i}]:`, r.error); });
      });
    }
  },

  deleteOrder: (id) => {
    const { organizationId } = get();
    const order = get().orders.find((o) => o.id === id);
    if (!order) return;
    const now = new Date().toISOString();

    // Machine was still out on rent — needs to be released
    const releasesMachine = order.status === 'aktiv' || order.status === 'reserverad';

    // Revenue stats were recorded when machine was physically returned
    const hasRevenue = !!order.actualReturnDate;

    // Reconstruct the rental days that were added when the machine was returned
    const rentalDaysToReverse = hasRevenue
      ? daysBetween(order.startDate, order.actualReturnDate!)
      : 0;

    // Machine/customer stats only ever received the rental-only portion (see returnMachine) —
    // reverse that same amount, not the order's full totalPrice which also includes articles.
    let rentalRevenueToReverse = 0;
    if (hasRevenue) {
      const breakdown = calcRentalBreakdown(order.startDate, order.actualReturnDate!, order.chargeWeekends ?? false, order.dailyPrice, order.weeklyPrice, order.monthlyPrice);
      const rentalOnly = calcDiscountedTotal(
        breakdown, order.dailyPrice, order.weeklyPrice, order.monthlyPrice,
        order.rentalDiscount, order.weeklyDiscount, order.monthlyDiscount
      );
      const alreadyInvoicedAmount = (order.invoicePeriods ?? []).reduce((s, p) => s + p.amount, 0);
      rentalRevenueToReverse = Math.max(0, rentalOnly - alreadyInvoicedAmount);
    }

    set((s) => ({
      orders: s.orders.filter((o) => o.id !== id),
      machines: s.machines.map((m) => {
        if (m.id !== order.machineId) return m;
        return {
          ...m,
          ...(releasesMachine ? { status: 'i_lager' as const } : {}),
          updatedAt: now,
          totalRevenue: hasRevenue ? Math.max(0, m.totalRevenue - rentalRevenueToReverse) : m.totalRevenue,
          totalRentals: hasRevenue ? Math.max(0, m.totalRentals - 1) : m.totalRentals,
          totalRentalDays: hasRevenue ? Math.max(0, m.totalRentalDays - rentalDaysToReverse) : m.totalRentalDays,
        };
      }),
      customers: s.customers.map((c) => {
        if (c.id !== order.customerId) return c;
        return {
          ...c,
          activeOrders: releasesMachine ? Math.max(0, c.activeOrders - 1) : c.activeOrders,
          totalSpent: hasRevenue ? Math.max(0, c.totalSpent - rentalRevenueToReverse) : c.totalSpent,
        };
      }),
    }));

    if (organizationId) {
      const client = sb();
      const updatedMachine = get().machines.find((m) => m.id === order.machineId);
      const updatedCust = get().customers.find((c) => c.id === order.customerId);
      const ops: Promise<{ error: unknown }>[] = [
        client.from('orders').delete().eq('id', id).eq('organization_id', organizationId) as unknown as Promise<{ error: unknown }>,
      ];
      if (updatedMachine) {
        const machineUpdates: Record<string, unknown> = {
          updated_at: now,
          total_revenue: updatedMachine.totalRevenue,
          total_rentals: updatedMachine.totalRentals,
          total_rental_days: updatedMachine.totalRentalDays,
        };
        if (releasesMachine) machineUpdates.status = 'i_lager';
        ops.push(client.from('machines').update(machineUpdates).eq('id', order.machineId) as unknown as Promise<{ error: unknown }>);
      }
      if (updatedCust && (releasesMachine || hasRevenue)) {
        ops.push(client.from('customers').update({
          active_orders: updatedCust.activeOrders,
          total_spent: updatedCust.totalSpent,
        }).eq('id', order.customerId) as unknown as Promise<{ error: unknown }>);
      }
      Promise.all(ops).then((results) => {
        results.forEach((r, i) => { if (r.error) console.error(`sync deleteOrder[${i}]:`, r.error); });
      });
    }
  },

  returnMachine: (orderId, data) => {
    const now = new Date().toISOString();
    // actual_return_date is a date, not a timestamp — storing the full "now" here (with a
    // time-of-day) made daysBetween/countBusinessDays round the rental length up by a day
    // depending on what time the return happened to be registered.
    const returnDate = now.split('T')[0];
    const { organizationId, userId, userName } = get();
    const order = get().orders.find((o) => o.id === orderId);
    if (!order) return;
    const newMachineStatus = data.sendToService ? 'service' : 'i_lager';
    const eventId = crypto.randomUUID();
    const finalPrice = data.finalTotalPrice !== undefined ? data.finalTotalPrice : order.totalPrice;
    // Machine/customer stats track rental revenue only (not insurance, transport, or other
    // extra articles) — falls back to the full price when the caller doesn't distinguish.
    const rentalPrice = data.rentalRevenue !== undefined ? data.rentalRevenue : finalPrice;
    const byName = userName ? ` av ${userName}` : '';

    // Subtract already-invoiced amounts to avoid double-counting with addInvoicePeriod
    // (invoice periods are always pure rental amounts, so they net against rentalPrice here).
    const alreadyInvoicedAmount = (order.invoicePeriods ?? []).reduce((s, p) => s + p.amount, 0);
    const alreadyInvoicedDays = (order.invoicePeriods ?? []).reduce((s, p) => s + p.days, 0);
    const remainingPrice = Math.max(0, rentalPrice - alreadyInvoicedAmount);

    const rentalDays = daysBetween(order.startDate, returnDate);
    const remainingDays = Math.max(0, rentalDays - alreadyInvoicedDays);

    set((s) => ({
      orders: s.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status: 'klar_for_fakturering' as const,
              actualReturnDate: returnDate,
              returnCondition: data.returnCondition as Order['returnCondition'],
              returnNotes: data.returnNotes,
              returnOperatingHours: data.returnOperatingHours,
              returnImages: data.returnImages,
              returnArticleChecks: data.returnArticleChecks ?? [],
              ...(data.finalTotalPrice !== undefined ? { totalPrice: data.finalTotalPrice } : {}),
              events: [
                ...o.events,
                {
                  id: eventId,
                  type: 'retur',
                  description: `Maskin återlämnad${byName}. Skick: ${data.returnCondition}.`,
                  timestamp: now,
                  userId: userId ?? '',
                },
              ],
            }
          : o
      ),
      machines: s.machines.map((m) =>
        m.id === order.machineId
          ? {
              ...m,
              status: newMachineStatus as Machine['status'],
              updatedAt: now,
              totalRevenue: m.totalRevenue + remainingPrice,
              totalRentals: m.totalRentals + 1,
              totalRentalDays: m.totalRentalDays + remainingDays,
            }
          : m
      ),
      customers: s.customers.map((c) =>
        c.id === order.customerId
          ? { ...c, activeOrders: Math.max(0, c.activeOrders - 1), totalSpent: c.totalSpent + remainingPrice }
          : c
      ),
    }));

    if (organizationId) {
      const client = sb();
      const updatedMachine = get().machines.find((m) => m.id === order.machineId);
      const updatedCust = get().customers.find((c) => c.id === order.customerId);
      const ops: Promise<{ error: unknown }>[] = [
        client.from('machines').update({
          status: newMachineStatus,
          updated_at: now,
          total_revenue: updatedMachine?.totalRevenue,
          total_rentals: updatedMachine?.totalRentals,
          total_rental_days: updatedMachine?.totalRentalDays,
        }).eq('id', order.machineId) as unknown as Promise<{ error: unknown }>,
        client.from('order_events').insert({
          id: eventId, order_id: orderId, organization_id: organizationId,
          type: 'retur', description: `Maskin återlämnad. Skick: ${data.returnCondition}.`,
          timestamp: now, user_id: userId ?? null,
        }) as unknown as Promise<{ error: unknown }>,
        client.from('orders').update({
          status: 'klar_for_fakturering',
          actual_return_date: returnDate,
          return_condition: data.returnCondition,
          return_notes: data.returnNotes,
          return_operating_hours: data.returnOperatingHours,
          return_images: data.returnImages,
          return_article_checks: data.returnArticleChecks ?? [],
          ...(data.finalTotalPrice !== undefined ? { total_price: data.finalTotalPrice } : {}),
        }).eq('id', orderId) as unknown as Promise<{ error: unknown }>,
      ];
      if (updatedCust) {
        ops.push(client.from('customers').update({
          active_orders: updatedCust.activeOrders,
          total_spent: updatedCust.totalSpent,
        }).eq('id', order.customerId) as unknown as Promise<{ error: unknown }>);
      }
      Promise.all(ops).then((results) => {
        results.forEach((r, i) => { if (r.error) console.error(`sync returnMachine[${i}]:`, r.error); });
      });
    }
  },

  pickupMachine: (orderId, data) => {
    const now = new Date().toISOString();
    const { organizationId, userId, userName } = get();
    const order = get().orders.find((o) => o.id === orderId);
    if (!order) return;
    const eventId = crypto.randomUUID();
    const byName = userName ? ` av ${userName}` : '';

    set((s) => ({
      orders: s.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              pickupCondition: data.pickupCondition as Order['pickupCondition'],
              pickupNotes: data.pickupNotes,
              pickupOperatingHours: data.pickupOperatingHours,
              pickupImages: data.pickupImages,
              pickupCompletedAt: now,
              events: [
                ...o.events,
                {
                  id: eventId,
                  type: 'utlamning',
                  description: `Maskin utlämnad${byName}. Skick: ${data.pickupCondition}.`,
                  timestamp: now,
                  userId: userId ?? '',
                },
              ],
            }
          : o
      ),
    }));

    if (organizationId) {
      const client = sb();
      const ops: Promise<{ error: unknown }>[] = [
        client.from('order_events').insert({
          id: eventId, order_id: orderId, organization_id: organizationId,
          type: 'utlamning', description: `Maskin utlämnad. Skick: ${data.pickupCondition}.`,
          timestamp: now, user_id: userId ?? null,
        }) as unknown as Promise<{ error: unknown }>,
        client.from('orders').update({
          pickup_condition: data.pickupCondition,
          pickup_notes: data.pickupNotes,
          pickup_operating_hours: data.pickupOperatingHours,
          pickup_images: data.pickupImages,
          pickup_completed_at: now,
        }).eq('id', orderId) as unknown as Promise<{ error: unknown }>,
      ];
      Promise.all(ops).then((results) => {
        results.forEach((r, i) => { if (r.error) console.error(`sync pickupMachine[${i}]:`, r.error); });
      });
    }
  },

  // ---- TEMPLATES ----

  addTemplate: (template) => {
    const id = crypto.randomUUID();
    const newTemplate: PriceTemplate = { ...template, id, createdAt: new Date().toISOString() };
    set((s) => ({ templates: [...s.templates, newTemplate] }));
    const { organizationId } = get();
    if (organizationId) {
      syncQuery(sb().from('templates').insert(toDbTemplate(newTemplate, organizationId)), 'sync addTemplate:');
    }
    return id;
  },

  updateTemplate: (id, updates) => {
    set((s) => ({
      templates: s.templates.map((t) => (t.id === id ? { ...t, ...updates } : t)),
    }));
    const { organizationId } = get();
    if (organizationId) {
      const updated = get().templates.find((t) => t.id === id);
      if (updated) {
        syncQuery(sb().from('templates').update(toDbTemplate(updated, organizationId)).eq('id', id), 'sync updateTemplate:');
      }
    }
  },

  deleteTemplate: (id) => {
    set((s) => ({ templates: s.templates.filter((t) => t.id !== id) }));
    const { organizationId } = get();
    if (organizationId) {
      syncQuery(sb().from('templates').delete().eq('id', id).eq('organization_id', organizationId), 'sync deleteTemplate:');
    }
  },

  // ---- SERVICE RECORDS ----

  addServiceRecord: (record) => {
    const id = crypto.randomUUID();
    const newRecord: ServiceRecord = { ...record, id, createdAt: new Date().toISOString() };
    set((s) => ({ serviceRecords: [...s.serviceRecords, newRecord] }));
    const { organizationId } = get();
    if (organizationId) {
      syncQuery(sb().from('service_records').insert(toDbServiceRecord(newRecord, organizationId)), 'sync addServiceRecord:');
    }
    return id;
  },

  updateServiceRecord: (id, updates) => {
    set((s) => ({
      serviceRecords: s.serviceRecords.map((sr) => (sr.id === id ? { ...sr, ...updates } : sr)),
    }));
    const { organizationId } = get();
    if (organizationId) {
      const updated = get().serviceRecords.find((sr) => sr.id === id);
      if (updated) {
        syncQuery(sb().from('service_records').update(toDbServiceRecord(updated, organizationId)).eq('id', id), 'sync updateServiceRecord:');
      }
    }
  },

  // ---- ARTICLES ----

  addArticle: (article) => {
    const id = crypto.randomUUID();
    const newArticle: Article = { ...article, id, createdAt: new Date().toISOString() };
    set((s) => ({ articles: [...s.articles, newArticle] }));
    const { organizationId } = get();
    if (organizationId) {
      syncQuery(sb().from('articles').insert(toDbArticle(newArticle, organizationId)), 'sync addArticle:');
    }
    return id;
  },

  updateArticle: (id, updates) => {
    set((s) => ({
      articles: s.articles.map((a) => (a.id === id ? { ...a, ...updates } : a)),
    }));
    const { organizationId } = get();
    if (organizationId) {
      const updated = get().articles.find((a) => a.id === id);
      if (updated) {
        syncQuery(sb().from('articles').update(toDbArticle(updated, organizationId)).eq('id', id), 'sync updateArticle:');
      }
    }
  },

  deleteArticle: (id) => {
    set((s) => ({ articles: s.articles.filter((a) => a.id !== id) }));
    const { organizationId } = get();
    if (organizationId) {
      syncQuery(sb().from('articles').delete().eq('id', id).eq('organization_id', organizationId), 'sync deleteArticle:');
    }
  },
}));

// ---- REALTIME ----
// One channel per browser session, opened once organizationId is known. RLS (org_isolation)
// already restricts which rows any connection can receive — the filter below is a bandwidth
// optimization, not the safety boundary.
//
// The channel itself DOES get torn down and reopened in place when it drops — a laptop sleeping
// or a tab sitting backgrounded for a while can kill the underlying socket outright, sometimes
// without ever firing CHANNEL_ERROR/TIMED_OUT (the browser just silently stops delivering). A
// user who leaves a dashboard tab open across one of those gaps would otherwise see no live
// updates ever again in that tab until they thought to reload — which is exactly what happened
// (a workshop return didn't appear until an unrelated org switch forced a reload). So on top of
// retrying on an explicit error, re-verify the channel whenever the tab becomes visible again —
// that moment is the most reliable signal a stale connection needs recovering.
let _realtimeSubscribed = false;
let _realtimeOrgId: string | null = null;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let _realtimeChannel: any = null;
let _realtimeRetryTimer: ReturnType<typeof setTimeout> | null = null;
let _realtimeVisibilityListenerAttached = false;

// A burst of DB writes (e.g. the SP-sync cron upserting hundreds of customers/machines
// every 30 min) arrives as one postgres_changes message per row — applying each with its
// own setState/re-render in quick succession can overwhelm a tab. Instead, queue the patch
// each event produces and flush them all as a single setState once things go quiet for a
// moment, so a burst of any size costs one re-render instead of one per row.
const REALTIME_FLUSH_DELAY_MS = 300;
let realtimeFlushTimer: ReturnType<typeof setTimeout> | null = null;
let pendingRealtimeUpdates: ((s: AppStore) => Partial<AppStore>)[] = [];

function enqueueRealtimeUpdate(update: (s: AppStore) => Partial<AppStore>) {
  pendingRealtimeUpdates.push(update);
  if (realtimeFlushTimer) return;
  realtimeFlushTimer = setTimeout(() => {
    realtimeFlushTimer = null;
    const updates = pendingRealtimeUpdates;
    pendingRealtimeUpdates = [];
    if (updates.length === 0) return;
    useStore.setState((s) => {
      let next: AppStore = s;
      for (const applyUpdate of updates) next = { ...next, ...applyUpdate(next) };
      return next;
    });
  }, REALTIME_FLUSH_DELAY_MS);
}

function subscribeRealtime(orgId: string) {
  if (_realtimeSubscribed) return;
  _realtimeSubscribed = true;
  _realtimeOrgId = orgId;
  openRealtimeChannel(orgId);

  if (!_realtimeVisibilityListenerAttached && typeof document !== 'undefined') {
    _realtimeVisibilityListenerAttached = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && _realtimeOrgId && _realtimeChannel?.state !== 'joined') {
        reopenRealtimeChannel(_realtimeOrgId);
      }
    });
  }
}

function reopenRealtimeChannel(orgId: string) {
  if (_realtimeRetryTimer) { clearTimeout(_realtimeRetryTimer); _realtimeRetryTimer = null; }
  if (_realtimeChannel) { sb().removeChannel(_realtimeChannel); _realtimeChannel = null; }
  openRealtimeChannel(orgId);
}

function scheduleRealtimeRetry(orgId: string) {
  if (_realtimeRetryTimer) return;
  _realtimeRetryTimer = setTimeout(() => {
    _realtimeRetryTimer = null;
    reopenRealtimeChannel(orgId);
  }, 3000);
}

function openRealtimeChannel(orgId: string) {
  type EntityKey = 'machines' | 'customers' | 'templates' | 'articles' | 'serviceRecords';

  function onEntity<T extends { id: string }>(key: EntityKey, mapper: (r: DbRow) => T) {
    return (payload: RealtimePostgresChangesPayload<DbRow>) => {
      if (payload.eventType === 'DELETE') {
        const oldId = (payload.old as DbRow | undefined)?.id as string | undefined;
        if (!oldId) return;
        enqueueRealtimeUpdate((s) => ({ [key]: removeById(s[key] as unknown as T[], oldId) }) as Partial<AppStore>);
        return;
      }
      const row = payload.new as DbRow;
      if (!row?.id) return;
      const mapped = mapper(row);
      enqueueRealtimeUpdate((s) => ({ [key]: upsertById(s[key] as unknown as T[], mapped) }) as Partial<AppStore>);
    };
  }

  const channel = sb()
    .channel(`org-changes-${orgId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'machines', filter: `organization_id=eq.${orgId}` },
      onEntity('machines', fromDbMachine))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'customers', filter: `organization_id=eq.${orgId}` },
      onEntity('customers', fromDbCustomer))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'templates', filter: `organization_id=eq.${orgId}` },
      onEntity('templates', fromDbTemplate))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'articles', filter: `organization_id=eq.${orgId}` },
      onEntity('articles', fromDbArticle))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'service_records', filter: `organization_id=eq.${orgId}` },
      onEntity('serviceRecords', fromDbServiceRecord))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `organization_id=eq.${orgId}` },
      (payload: RealtimePostgresChangesPayload<DbRow>) => {
        if (payload.eventType === 'DELETE') {
          const oldId = (payload.old as DbRow | undefined)?.id as string | undefined;
          if (!oldId) return;
          enqueueRealtimeUpdate((s) => ({ orders: removeById(s.orders, oldId) }));
          return;
        }
        const row = payload.new as DbRow;
        if (!row?.id) return;
        // A raw postgres_changes payload on `orders` never includes the embedded
        // order_events relation (that only exists in initialize()'s
        // select('*, order_events(*)') join) — fromDbOrder would otherwise null
        // the events array out on every live update. Preserve what's already local.
        enqueueRealtimeUpdate((s) => {
          const existing = s.orders.find((o) => o.id === row.id);
          const mapped = fromDbOrder(row);
          return {
            orders: upsertById(s.orders, {
              ...mapped,
              events: existing ? existing.events : mapped.events,
            }),
          };
        });
      })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'order_events', filter: `organization_id=eq.${orgId}` },
      (payload: RealtimePostgresChangesPayload<DbRow>) => {
        const row = payload.new as DbRow;
        if (!row?.id || !row?.order_id) return;
        const event = {
          id: row.id as string,
          type: row.type as string,
          description: (row.description as string) ?? '',
          timestamp: row.timestamp as string,
          userId: (row.user_id as string) ?? '',
        };
        enqueueRealtimeUpdate((s) => ({
          orders: s.orders.map((o) =>
            o.id === row.order_id
              ? (o.events.some((e) => e.id === event.id) ? o : { ...o, events: [...o.events, event] })
              : o
          ),
        }));
      })
    .subscribe((status) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        console.error('Realtime subscribe failed:', status);
        scheduleRealtimeRetry(orgId);
      }
    });

  _realtimeChannel = channel;
}
