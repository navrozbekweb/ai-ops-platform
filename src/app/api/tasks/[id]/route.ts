import type { NextRequest } from "next/server";
import { readJson } from "@/lib/api/guard";
import { respondBackend, withActor } from "@/lib/api/respond";
import { deleteTask, updateTaskFields, updateTaskStatus } from "@/lib/backend/services";
import { taskUpdateSchema } from "@/lib/schemas/directory";

type Ctx = { params: Promise<{ id: string }> };

/** Holat o'zgartirish yoki maydonlarni tahrirlash. Kim nima qila olishini backend hal qiladi. */
export async function PATCH(request: NextRequest, { params }: Ctx) {
  const { id } = await params;
  return withActor(
    request,
    async () => {
      const body = await readJson(request, taskUpdateSchema);
      if (!body.ok) return body.response;
      const data = body.data;
      const result =
        "status" in data
          ? await updateTaskStatus(id, data.status, data.note)
          : await updateTaskFields(id, data);
      return respondBackend(result, (task) => ({ task }));
    },
    { write: true },
  );
}

export async function DELETE(request: NextRequest, { params }: Ctx) {
  const { id } = await params;
  return withActor(
    request,
    async () => respondBackend(await deleteTask(id), () => ({})),
    { write: true },
  );
}
