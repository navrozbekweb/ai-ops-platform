import type { NextRequest } from "next/server";
import type { ZodType } from "zod";
import { jsonError, readJson } from "@/lib/api/guard";
import { respond, withActor } from "@/lib/api/respond";
import { SCHEMAS } from "@/lib/biz/schemas";
import { createEntity, listEntity } from "@/lib/biz/service";
import { isEntityKey } from "@/lib/biz/types";

type Context = { params: Promise<{ entity: string }> };

export async function GET(request: NextRequest, { params }: Context) {
  const { entity } = await params;
  if (!isEntityKey(entity)) return jsonError("notFound", 404);
  return withActor(request, async (actor) =>
    respond(listEntity(actor, entity), (items) => ({ items })),
  );
}

export async function POST(request: NextRequest, { params }: Context) {
  const { entity } = await params;
  if (!isEntityKey(entity)) return jsonError("notFound", 404);
  return withActor(
    request,
    async (actor) => {
      const body = await readJson(
        request,
        SCHEMAS[entity] as unknown as ZodType<Record<string, unknown>>,
      );
      if (!body.ok) return body.response;
      return respond(createEntity(actor, entity, body.data), (item) => ({ item }));
    },
    { write: true },
  );
}
