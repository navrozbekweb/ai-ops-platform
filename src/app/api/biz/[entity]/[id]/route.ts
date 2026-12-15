import type { NextRequest } from "next/server";
import type { ZodType } from "zod";
import { isSameOrigin, jsonError, readJson } from "@/lib/api/guard";
import { respond, withActor } from "@/lib/api/respond";
import { SCHEMAS } from "@/lib/biz/schemas";
import { removeEntity, updateEntity } from "@/lib/biz/service";
import { isEntityKey } from "@/lib/biz/types";

type Context = { params: Promise<{ entity: string; id: string }> };

const ID = /^[a-z]{1,3}\d{1,9}$/;

export async function PATCH(request: NextRequest, { params }: Context) {
  const { entity, id } = await params;
  if (!isEntityKey(entity) || !ID.test(id)) return jsonError("notFound", 404);
  return withActor(
    request,
    async (actor) => {
      // Qisman yangilash: faqat yuborilgan maydonlar tekshiriladi.
      const schema = SCHEMAS[entity].partial() as unknown as ZodType<
        Record<string, unknown>
      >;
      const body = await readJson(request, schema);
      if (!body.ok) return body.response;
      return respond(updateEntity(actor, entity, id, body.data), (item) => ({ item }));
    },
    { write: true },
  );
}

export async function DELETE(request: NextRequest, { params }: Context) {
  const { entity, id } = await params;
  if (!isEntityKey(entity) || !ID.test(id)) return jsonError("notFound", 404);
  if (!isSameOrigin(request)) return jsonError("forbidden", 403);
  return withActor(
    request,
    async (actor) => respond(removeEntity(actor, entity, id), () => ({})),
    { write: true },
  );
}
