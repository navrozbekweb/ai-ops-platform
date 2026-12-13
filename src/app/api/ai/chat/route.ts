import type { NextRequest } from "next/server";
import { getTranslations } from "next-intl/server";
import { AiUnavailableError, isLiveAi, liveReply } from "@/lib/ai/live";
import { aiReply } from "@/lib/ai/mock";
import { clientIp, jsonError, jsonOk, rateLimit, readJson } from "@/lib/api/guard";
import { withActor } from "@/lib/api/respond";
import { fetchSettings } from "@/lib/backend/services";
import { aiChatSchema } from "@/lib/schemas/sections";

export async function POST(request: NextRequest) {
  return withActor(
    request,
    async (actor) => {
      const body = await readJson(request, aiChatSchema);
      if (!body.ok) return body.response;
      const settings = await fetchSettings();
      if (!settings.ok) return jsonError(settings.error, settings.status);
      if (!settings.value.aiEnabled) return jsonError("aiDisabled", 409);

      const limit = rateLimit(`ai:${actor.id}:${clientIp(request)}`, 30, 60 * 1000);
      if (!limit.allowed) {
        const response = jsonError("rate_limited", 429);
        response.headers.set("Retry-After", String(limit.retryAfter));
        return response;
      }

      if (isLiveAi()) {
        try {
          const reply = await liveReply(
            actor,
            body.data.history ?? [],
            body.data.message,
            body.data.locale,
          );
          return jsonOk({ reply, live: true });
        } catch (error) {
          if (error instanceof AiUnavailableError) return jsonError("aiUnavailable", 502);
          throw error;
        }
      }

      const { key, params } = await aiReply(actor, body.data.message);
      const t = await getTranslations({
        locale: body.data.locale,
        namespace: "ai.replies",
      });
      return jsonOk({ reply: t(key, params), live: false });
    },
    { write: true },
  );
}
