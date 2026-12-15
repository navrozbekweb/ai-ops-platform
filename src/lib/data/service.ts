import "server-only";

/**
 * Xotiradagi mock qatlamning qoldig'i: faqat hujjatlar bo'limi (hali backendga ulanmagan) va
 * umumiy `Result` turi shu yerda. Foydalanuvchilar, vazifalar, jamoa, statistika, tahlil, audit
 * va sozlamalar endi backenddan olinadi (`lib/backend/services.ts`).
 */
export type ApiErrorCode =
  | "unauthorized"
  | "forbidden"
  | "notFound"
  | "emailTaken"
  | "selfAction"
  | "lastAdmin"
  | "hasOpenTasks"
  | "invalidAssignee"
  | "invalidManager"
  | "invalidTransition"
  | "noteRequired"
  | "validation"
  | "wrongPassword"
  | "aiDisabled"
  | "aiUnavailable"
  | "fileTooLarge"
  | "fileType"
  | "storageFull"
  | "invalidReference"
  | "skuTaken"
  | "quoteNotAccepted"
  | "insufficientStock"
  | "productInactive"
  | "hasRecords"
  | "inUse"
  | "producedTooMuch"
  | "empty";

const STATUS_BY_CODE: Record<ApiErrorCode, number> = {
  unauthorized: 401,
  forbidden: 403,
  notFound: 404,
  emailTaken: 409,
  selfAction: 409,
  lastAdmin: 409,
  hasOpenTasks: 409,
  invalidAssignee: 400,
  invalidManager: 400,
  invalidTransition: 409,
  noteRequired: 400,
  validation: 400,
  wrongPassword: 400,
  aiDisabled: 409,
  aiUnavailable: 502,
  fileTooLarge: 413,
  fileType: 415,
  storageFull: 507,
  empty: 400,
  invalidReference: 400,
  skuTaken: 409,
  quoteNotAccepted: 409,
  insufficientStock: 409,
  productInactive: 409,
  hasRecords: 409,
  inUse: 409,
  producedTooMuch: 400,
};

export type Result<T> =
  { ok: true; value: T } | { ok: false; error: ApiErrorCode; status: number };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const fail = (error: ApiErrorCode): Result<never> => ({
  ok: false,
  error,
  status: STATUS_BY_CODE[error],
});

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
