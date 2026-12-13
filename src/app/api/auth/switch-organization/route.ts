import type { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk, readJson } from "@/lib/api/guard";
import { withActor } from "@/lib/api/respond";
import { createSession } from "@/lib/auth/session";
import { backendAuthed, currentSession } from "@/lib/backend/authed";
import { meToActor } from "@/lib/backend/mappers";
import type { MeResponse } from "@/lib/backend/types";

const bodySchema = z.object({ organizationId: z.string().regex(/^\d{1,12}$/) });

/**
 * Tashkilotni almashtiradi: backend sessiyasidagi joriy tashkilot o'zgaradi (`POST
 * /auth/switch-organization`), keyingi barcha so'rovlar shu tashkilot ma'lumotlari bilan ishlaydi.
 * Rol tashkilotga qarab farq qilishi mumkin, shuning uchun cookie'dagi rol/bo'lim ham yangilanadi.
 * Faqat foydalanuvchi a'zo bo'lgan tashkilotga o'tish mumkin (aks holda backend `notFound` qaytaradi).
 */
export async function POST(request: NextRequest) {
  return withActor(
    request,
    async () => {
      const body = await readJson(request, bodySchema);
      if (!body.ok) return body.response;

      const result = await backendAuthed<MeResponse>("/auth/switch-organization", {
        method: "POST",
        json: { organization_id: Number(body.data.organizationId) },
      });
      if (!result.ok) return jsonError(result.error, result.status);

      const actor = meToActor(result.value);
      const session = await currentSession();
      if (!actor || !session) return jsonError("unauthorized", 401);

      await createSession({
        ...session,
        role: actor.role,
        dept: actor.dept,
        orgId: actor.organization.id,
      });
      return jsonOk({ organization: actor.organization, role: actor.role });
    },
    { write: true },
  );
}
