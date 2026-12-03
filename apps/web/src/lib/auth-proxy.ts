import { type NextRequest, NextResponse } from "next/server";
import { resolveInternalApiUrl } from "@/lib/server-auth";

const FORWARDED_REQUEST_HEADERS = [
  "accept",
  "access-control-request-headers",
  "access-control-request-method",
  "authorization",
  "content-type",
  "cookie",
  "origin",
  "referer",
  "user-agent",
  "x-forwarded-for",
  "x-forwarded-host",
  "x-forwarded-proto",
] as const;

const FORWARDED_RESPONSE_HEADERS = [
  "content-type",
  "location",
  "retry-after",
  "access-control-allow-origin",
  "access-control-allow-methods",
  "access-control-allow-headers",
  "access-control-allow-credentials",
  "access-control-expose-headers",
  "access-control-max-age",
  "vary",
] as const;

const NULL_BODY_STATUSES = new Set([204, 205, 304]);

export async function proxyAuthRequest(
  request: NextRequest,
  pathSegments: string[],
  fetchImpl: typeof fetch = fetch,
): Promise<NextResponse> {
  const path = pathSegments.map((segment) => encodeURIComponent(segment)).join("/");
  const targetUrl = `${resolveInternalApiUrl()}/api/auth/${path}${request.nextUrl.search}`;

  const headers = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) {
      headers.set(name, value);
    }
  }

  const canHaveBody =
    request.method !== "GET" && request.method !== "HEAD" && request.method !== "OPTIONS";
  const rawBody = canHaveBody ? await request.arrayBuffer() : undefined;
  const body = rawBody && rawBody.byteLength > 0 ? rawBody : undefined;

  try {
    const upstream = await fetchImpl(targetUrl, {
      method: request.method,
      headers,
      body,
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });

    const responseHeaders = new Headers();
    for (const name of FORWARDED_RESPONSE_HEADERS) {
      const value = upstream.headers.get(name);
      if (value) {
        responseHeaders.set(name, value);
      }
    }
    responseHeaders.set("cache-control", "no-store");

    const upstreamHeadersWithGetSetCookie = upstream.headers as Headers & {
      getSetCookie?: () => string[];
    };
    const setCookies =
      typeof upstreamHeadersWithGetSetCookie.getSetCookie === "function"
        ? upstreamHeadersWithGetSetCookie.getSetCookie()
        : [];

    if (setCookies.length > 0) {
      for (const cookieValue of setCookies) {
        responseHeaders.append("set-cookie", cookieValue);
      }
    } else {
      const singleSetCookie = upstream.headers.get("set-cookie");
      if (singleSetCookie) {
        responseHeaders.append("set-cookie", singleSetCookie);
      }
    }

    if (NULL_BODY_STATUSES.has(upstream.status)) {
      return new NextResponse(null, {
        status: upstream.status,
        headers: responseHeaders,
      });
    }

    const responseBody = await upstream.arrayBuffer();
    return new NextResponse(responseBody, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch {
    return NextResponse.json(
      {
        error: "Service d'authentification temporairement indisponible.",
        code: "AUTH_PROXY_UNAVAILABLE",
      },
      { status: 502, headers: { "cache-control": "no-store" } },
    );
  }
}
