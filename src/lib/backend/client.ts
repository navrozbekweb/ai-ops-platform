/**
 * Python backend (FastAPI) bilan yagona aloqa nuqtasi. Faqat serverda ishlaydi: brauzer backend
 * bilan to'g'ridan-to'g'ri gaplashmaydi, tokenlar esa httpOnly sessiya cookie'sida saqlanadi.
 *
 * Manzil `BACKEND_API_URL` muhit o'zgaruvchisidan olinadi (oxirida `/api/v1` bilan), masalan
 * `http://127.0.0.1:8000/api/v1`. Production'da o'zgaruvchi majburiy: soxta standart manzil yo'q.
 */
const DEV_DEFAULT = "http://127.0.0.1:8000/api/v1";

export function backendBaseUrl(): string | null {
  const raw = process.env.BACKEND_API_URL?.trim();
  if (raw) return raw.replace(/\/+$/, "");
  return process.env.NODE_ENV === "production" ? null : DEV_DEFAULT;
}

export type BackendResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string; status: number; retryAfter?: string };

export type BackendOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Backend access tokeni (Bearer). */
  token?: string;
  json?: unknown;
  /** Faqat login: `application/x-www-form-urlencoded`. */
  form?: Record<string, string>;
  query?: Record<string, string | number | undefined>;
  /** Asl foydalanuvchi IP'si (faqat `BACKEND_TRUST_PROXY=true` bo'lganda uzatiladi). */
  ip?: string | null;
};

const TIMEOUT_MS = 10_000;

/** Backend `{"detail": "<kod>"}` qaytaradi; 422 va noma'lum shakl klientda bitta `validation` kodi. */
export async function backendRequest<T>(
  path: string,
  { method = "GET", token, json, form, query, ip }: BackendOptions = {},
): Promise<BackendResult<T>> {
  const base = backendBaseUrl();
  if (!base) return { ok: false, error: "unavailable", status: 503 };

  const url = new URL(`${base}${path}`);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== "") url.searchParams.set(key, String(value));
  }

  const headers: Record<string, string> = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (ip && process.env.BACKEND_TRUST_PROXY === "true") headers["X-Forwarded-For"] = ip;

  let body: string | undefined;
  if (json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(json);
  } else if (form) {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    body = new URLSearchParams(form).toString();
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return { ok: false, error: "unavailable", status: 503 };
  }

  const data = (await response.json().catch(() => null)) as unknown;
  if (response.ok) return { ok: true, value: data as T };

  const detail = (data as { detail?: unknown } | null)?.detail;
  if (response.status === 422 || typeof detail !== "string") {
    // 5xx va tushunarsiz javoblar "unavailable", qolgani validatsiya.
    return response.status >= 500
      ? { ok: false, error: "unavailable", status: 503 }
      : { ok: false, error: "validation", status: 400 };
  }
  return {
    ok: false,
    error: detail,
    status: response.status,
    retryAfter: response.headers.get("retry-after") ?? undefined,
  };
}
