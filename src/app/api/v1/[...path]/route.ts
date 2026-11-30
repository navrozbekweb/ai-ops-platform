import { NextResponse, type NextRequest } from "next/server";
import { isSameOrigin } from "@/lib/api/guard";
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
  if (base) {
    // Proksi cookie bilan ishlaydi, shuning uchun yozuvchi so'rovlar faqat shu saytdan kelishi kerak (CSRF).
    const isWrite = !["GET", "HEAD", "OPTIONS"].includes(request.method);
    if (isWrite && !isSameOrigin(request)) {
      return NextResponse.json(
        { error: { code: "FORBIDDEN", message: "Forbidden", status: 403 } },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }
    return createNextBffProxyHandler({ fastApiBaseUrl: base })(request);
  }
  const { path } = await context.params;
  return handleCommandCenterApi(request, path);
}

export const GET = route;
export const POST = route;
export const PATCH = route;
export const PUT = route;
export const DELETE = route;
