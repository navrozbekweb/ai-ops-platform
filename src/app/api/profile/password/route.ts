import type { NextRequest } from "next/server";
import { clientIp, jsonError, rateLimit, readJson } from "@/lib/api/guard";
import { respondBackend, withActor } from "@/lib/api/respond";
import { backendAuthed } from "@/lib/backend/authed";
import { passwordChangeSchema } from "@/lib/schemas/sections";

/** Parol backendda almashtiriladi; boshqa qurilmalardagi sessiyalar backend tomonidan yopiladi. */
export async function POST(request: NextRequest) {
  return withActor(
    request,
    async (actor) => {
      const body = await readJson(request, passwordChangeSchema);
      if (!body.ok) return body.response;

      // Joriy parolni taxmin qilishdan himoya.
      const limit = rateLimit(`pwd:${actor.id}:${clientIp(request)}`, 8, 15 * 60 * 1000);
      if (!limit.allowed) {
        const response = jsonError("rate_limited", 429);
        response.headers.set("Retry-After", String(limit.retryAfter));
        return response;
      }
      const result = await backendAuthed<{ msg: string }>("/profile/password", {
        method: "POST",
        json: {
          current: body.data.current,
          password: body.data.password,
          confirm: body.data.confirm,
        },
      });
      return respondBackend(result, () => ({}));
    },
    { write: true },
  );
}
