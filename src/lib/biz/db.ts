import type { EntityKey, EntityRow } from "./types";

export type BizDb = { [K in EntityKey]: EntityRow[K][] } & {
  counters: Record<string, number>;
};

export function emptyDb(): BizDb {
  return {
    customers: [],
    leads: [],
    interactions: [],
    products: [],
    quotes: [],
    orders: [],
    suppliers: [],
    purchases: [],
    workshops: [],
    production: [],
    counters: {},
  };
}

/** Tashkilot ichida noyob id. */
export function nextId(db: BizDb, prefix: string): string {
  db.counters[prefix] = (db.counters[prefix] ?? 0) + 1;
  return `${prefix}${db.counters[prefix]}`;
}

/** Hujjat raqami: QT-0001, ORD-0001 ... */
export function nextNumber(db: BizDb, prefix: string): string {
  const key = `n:${prefix}`;
  db.counters[key] = (db.counters[key] ?? 0) + 1;
  return `${prefix}-${String(db.counters[key]).padStart(4, "0")}`;
}
