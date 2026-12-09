import type { NextRequest } from "next/server";
import { readJson } from "@/lib/api/guard";
import { respondBackend, withActor } from "@/lib/api/respond";
import { saveSettings } from "@/lib/backend/services";
import { settingsSchema } from "@/lib/schemas/sections";

export async function PATCH(request: NextRequest) {
  return withActor(
    request,
    async () => {
      const body = await readJson(request, settingsSchema);
      if (!body.ok) return body.response;
      return respondBackend(await saveSettings(body.data), (settings) => ({ settings }));
    },
    { write: true },
  );
}
