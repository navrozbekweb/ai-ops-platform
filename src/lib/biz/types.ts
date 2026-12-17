/**
 * Biznes modullari (CRM, savdo, xarid, ishlab chiqarish) ma'lumot turlari.
 * Fayl brauzer va serverda ishlaydi (faqat turlar va ruyxatlar).
 */

export const CUSTOMER_TYPES = ["company", "person"] as const;
export const CUSTOMER_STATUSES = ["prospect", "active", "vip", "inactive"] as const;
export const CUSTOMER_SOURCES = ["web", "referral", "ads", "cold", "event"] as const;

export const LEAD_STAGES = [
  "new",
  "contacted",
  "proposal",
  "negotiation",
  "won",
  "lost",
] as const;
export const OPEN_STAGES = ["new", "contacted", "proposal", "negotiation"] as const;

export const INTERACTION_KINDS = ["call", "meeting", "email", "note"] as const;

export const QUOTE_STATUSES = ["draft", "sent", "accepted", "rejected"] as const;
export const ORDER_STATUSES = [
  "new",
  "confirmed",
  "in_production",
  "shipped",
  "delivered",
  "cancelled",
] as const;

export const SUPPLIER_STATUSES = ["active", "inactive"] as const;
export const PURCHASE_STATUSES = [
  "draft",
  "pending",
  "approved",
  "ordered",
  "received",
  "rejected",
] as const;
export const UNITS = ["pcs", "kg", "m", "l", "box"] as const;

export const WORKSHOP_STATUSES = ["running", "idle", "maintenance"] as const;
export const PRODUCTION_STATUSES = ["queued", "in_progress", "done", "delayed"] as const;

export type CustomerType = (typeof CUSTOMER_TYPES)[number];
export type CustomerStatus = (typeof CUSTOMER_STATUSES)[number];
export type CustomerSource = (typeof CUSTOMER_SOURCES)[number];
export type LeadStage = (typeof LEAD_STAGES)[number];
export type InteractionKind = (typeof INTERACTION_KINDS)[number];
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type SupplierStatus = (typeof SUPPLIER_STATUSES)[number];
export type PurchaseStatus = (typeof PURCHASE_STATUSES)[number];
export type Unit = (typeof UNITS)[number];
export type WorkshopStatus = (typeof WORKSHOP_STATUSES)[number];
export type ProductionStatus = (typeof PRODUCTION_STATUSES)[number];

/** Yozuv egasi: backend foydalanuvchisi email bo'yicha aniqlanadi. */
type Owned = { ownerEmail: string; ownerName: string };

export type Customer = Owned & {
  id: string;
  name: string;
  type: CustomerType;
  contactPerson: string;
  phone: string;
  email: string;
  city: string;
  status: CustomerStatus;
  source: CustomerSource;
  notes: string;
  createdAt: string;
};

export type Lead = Owned & {
  id: string;
  title: string;
  customerId: string;
  customerName: string;
  stage: LeadStage;
  amount: number;
  /** YYYY-MM-DD */
  expectedClose: string;
  createdAt: string;
  /** Yutilgan yoki yo'qotilgan sana (ochiq lead uchun null). */
  closedAt: string | null;
  lostReason: string;
};

export type Interaction = {
  id: string;
  customerId: string;
  kind: InteractionKind;
  summary: string;
  /** ISO vaqt */
  at: string;
  authorEmail: string;
  authorName: string;
};

export type Product = {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: Unit;
  price: number;
  stock: number;
  active: boolean;
};

export type LineItem = { productId: string; name: string; qty: number; price: number };

export type Quote = Owned & {
  id: string;
  number: string;
  customerId: string;
  customerName: string;
  items: LineItem[];
  /** Chegirma, foizda (0-100). */
  discount: number;
  status: QuoteStatus;
  /** YYYY-MM-DD */
  validUntil: string;
  total: number;
  createdAt: string;
};

export type Order = Owned & {
  id: string;
  number: string;
  customerId: string;
  customerName: string;
  items: LineItem[];
  status: OrderStatus;
  total: number;
  /** Tijoriy taklifdan yaratilgan bo'lsa, uning raqami. */
  quoteNumber: string;
  /** YYYY-MM-DD */
  dueDate: string;
  createdAt: string;
};

export type Supplier = {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  category: string;
  /** 1-5 */
  rating: number;
  status: SupplierStatus;
};

export type PurchaseRequest = {
  id: string;
  number: string;
  title: string;
  supplierId: string;
  supplierName: string;
  quantity: number;
  unit: Unit;
  estimatedCost: number;
  /** YYYY-MM-DD */
  neededBy: string;
  status: PurchaseStatus;
  note: string;
  requesterEmail: string;
  requesterName: string;
  createdAt: string;
};

export type Workshop = {
  id: string;
  name: string;
  head: string;
  /** Kunlik quvvat (dona). */
  capacity: number;
  /** Joriy yuklama, foizda. */
  load: number;
  status: WorkshopStatus;
};

export type ProductionOrder = {
  id: string;
  number: string;
  /** Bog'liq savdo buyurtmasi raqami (ixtiyoriy). */
  orderNumber: string;
  product: string;
  quantity: number;
  produced: number;
  defects: number;
  workshopId: string;
  workshopName: string;
  status: ProductionStatus;
  /** YYYY-MM-DD */
  due: string;
};

export type EntityKey =
  | "customers"
  | "leads"
  | "interactions"
  | "products"
  | "quotes"
  | "orders"
  | "suppliers"
  | "purchases"
  | "workshops"
  | "production";

export type EntityRow = {
  customers: Customer;
  leads: Lead;
  interactions: Interaction;
  products: Product;
  quotes: Quote;
  orders: Order;
  suppliers: Supplier;
  purchases: PurchaseRequest;
  workshops: Workshop;
  production: ProductionOrder;
};

export const ENTITY_KEYS: readonly EntityKey[] = [
  "customers",
  "leads",
  "interactions",
  "products",
  "quotes",
  "orders",
  "suppliers",
  "purchases",
  "workshops",
  "production",
];

export function isEntityKey(value: string): value is EntityKey {
  return (ENTITY_KEYS as readonly string[]).includes(value);
}

/** Qatorlar yig'indisi, chegirma bilan (butun so'm). */
export function lineTotal(items: LineItem[], discount = 0): number {
  const sum = items.reduce((total, item) => total + item.qty * item.price, 0);
  return Math.round(sum * (1 - discount / 100));
}
