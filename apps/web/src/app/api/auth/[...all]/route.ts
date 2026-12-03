import type { NextRequest } from "next/server";
import { proxyAuthRequest } from "@/lib/auth-proxy";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ all: string[] }> };

async function handle(request: NextRequest, context: RouteContext) {
  const { all } = await context.params;
  return proxyAuthRequest(request, all ?? []);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
export const OPTIONS = handle;
