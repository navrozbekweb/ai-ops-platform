import { backendRequest, type BackendResult } from "./client";
import type { TokenResponse } from "./types";

/**
 * Refresh token bir martalik: eskisi qayta yuborilsa backend sessiyani yopadi (`tokenReused`).
 * Shuning uchun bir vaqtdagi so'rovlar bitta refresh'ni bo'lishadi (single-flight), natija esa
 * qisqa muddat saqlanadi: eski cookie bilan kelgan parallel so'rov ham o'sha yangi juftlikni oladi.
 *
 * Eslatma: xotira jarayon ichida. Serverless'da bir nechta nusxa bo'lsa, ular o'rtasida poyga
 * bo'lishi mumkin; bunda sessiya xavfsiz tarzda yopiladi va foydalanuvchi qayta kiradi.
 */
const GRACE_MS = 30_000;

/** Access token tugashiga shuncha soniya qolganda oldindan yangilanadi. */
export const REFRESH_LEEWAY_SECONDS = 60;

/** Refresh token yaroqsiz: sessiya tugagan yoki yopilgan, qayta login kerak. */
export const DEAD_SESSION_ERRORS: ReadonlySet<string> = new Set([
  "unauthorized",
  "invalidToken",
  "tokenReused",
  "blocked",
]);
const inflight = new Map<string, Promise<BackendResult<TokenResponse>>>();
const recent = new Map<string, { at: number; result: BackendResult<TokenResponse> }>();

async function digest(value: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
}

function prune(now: number) {
  for (const [key, entry] of recent) if (now - entry.at > GRACE_MS) recent.delete(key);
}

export async function refreshTokens(
  refreshToken: string,
): Promise<BackendResult<TokenResponse>> {
  const key = await digest(refreshToken);
  const now = Date.now();
  prune(now);

  const cached = recent.get(key);
  if (cached?.result.ok) return cached.result;

  const running = inflight.get(key);
  if (running) return running;

  const promise = backendRequest<TokenResponse>("/auth/refresh", {
    method: "POST",
    json: { refresh_token: refreshToken },
  }).then((result) => {
    if (result.ok) recent.set(key, { at: Date.now(), result });
    return result;
  });
  inflight.set(key, promise);
  try {
    return await promise;
  } finally {
    inflight.delete(key);
  }
}

/** Access token tugash vaqti (epoch soniya): JWT `exp`, bo'lmasa `expires_in` bo'yicha. */
export function accessExpiry(tokens: TokenResponse): number {
  try {
    const part = tokens.access_token.split(".")[1];
    const json = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/")));
    if (typeof json.exp === "number") return json.exp;
  } catch {
    /* expires_in ga tushadi */
  }
  return Math.floor(Date.now() / 1000) + tokens.expires_in;
}
