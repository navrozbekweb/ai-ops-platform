import type { NextRequest } from "next/server";
import { readJson } from "@/lib/api/guard";
import { respondBackend, withActor } from "@/lib/api/respond";
import { backendAuthed } from "@/lib/backend/authed";
import { profileSchema } from "@/lib/schemas/sections";

type UserShort = { id: number; name: string; email: string };

/** Ism backendda (`PATCH /profile/`) yangilanadi; email va rolni foydalanuvchi o'zgartira olmaydi. */
export async function PATCH(request: NextRequest) {
  return withActor(
    request,
    async () => {
      const body = await readJson(request, profileSchema);
      if (!body.ok) return body.response;
      const result = await backendAuthed<UserShort>("/profile/", {
        method: "PATCH",
        json: { name: body.data.name },
      });
      return respondBackend(result, (user) => ({
        user: { id: String(user.id), name: user.name, email: user.email },
      }));
    },
    { write: true },
  );
}
