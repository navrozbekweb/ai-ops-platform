import type { NextRequest } from "next/server";
import { readJson } from "@/lib/api/guard";
import { respondBackend, withActor } from "@/lib/api/respond";
import { createTask, fetchTasks } from "@/lib/backend/services";
import { taskCreateSchema } from "@/lib/schemas/directory";

export async function GET(request: NextRequest) {
  return withActor(request, async () =>
    respondBackend(await fetchTasks(), (tasks) => ({ tasks })),
  );
}

export async function POST(request: NextRequest) {
  return withActor(
    request,
    async () => {
      const body = await readJson(request, taskCreateSchema);
      if (!body.ok) return body.response;
      return respondBackend(await createTask(body.data), (task) => ({ task }));
    },
    { write: true },
  );
}
