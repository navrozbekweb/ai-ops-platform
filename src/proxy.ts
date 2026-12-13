import { NextResponse, type NextRequest } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";
import { HOME_SECTION, canAccess, isSection } from "@/lib/auth/roles";
import {
  SESSION_COOKIE,
  SESSION_COOKIE_OPTIONS,
  signSession,
  verifySession,
  type SessionPayload,
} from "@/lib/auth/token";
import {
  DEAD_SESSION_ERRORS,
  REFRESH_LEEWAY_SECONDS,
  accessExpiry,
  refreshTokens,
} from "@/lib/backend/refresh";

const intl = createIntlMiddleware(routing);

const PUBLIC_PATHS = new Set(["/login", "/forgot-password", "/reset-password"]);
const LOCALE_RE = new RegExp(`^/(${routing.locales.join("|")})(/.*)?$`);

type Renewal =
  | { kind: "fresh" }
  | { kind: "renewed"; session: SessionPayload; cookie: string }
  | { kind: "dead" };

/**
 * Access token tugashiga 60 soniya qolganda (yoki tugagan bo'lsa) refresh token bilan yangilaydi.
 * Server component cookie yoza olmaydi, shuning uchun sahifa render bo'lishidan OLDIN shu yerda
 * yangilanadi. Backend vaqtincha javob bermasa, eski sessiya saqlanadi (foydalanuvchi chiqarilmaydi).
 */
async function renewIfNeeded(session: SessionPayload): Promise<Renewal> {
  if (session.accessExp - Date.now() / 1000 > REFRESH_LEEWAY_SECONDS) {
    return { kind: "fresh" };
  }
  const result = await refreshTokens(session.refreshToken);
  if (!result.ok) {
    return DEAD_SESSION_ERRORS.has(result.error) ? { kind: "dead" } : { kind: "fresh" };
  }
  const next: SessionPayload = {
    ...session,
    accessToken: result.value.access_token,
    refreshToken: result.value.refresh_token,
    accessExp: accessExpiry(result.value),
  };
  return { kind: "renewed", session: next, cookie: await signSession(next) };
}

export default async function proxy(request: NextRequest) {
  // Til prefiksi yo'q bo'lsa next-intl o'zi yo'naltiradi.
  const match = request.nextUrl.pathname.match(LOCALE_RE);
  if (!match) return intl(request);

  const locale = match[1];
  const path = (match[2] ?? "/").replace(/\/+$/, "") || "/";
  const isPublic = PUBLIC_PATHS.has(path);

  let session = await verifySession(request.cookies.get(SESSION_COOKIE)?.value);
  let setCookie: string | null = null;
  let clearCookie = false;

  if (session) {
    const renewal = await renewIfNeeded(session);
    if (renewal.kind === "renewed") {
      session = renewal.session;
      setCookie = renewal.cookie;
      // Shu so'rovning server component'lari ham yangi tokenni ko'rishi uchun.
      request.cookies.set(SESSION_COOKIE, renewal.cookie);
    } else if (renewal.kind === "dead") {
      session = null;
      clearCookie = true;
      request.cookies.delete(SESSION_COOKIE);
    }
  }

  const finish = (response: NextResponse) => {
    if (setCookie)
      response.cookies.set(SESSION_COOKIE, setCookie, SESSION_COOKIE_OPTIONS);
    if (clearCookie) {
      response.cookies.set(SESSION_COOKIE, "", { ...SESSION_COOKIE_OPTIONS, maxAge: 0 });
    }
    return response;
  };

  if (!session && !isPublic) {
    const url = new URL(`/${locale}/login`, request.url);
    if (path !== "/") url.searchParams.set("next", request.nextUrl.pathname);
    if (clearCookie) url.searchParams.set("reason", "expired");
    return finish(NextResponse.redirect(url));
  }

  if (session) {
    // Kirgan foydalanuvchi login/forgot sahifalariga qaytmasin. Reset havolasi ochiq qoladi.
    if (isPublic && path !== "/reset-password") {
      return finish(
        NextResponse.redirect(new URL(`/${locale}/${HOME_SECTION}`, request.url)),
      );
    }
    // Rol bo'yicha bo'lim himoyasi: /uz/users faqat admin uchun va hokazo.
    const section = path.split("/")[1];
    if (section && isSection(section) && !canAccess(session.role, section)) {
      return finish(
        NextResponse.redirect(new URL(`/${locale}/${HOME_SECTION}`, request.url)),
      );
    }
  }

  return finish(intl(request));
}

export const config = {
  // API, statik fayllar va ichki Next yo'llari proxy'dan o'tmaydi.
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
