import type { NextRequest } from "next/server";
import { readJson } from "@/lib/api/guard";
import { respondBackend, withActor } from "@/lib/api/respond";
import { fetchMembers, inviteMember } from "@/lib/backend/services";
import { userCreateSchema } from "@/lib/schemas/directory";

export async function GET(request: NextRequest) {
  return withActor(request, async () =>
    respondBackend(await fetchMembers(), (users) => ({ users })),
  );
}

/** Yangi xodim backendda taklif sifatida yaratiladi (foydalanuvchi emaildagi havola orqali qo'shiladi). */
export async function POST(request: NextRequest) {
  return withActor(
    request,
    async () => {
      const body = await readJson(request, userCreateSchema);
      if (!body.ok) return body.response;
      const locale = request.headers.get("x-locale") ?? "uz";
      return respondBackend(await inviteMember(body.data, locale), (invitation) => ({
        invitation,
      }));
    },
    { write: true },
  );
}
