import "server-only";
import type { BizDb } from "./db";
import { seedFor } from "./seed";

/**
 * MOCK ombor (xotirada, `globalThis` da), HAR TASHKILOT UCHUN ALOHIDA. Backendda bu modullar uchun
 * API hali yo'q, shuning uchun ma'lumot shu yerda turadi; API tayyor bo'lganda faqat `service.ts`
 * almashtiriladi. Serverless'da har instansiya alohida xotira oladi va qayta ishga tushganda
 * boshlang'ich ma'lumotga qaytadi.
 */
const KEY = Symbol.for("aiops.biz.db");
type Holder = { [KEY]?: Map<string, BizDb> };

export type OrgKey = { id: string; slug: string };

export function bizDb(org: OrgKey): BizDb {
  const holder = globalThis as typeof globalThis & Holder;
  const all = (holder[KEY] ??= new Map());
  let db = all.get(org.id);
  if (!db) {
    db = seedFor(org.slug);
    all.set(org.id, db);
  }
  return db;
}
