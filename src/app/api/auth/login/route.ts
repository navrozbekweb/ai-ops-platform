import type { NextRequest } from "next/server";
import { HOME_SECTION } from "@/lib/auth/roles";
import { loginSchema } from "@/lib/auth/schemas";
import { createSession } from "@/lib/auth/session";
import {
  checkFailureLimit,
  clientIp,
  jsonError,
  jsonOk,
  readJson,
  recordFailure,
  resetRateLimit,
} from "@/lib/api/guard";
import { backendRequest } from "@/lib/backend/client";
import { meToActor } from "@/lib/backend/mappers";
import { accessExpiry } from "@/lib/backend/refresh";
import type { MeResponse, TokenResponse } from "@/lib/backend/types";

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

/**
 * Login backenddagi haqiqiy `/auth/login` orqali. Tokenlar brauzerga chiqmaydi: ular imzolangan
 * httpOnly sessiya cookie'siga yoziladi. Parol tekshiruvi va asosiy limit backendda; bu yerdagi
 * limit (faqat muvaffaqiyatsiz urinishlar) backendga keraksiz yuk tushishini kamaytiradi.
 */
export async function POST(request: NextRequest) {
  const body = await readJson(request, loginSchema);
  if (!body.ok) return body.response;
  const { email, password, locale } = body.data;

  const ip = clientIp(request);
  const ipKey = `login:ip:${ip}`;
  const accountKey = `login:acc:${email}`;
  const ipLimit = checkFailureLimit(ipKey, MAX_ATTEMPTS * 4);
  const accountLimit = checkFailureLimit(accountKey, MAX_ATTEMPTS);
  if (ipLimit.limited || accountLimit.limited) {
    const response = jsonError("rate_limited", 429);
    response.headers.set(
      "Retry-After",
      String(Math.max(ipLimit.retryAfter, accountLimit.retryAfter)),
    );
    return response;
  }

  const login = await backendRequest<TokenResponse>("/auth/login", {
    method: "POST",
    form: { username: email, password },
    ip,
  });
  if (!login.ok) {
    if (login.error === "invalidCredentials") {
      recordFailure(ipKey, WINDOW_MS);
      recordFailure(accountKey, WINDOW_MS);
    }
    const response = jsonError(login.error, login.status);
    if (login.retryAfter) response.headers.set("Retry-After", login.retryAfter);
    return response;
  }

  const tokens = login.value;
  const me = await backendRequest<MeResponse>("/auth/me", { token: tokens.access_token });
  if (!me.ok) return jsonError(me.error, me.status);

  const actor = meToActor(me.value);
  if (!actor) {
    // Hech bir tashkilotga a'zo emas: panelga kira olmaydi, backend sessiyasi yopiladi.
    await backendRequest("/auth/logout", { method: "POST", token: tokens.access_token });
    return jsonError("noOrganization", 403);
  }

  resetRateLimit(accountKey);
  await createSession({
    sub: actor.id,
    role: actor.role,
    name: actor.name,
    email: actor.email,
    dept: actor.dept,
    orgId: actor.organization.id,
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    accessExp: accessExpiry(tokens),
  });

  return jsonOk({ role: actor.role, redirectTo: `/${locale}/${HOME_SECTION}` });
}
