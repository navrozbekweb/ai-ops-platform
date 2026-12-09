import "server-only";
import { cache } from "react";
import { backendAuthed } from "@/lib/backend/authed";
import { meToActor } from "@/lib/backend/mappers";
import type { MeResponse } from "@/lib/backend/types";
import type { Actor } from "@/lib/data/types";

/**
 * Joriy foydalanuvchini backendning `/auth/me` dan oladi. Rol, bo'lim va tashkilot har safar
 * backenddan olinadi: hisob bloklansa, roli o'zgarsa yoki tashkilotdan chiqarilsa, sessiya
 * darhol yangilanadi. `cache` bitta so'rov ichida (layout + sahifa) backendga bir marta murojaat qiladi.
 * Backend javob bermasa `BackendUnavailableError` tashlanadi (foydalanuvchi tizimdan chiqarilmaydi).
 */
export const currentActor = cache(async (): Promise<Actor | null> => {
  const result = await backendAuthed<MeResponse>("/auth/me");
  return result.ok ? meToActor(result.value) : null;
});
