import type { NextRequest } from "next/server";
import { handleCommandCenterApi } from "@/lib/command-center/handler";
import { createNextBffProxyHandler } from "@/lib/command-center/proxy";

export const dynamic = "force-dynamic";

/**
 * `FASTAPI_BACKEND_URL` sozlangan bo'lsa, so'rov o'sha FastAPI backendga uzatiladi (BFF proksi).
 * Aks holda bizning mock backend (xotiradagi baza va AI) javob beradi.
 */
async function route(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const base = process.env.FASTAPI_BACKEND_URL?.trim();
  if (base) return createNextBffProxyHandler({ fastApiBaseUrl: base })(request);
  const { path } = await context.params;
  return handleCommandCenterApi(request, path);
}

export const GET = route;
export const POST = route;
export const PATCH = route;
export const PUT = route;
export const DELETE = route;
