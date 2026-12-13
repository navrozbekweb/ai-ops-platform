import "server-only";
import { cache } from "react";
import { getSession, createSession, destroySession } from "@/lib/auth/session";
import type { SessionPayload } from "@/lib/auth/token";
import { backendRequest, type BackendOptions, type BackendResult } from "./client";
import {
  DEAD_SESSION_ERRORS,
  REFRESH_LEEWAY_SECONDS,
  accessExpiry,
  refreshTokens,
} from "./refresh";

/** Backend javob bermayotganda foydalanuvchini tizimdan chiqarmaslik uchun xato tashlanadi. */
export class BackendUnavailableError extends Error {
  constructor() {
    super("backend_unavailable");
  }
}

const unauthorized = { ok: false, error: "unauthorized", status: 401 } as const;

/** Bitta so'rov ichidagi joriy tokenlar (RSC cookie'ni yoza olmasa ham keyingi chaqiruvlar yangisini ko'radi). */
const requestTokens = cache(() => ({ current: null as SessionPayload | null }));

async function persist(next: SessionPayload) {
  requestTokens().current = next;
  try {
    // Route handler va server action'da cookie yoziladi; server component'da yozib bo'lmaydi.
    await createSession(next);
  } catch {
    /* proxy.ts keyingi navigatsiyada cookie'ni yangilaydi (refresh natijasi 30 soniya saqlanadi) */
  }
}

/** Refresh token orqali sessiyani yangilaydi. Muvaffaqiyatsiz bo'lsa `null`; yaroqsizlikda cookie tozalanadi. */
async function renew(session: SessionPayload): Promise<SessionPayload | null> {
  const result = await refreshTokens(session.refreshToken);
  if (!result.ok) {
    if (DEAD_SESSION_ERRORS.has(result.error)) {
      requestTokens().current = null;
      try {
        await destroySession();
      } catch {
        /* server component: login sahifasi o'zi tozalaydi */
      }
    }
    if (result.error === "unavailable") throw new BackendUnavailableError();
    return null;
  }
  const next: SessionPayload = {
    ...session,
    accessToken: result.value.access_token,
    refreshToken: result.value.refresh_token,
    accessExp: accessExpiry(result.value),
  };
  await persist(next);
  return next;
}

export async function currentSession(): Promise<SessionPayload | null> {
  return requestTokens().current ?? (await getSession());
}

/**
 * Backendga joriy foydalanuvchi nomidan so'rov. Access token tugagan yoki tugayotgan bo'lsa,
 * refresh token bilan yangilaydi; 401 kelsa bir marta yangilab qayta urinadi.
 */
export async function backendAuthed<T>(
  path: string,
  options: Omit<BackendOptions, "token"> = {},
): Promise<BackendResult<T>> {
  let session = await currentSession();
  if (!session) return unauthorized;

  if (session.accessExp - Date.now() / 1000 <= REFRESH_LEEWAY_SECONDS) {
    const renewed = await renew(session);
    if (!renewed) return unauthorized;
    session = renewed;
  }

  const result = await backendRequest<T>(path, {
    ...options,
    token: session.accessToken,
  });
  if (result.ok || result.error !== "unauthorized") {
    if (!result.ok && result.error === "unavailable") throw new BackendUnavailableError();
    return result;
  }

  const renewed = await renew(session);
  if (!renewed) return unauthorized;
  const retry = await backendRequest<T>(path, { ...options, token: renewed.accessToken });
  if (!retry.ok && retry.error === "unavailable") throw new BackendUnavailableError();
  return retry;
}
