import { z } from "zod";
import {
  CUSTOMER_SOURCES,
  CUSTOMER_STATUSES,
  CUSTOMER_TYPES,
  INTERACTION_KINDS,
  LEAD_STAGES,
  ORDER_STATUSES,
  PRODUCTION_STATUSES,
  PURCHASE_STATUSES,
  QUOTE_STATUSES,
  SUPPLIER_STATUSES,
  UNITS,
  WORKSHOP_STATUSES,
  type EntityKey,
} from "./types";

/**
 * Biznes yozuvlari sxemalari. Brauzer (RHF) ham, server (API) ham shu sxemadan foydalanadi.
 * Xabarlar o'rniga kalitlar: klient ularni t("forms.validation.<kalit>") orqali tarjima qiladi.
 */
const text = (min: number, max: number, required: string, tooLong: string) =>
  z.string().trim().min(min, required).max(max, tooLong);

const optionalText = (max: number, tooLong: string) =>
  z.string().trim().max(max, tooLong);

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "dateInvalid")
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), "dateInvalid");

const money = z
  .number("amountInvalid")
  .int("amountInvalid")
  .min(0, "amountInvalid")
  .max(1_000_000_000_000, "amountInvalid");

const quantity = z
  .number("qtyInvalid")
  .int("qtyInvalid")
  .min(1, "qtyInvalid")
  .max(1_000_000, "qtyInvalid");

const phone = z
  .string()
  .trim()
  .max(30, "phoneInvalid")
  .regex(/^[+\d\s()-]*$/, "phoneInvalid");

const email = z
  .string()
  .trim()
  .max(254, "emailInvalid")
  .refine((value) => value === "" || z.email().safeParse(value).success, "emailInvalid")
  .transform((value) => value.toLowerCase());

const id = z.string().max(40);

export const customerSchema = z.object({
  name: text(2, 120, "nameRequired", "nameTooLong"),
  type: z.enum(CUSTOMER_TYPES, "typeRequired"),
  contactPerson: optionalText(80, "nameTooLong"),
  phone,
  email,
  city: optionalText(60, "textTooLong"),
  status: z.enum(CUSTOMER_STATUSES, "statusRequired"),
  source: z.enum(CUSTOMER_SOURCES, "sourceRequired"),
  notes: optionalText(600, "descriptionTooLong"),
});

export const leadSchema = z.object({
  title: text(3, 120, "titleRequired", "titleTooLong"),
  customerId: id.min(1, "customerRequired"),
  stage: z.enum(LEAD_STAGES, "stageRequired"),
  amount: money,
  expectedClose: date,
  lostReason: optionalText(200, "textTooLong"),
});

export const interactionSchema = z.object({
  customerId: id.min(1, "customerRequired"),
  kind: z.enum(INTERACTION_KINDS, "kindRequired"),
  summary: text(3, 600, "summaryRequired", "descriptionTooLong"),
});

export const productSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(2, "skuRequired")
    .max(30, "textTooLong")
    .regex(/^[\w.-]+$/, "skuInvalid"),
  name: text(2, 120, "nameRequired", "nameTooLong"),
  category: optionalText(60, "textTooLong"),
  unit: z.enum(UNITS, "unitRequired"),
  price: money,
  stock: z.number("qtyInvalid").int("qtyInvalid").min(0, "qtyInvalid").max(10_000_000),
  active: z.boolean(),
});

export const lineItemSchema = z.object({
  productId: id.min(1, "productRequired"),
  qty: quantity,
});

export const quoteSchema = z.object({
  customerId: id.min(1, "customerRequired"),
  items: z.array(lineItemSchema).min(1, "itemsRequired").max(50, "itemsTooMany"),
  discount: z
    .number("discountInvalid")
    .min(0, "discountInvalid")
    .max(100, "discountInvalid"),
  status: z.enum(QUOTE_STATUSES, "statusRequired"),
  validUntil: date,
});

export const orderSchema = z.object({
  customerId: id.min(1, "customerRequired"),
  items: z.array(lineItemSchema).min(1, "itemsRequired").max(50, "itemsTooMany"),
  status: z.enum(ORDER_STATUSES, "statusRequired"),
  dueDate: date,
  /** Tijoriy taklifdan buyurtma yaratishda (taklif tarkibi serverda olinadi). */
  quoteId: id.optional(),
});

export const supplierSchema = z.object({
  name: text(2, 120, "nameRequired", "nameTooLong"),
  contactPerson: optionalText(80, "nameTooLong"),
  phone,
  email,
  category: optionalText(60, "textTooLong"),
  rating: z
    .number("ratingInvalid")
    .int("ratingInvalid")
    .min(1, "ratingInvalid")
    .max(5, "ratingInvalid"),
  status: z.enum(SUPPLIER_STATUSES, "statusRequired"),
});

export const purchaseSchema = z.object({
  title: text(3, 120, "titleRequired", "titleTooLong"),
  supplierId: id.min(1, "supplierRequired"),
  quantity,
  unit: z.enum(UNITS, "unitRequired"),
  estimatedCost: money,
  neededBy: date,
  status: z.enum(PURCHASE_STATUSES, "statusRequired"),
  note: optionalText(300, "noteTooLong"),
});

export const workshopSchema = z.object({
  name: text(2, 80, "nameRequired", "nameTooLong"),
  head: optionalText(80, "nameTooLong"),
  capacity: quantity,
  load: z
    .number("loadInvalid")
    .int("loadInvalid")
    .min(0, "loadInvalid")
    .max(100, "loadInvalid"),
  status: z.enum(WORKSHOP_STATUSES, "statusRequired"),
});

export const productionSchema = z.object({
  product: text(2, 120, "nameRequired", "nameTooLong"),
  orderNumber: optionalText(30, "textTooLong"),
  quantity,
  produced: z.number("qtyInvalid").int("qtyInvalid").min(0, "qtyInvalid").max(1_000_000),
  defects: z.number("qtyInvalid").int("qtyInvalid").min(0, "qtyInvalid").max(1_000_000),
  workshopId: id.min(1, "workshopRequired"),
  status: z.enum(PRODUCTION_STATUSES, "statusRequired"),
  due: date,
});

export const SCHEMAS = {
  customers: customerSchema,
  leads: leadSchema,
  interactions: interactionSchema,
  products: productSchema,
  quotes: quoteSchema,
  orders: orderSchema,
  suppliers: supplierSchema,
  purchases: purchaseSchema,
  workshops: workshopSchema,
  production: productionSchema,
} as const satisfies Record<EntityKey, z.ZodType>;

export type CustomerInput = z.input<typeof customerSchema>;
export type LeadInput = z.input<typeof leadSchema>;
export type InteractionInput = z.input<typeof interactionSchema>;
export type ProductInput = z.input<typeof productSchema>;
export type QuoteInput = z.input<typeof quoteSchema>;
export type OrderInput = z.input<typeof orderSchema>;
export type SupplierInput = z.input<typeof supplierSchema>;
export type PurchaseInput = z.input<typeof purchaseSchema>;
export type WorkshopInput = z.input<typeof workshopSchema>;
export type ProductionInput = z.input<typeof productionSchema>;
