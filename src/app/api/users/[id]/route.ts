import type { NextRequest } from "next/server";
import { readJson } from "@/lib/api/guard";
import { respondBackend, withActor } from "@/lib/api/respond";
import { removeMember, updateMember } from "@/lib/backend/services";
import { userUpdateSchema } from "@/lib/schemas/directory";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Ctx) {
  const { id } = await params;
  return withActor(
    request,
    async () => {
      const body = await readJson(request, userUpdateSchema);
      if (!body.ok) return body.response;
      return respondBackend(await updateMember(id, body.data), (user) => ({ user }));
    },
    { write: true },
  );
}

/** Foydalanuvchi tashkilotdan chiqariladi (backendda hisobning o'zi saqlanadi). */
export async function DELETE(request: NextRequest, { params }: Ctx) {
  const { id } = await params;
  return withActor(
    request,
    async () => respondBackend(await removeMember(id), () => ({})),
    {
      write: true,
    },
  );
}
