import type { NextRequest } from "next/server";
import { destroySession } from "@/lib/auth/session";
import { isSameOrigin, jsonError, jsonOk } from "@/lib/api/guard";
import { BackendUnavailableError, backendAuthed } from "@/lib/backend/authed";

/**
 * Chiqish: avval backendda joriy sessiya yopiladi (`POST /auth/logout`: refresh token ham
 * yaroqsiz bo'ladi), keyin brauzer cookie'si o'chiriladi. Backend javob bermasa ham foydalanuvchi
 * brauzerda chiqarib yuboriladi (cookie o'chadi); backend sessiyasi esa o'z muddatida tugaydi.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError("forbidden", 403);
  let backendClosed = true;
  try {
    const result = await backendAuthed<{ msg: string }>("/auth/logout", {
      method: "POST",
    });
    // 401: sessiya allaqachon yopilgan, bu ham "chiqdi" degani.
    backendClosed = result.ok || result.error === "unauthorized";
  } catch (error) {
    if (!(error instanceof BackendUnavailableError)) throw error;
    backendClosed = false;
  }
  await destroySession();
  return jsonOk({ backendClosed });
}
