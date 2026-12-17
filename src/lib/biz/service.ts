import "server-only";
import type { z } from "zod";
import { canAccess, type Role, type Section } from "@/lib/auth/roles";
import { fail, ok, type Result } from "@/lib/data/service";
import type { Actor } from "@/lib/data/types";
import { nextId, nextNumber, type BizDb } from "./db";
import type {
  customerSchema,
  interactionSchema,
  leadSchema,
  orderSchema,
  productSchema,
  productionSchema,
  purchaseSchema,
  quoteSchema,
  supplierSchema,
  workshopSchema,
} from "./schemas";
import { bizDb } from "./store";
import {
  lineTotal,
  type Customer,
  type EntityKey,
  type EntityRow,
  type LineItem,
  type Order,
  type PurchaseStatus,
  type Quote,
} from "./types";

/**
 * Biznes modullari xizmat qatlami. Barcha ruxsatlar shu yerda (serverda) tekshiriladi, UI faqat
 * tugmalarni yashiradi. Ma'lumot har tashkilot uchun alohida (`store.ts`): boshqa tashkilot
 * yozuvlariga tegish mumkin emas.
 */

const SECTION: Record<EntityKey, Section> = {
  customers: "customers",
  interactions: "customers",
  leads: "pipeline",
  products: "catalog",
  quotes: "quotes",
  orders: "orders",
  suppliers: "suppliers",
  purchases: "purchases",
  workshops: "production",
  production: "production",
};

/** Xodim faqat o'zi egasi bo'lgan yozuvlarni ko'radi; rahbar va admin tashkilotdagi hammasini. */
const OWNER_SCOPED: readonly EntityKey[] = ["customers", "leads", "quotes", "orders"];

const ALL: readonly Role[] = ["admin", "manager", "employee"];
const MANAGERS: readonly Role[] = ["admin", "manager"];
const WRITE: Record<EntityKey, readonly Role[]> = {
  customers: ALL,
  interactions: ALL,
  leads: ALL,
  quotes: ALL,
  orders: ALL,
  products: MANAGERS,
  suppliers: MANAGERS,
  purchases: MANAGERS,
  production: MANAGERS,
  workshops: ["admin"],
};
const DELETE: Record<EntityKey, readonly Role[]> = {
  customers: MANAGERS,
  interactions: MANAGERS,
  leads: MANAGERS,
  quotes: MANAGERS,
  orders: MANAGERS,
  products: MANAGERS,
  suppliers: MANAGERS,
  purchases: MANAGERS,
  production: MANAGERS,
  workshops: ["admin"],
};

/** Xarid holatlarini faqat admin tasdiqlaydi/o'zgartiradi; rahbar qoralama va "kutilmoqda" bilan ishlaydi. */
const MANAGER_PURCHASE_STATUSES: readonly PurchaseStatus[] = ["draft", "pending"];

const dbOf = (actor: Actor): BizDb =>
  bizDb({ id: actor.organization.id, slug: actor.organization.slug });

const ownerOf = (actor: Actor) => ({ ownerEmail: actor.email, ownerName: actor.name });

function ownedBy(actor: Actor, row: { ownerEmail: string }): boolean {
  return row.ownerEmail.toLowerCase() === actor.email.toLowerCase();
}

function canSee(actor: Actor, entity: EntityKey, row: unknown, d: BizDb): boolean {
  if (!canAccess(actor.role, SECTION[entity])) return false;
  if (actor.role !== "employee") return true;
  if (OWNER_SCOPED.includes(entity)) return ownedBy(actor, row as { ownerEmail: string });
  if (entity === "interactions") {
    const customer = d.customers.find(
      (c) => c.id === (row as { customerId: string }).customerId,
    );
    return customer !== undefined && ownedBy(actor, customer);
  }
  return true;
}

export function listEntity<K extends EntityKey>(
  actor: Actor,
  entity: K,
): Result<EntityRow[K][]> {
  if (!canAccess(actor.role, SECTION[entity])) return fail("forbidden");
  const d = dbOf(actor);
  const rows = (d[entity] as EntityRow[K][]).filter((row) =>
    canSee(actor, entity, row, d),
  );
  return ok([...rows].reverse());
}

/** Ko'rinadigan mijozni topadi (xodim uchun faqat o'ziniki). */
function findCustomer(actor: Actor, d: BizDb, id: string): Customer | undefined {
  const row = d.customers.find((c) => c.id === id);
  return row && canSee(actor, "customers", row, d) ? row : undefined;
}

/** Qatorlarni mahsulotlar bilan bog'laydi: nom va narx yozilgan paytda "muzlatiladi". */
function resolveItems(
  d: BizDb,
  input: { productId: string; qty: number }[],
  previous: LineItem[] = [],
  checkStock = false,
): Result<LineItem[]> {
  const items: LineItem[] = [];
  for (const line of input) {
    const product = d.products.find((p) => p.id === line.productId);
    if (!product) return fail("invalidReference");
    const before = previous.find((p) => p.productId === line.productId);
    if (!before && !product.active) return fail("productInactive");
    if (checkStock && line.qty > product.stock) return fail("insufficientStock");
    items.push({
      productId: product.id,
      name: before?.name ?? product.name,
      qty: line.qty,
      price: before?.price ?? product.price,
    });
  }
  return ok(items);
}

type Out<S extends z.ZodType> = z.output<S>;

// ------------------------------------------------------------------ yaratish

export function createEntity(
  actor: Actor,
  entity: EntityKey,
  input: unknown,
): Result<EntityRow[EntityKey]> {
  if (!canAccess(actor.role, SECTION[entity])) return fail("forbidden");
  if (!WRITE[entity].includes(actor.role)) return fail("forbidden");
  const d = dbOf(actor);
  const now = new Date().toISOString();

  switch (entity) {
    case "customers": {
      const v = input as Out<typeof customerSchema>;
      const row: Customer = {
        id: nextId(d, "c"),
        ...v,
        createdAt: now,
        ...ownerOf(actor),
      };
      d.customers.push(row);
      return ok(row);
    }
    case "leads": {
      const v = input as Out<typeof leadSchema>;
      const customer = findCustomer(actor, d, v.customerId);
      if (!customer) return fail("invalidReference");
      const closed = v.stage === "won" || v.stage === "lost";
      const row = {
        id: nextId(d, "l"),
        ...v,
        lostReason: v.stage === "lost" ? v.lostReason : "",
        customerName: customer.name,
        createdAt: now,
        closedAt: closed ? now : null,
        ...ownerOf(actor),
      };
      d.leads.push(row);
      return ok(row);
    }
    case "interactions": {
      const v = input as Out<typeof interactionSchema>;
      if (!findCustomer(actor, d, v.customerId)) return fail("invalidReference");
      const row = {
        id: nextId(d, "i"),
        ...v,
        at: now,
        authorEmail: actor.email,
        authorName: actor.name,
      };
      d.interactions.push(row);
      return ok(row);
    }
    case "products": {
      const v = input as Out<typeof productSchema>;
      if (d.products.some((p) => p.sku.toLowerCase() === v.sku.toLowerCase()))
        return fail("skuTaken");
      const row = { id: nextId(d, "p"), ...v };
      d.products.push(row);
      return ok(row);
    }
    case "quotes": {
      const v = input as Out<typeof quoteSchema>;
      const customer = findCustomer(actor, d, v.customerId);
      if (!customer) return fail("invalidReference");
      const items = resolveItems(d, v.items);
      if (!items.ok) return items;
      const row: Quote = {
        id: nextId(d, "q"),
        number: nextNumber(d, "QT"),
        customerId: customer.id,
        customerName: customer.name,
        items: items.value,
        discount: v.discount,
        status: v.status,
        validUntil: v.validUntil,
        total: lineTotal(items.value, v.discount),
        createdAt: now,
        ...ownerOf(actor),
      };
      d.quotes.push(row);
      return ok(row);
    }
    case "orders": {
      const v = input as Out<typeof orderSchema>;
      let customerId = v.customerId;
      let lines = v.items;
      let quoteNumber = "";
      if (v.quoteId) {
        const quote = d.quotes.find((q) => q.id === v.quoteId);
        if (!quote || !canSee(actor, "quotes", quote, d)) return fail("invalidReference");
        if (quote.status !== "accepted") return fail("quoteNotAccepted");
        customerId = quote.customerId;
        lines = quote.items.map((i) => ({ productId: i.productId, qty: i.qty }));
        quoteNumber = quote.number;
      }
      const customer = findCustomer(actor, d, customerId);
      if (!customer) return fail("invalidReference");
      const items = resolveItems(d, lines, [], !v.quoteId);
      if (!items.ok) return items;
      // Taklifdan yaratilganda taklifdagi narxlar saqlanadi.
      const priced = v.quoteId
        ? items.value.map((item) => {
            const quoted = d.quotes
              .find((q) => q.id === v.quoteId)
              ?.items.find((i) => i.productId === item.productId);
            return quoted ? { ...item, price: quoted.price, name: quoted.name } : item;
          })
        : items.value;
      const discount = v.quoteId
        ? (d.quotes.find((q) => q.id === v.quoteId)?.discount ?? 0)
        : 0;
      const row: Order = {
        id: nextId(d, "o"),
        number: nextNumber(d, "ORD"),
        customerId: customer.id,
        customerName: customer.name,
        items: priced,
        status: v.status,
        total: lineTotal(priced, discount),
        quoteNumber,
        dueDate: v.dueDate,
        createdAt: now,
        ...ownerOf(actor),
      };
      d.orders.push(row);
      return ok(row);
    }
    case "suppliers": {
      const v = input as Out<typeof supplierSchema>;
      const row = { id: nextId(d, "s"), ...v };
      d.suppliers.push(row);
      return ok(row);
    }
    case "purchases": {
      const v = input as Out<typeof purchaseSchema>;
      const supplier = d.suppliers.find((s) => s.id === v.supplierId);
      if (!supplier) return fail("invalidReference");
      if (actor.role !== "admin" && !MANAGER_PURCHASE_STATUSES.includes(v.status))
        return fail("forbidden");
      const row = {
        id: nextId(d, "pr"),
        number: nextNumber(d, "PR"),
        ...v,
        supplierName: supplier.name,
        requesterEmail: actor.email,
        requesterName: actor.name,
        createdAt: now,
      };
      d.purchases.push(row);
      return ok(row);
    }
    case "workshops": {
      const v = input as Out<typeof workshopSchema>;
      const row = { id: nextId(d, "w"), ...v };
      d.workshops.push(row);
      return ok(row);
    }
    case "production": {
      const v = input as Out<typeof productionSchema>;
      const shop = d.workshops.find((w) => w.id === v.workshopId);
      if (!shop) return fail("invalidReference");
      if (v.produced > v.quantity || v.defects > v.produced)
        return fail("producedTooMuch");
      const row = {
        id: nextId(d, "po"),
        number: nextNumber(d, "PO"),
        ...v,
        workshopName: shop.name,
      };
      d.production.push(row);
      return ok(row);
    }
  }
}

// ------------------------------------------------------------------ yangilash

export function updateEntity(
  actor: Actor,
  entity: EntityKey,
  id: string,
  patch: Record<string, unknown>,
): Result<EntityRow[EntityKey]> {
  if (!canAccess(actor.role, SECTION[entity])) return fail("forbidden");
  const d = dbOf(actor);
  const rows = d[entity] as { id: string }[];
  const row = rows.find((r) => r.id === id);
  if (!row || !canSee(actor, entity, row, d)) return fail("notFound");
  if (!WRITE[entity].includes(actor.role)) return fail("forbidden");

  switch (entity) {
    case "customers": {
      Object.assign(row, patch);
      const customer = row as Customer;
      // Mijoz nomi o'zgarsa, unga bog'liq yozuvlardagi nusxa ham yangilanadi.
      for (const list of [d.leads, d.quotes, d.orders]) {
        for (const item of list) {
          if (item.customerId === customer.id) item.customerName = customer.name;
        }
      }
      return ok(customer);
    }
    case "leads": {
      const lead = row as EntityRow["leads"];
      const v = patch as Partial<Out<typeof leadSchema>>;
      if (v.customerId !== undefined && v.customerId !== lead.customerId) {
        const customer = findCustomer(actor, d, v.customerId);
        if (!customer) return fail("invalidReference");
        lead.customerId = customer.id;
        lead.customerName = customer.name;
      }
      if (v.title !== undefined) lead.title = v.title;
      if (v.amount !== undefined) lead.amount = v.amount;
      if (v.expectedClose !== undefined) lead.expectedClose = v.expectedClose;
      if (v.stage !== undefined) {
        const closed = v.stage === "won" || v.stage === "lost";
        if (closed && lead.closedAt === null) lead.closedAt = new Date().toISOString();
        if (!closed) lead.closedAt = null;
        lead.stage = v.stage;
      }
      if (v.lostReason !== undefined) lead.lostReason = v.lostReason;
      if (lead.stage !== "lost") lead.lostReason = "";
      return ok(lead);
    }
    case "interactions": {
      Object.assign(row, patch);
      return ok(row as EntityRow["interactions"]);
    }
    case "products": {
      const v = patch as Partial<Out<typeof productSchema>>;
      if (
        v.sku !== undefined &&
        d.products.some(
          (p) => p.id !== id && p.sku.toLowerCase() === v.sku!.toLowerCase(),
        )
      )
        return fail("skuTaken");
      Object.assign(row, v);
      return ok(row as EntityRow["products"]);
    }
    case "quotes": {
      const quote = row as Quote;
      const v = patch as Partial<Out<typeof quoteSchema>>;
      if (v.customerId !== undefined && v.customerId !== quote.customerId) {
        const customer = findCustomer(actor, d, v.customerId);
        if (!customer) return fail("invalidReference");
        quote.customerId = customer.id;
        quote.customerName = customer.name;
      }
      if (v.items !== undefined) {
        const items = resolveItems(d, v.items, quote.items);
        if (!items.ok) return items;
        quote.items = items.value;
      }
      if (v.discount !== undefined) quote.discount = v.discount;
      if (v.status !== undefined) quote.status = v.status;
      if (v.validUntil !== undefined) quote.validUntil = v.validUntil;
      quote.total = lineTotal(quote.items, quote.discount);
      return ok(quote);
    }
    case "orders": {
      const order = row as Order;
      const v = patch as Partial<Out<typeof orderSchema>>;
      if (v.items !== undefined) {
        const items = resolveItems(d, v.items, order.items);
        if (!items.ok) return items;
        order.items = items.value;
        const discount =
          d.quotes.find((q) => q.number === order.quoteNumber)?.discount ?? 0;
        order.total = lineTotal(order.items, discount);
      }
      if (v.status !== undefined) order.status = v.status;
      if (v.dueDate !== undefined) order.dueDate = v.dueDate;
      return ok(order);
    }
    case "suppliers": {
      Object.assign(row, patch);
      const supplier = row as EntityRow["suppliers"];
      for (const request of d.purchases) {
        if (request.supplierId === supplier.id) request.supplierName = supplier.name;
      }
      return ok(supplier);
    }
    case "purchases": {
      const request = row as EntityRow["purchases"];
      const v = patch as Partial<Out<typeof purchaseSchema>>;
      if (actor.role !== "admin") {
        // Rahbar faqat o'zining qoralama/kutilayotgan so'rovini va faqat shu holatlar orasida o'zgartiradi.
        if (!MANAGER_PURCHASE_STATUSES.includes(request.status)) return fail("forbidden");
        if (v.status !== undefined && !MANAGER_PURCHASE_STATUSES.includes(v.status))
          return fail("forbidden");
      }
      if (v.supplierId !== undefined && v.supplierId !== request.supplierId) {
        const supplier = d.suppliers.find((s) => s.id === v.supplierId);
        if (!supplier) return fail("invalidReference");
        request.supplierId = supplier.id;
        request.supplierName = supplier.name;
      }
      const { supplierId: _supplier, ...rest } = v;
      void _supplier;
      Object.assign(request, rest);
      return ok(request);
    }
    case "workshops": {
      Object.assign(row, patch);
      const shop = row as EntityRow["workshops"];
      for (const order of d.production) {
        if (order.workshopId === shop.id) order.workshopName = shop.name;
      }
      return ok(shop);
    }
    case "production": {
      const order = row as EntityRow["production"];
      const v = patch as Partial<Out<typeof productionSchema>>;
      if (v.workshopId !== undefined && v.workshopId !== order.workshopId) {
        const shop = d.workshops.find((w) => w.id === v.workshopId);
        if (!shop) return fail("invalidReference");
        order.workshopId = shop.id;
        order.workshopName = shop.name;
      }
      const { workshopId: _workshop, ...rest } = v;
      void _workshop;
      const next = { ...order, ...rest };
      if (next.produced > next.quantity || next.defects > next.produced)
        return fail("producedTooMuch");
      Object.assign(order, rest);
      return ok(order);
    }
  }
}

// ------------------------------------------------------------------ o'chirish

export function removeEntity(actor: Actor, entity: EntityKey, id: string): Result<null> {
  if (!canAccess(actor.role, SECTION[entity])) return fail("forbidden");
  const d = dbOf(actor);
  const rows = d[entity] as { id: string }[];
  const row = rows.find((r) => r.id === id);
  if (!row || !canSee(actor, entity, row, d)) return fail("notFound");
  if (!DELETE[entity].includes(actor.role)) return fail("forbidden");

  if (entity === "customers") {
    const used =
      d.leads.some((l) => l.customerId === id) ||
      d.quotes.some((q) => q.customerId === id) ||
      d.orders.some((o) => o.customerId === id);
    if (used) return fail("hasRecords");
    d.interactions = d.interactions.filter((i) => i.customerId !== id);
  }
  if (
    entity === "products" &&
    (d.quotes.some((q) => q.items.some((i) => i.productId === id)) ||
      d.orders.some((o) => o.items.some((i) => i.productId === id)))
  )
    return fail("inUse");
  if (
    entity === "purchases" &&
    actor.role !== "admin" &&
    !MANAGER_PURCHASE_STATUSES.includes(
      (row as unknown as { status: PurchaseStatus }).status,
    )
  )
    return fail("forbidden");
  if (entity === "suppliers" && d.purchases.some((p) => p.supplierId === id))
    return fail("inUse");
  if (entity === "workshops" && d.production.some((p) => p.workshopId === id))
    return fail("inUse");

  (d[entity] as { id: string }[]) = rows.filter((r) => r.id !== id);
  return ok(null);
}
