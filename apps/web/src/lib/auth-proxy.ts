import { type NextRequest, NextResponse } from "next/server";
import { resolveInternalApiUrl } from "@/lib/server-auth";

const FORWARDED_REQUEST_HEADERS = [
  "accept",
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

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const body = hasBody ? await request.arrayBuffer() : undefined;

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
    const contentType = upstream.headers.get("content-type");
    if (contentType) {
      responseHeaders.set("content-type", contentType);
    }
    const location = upstream.headers.get("location");
    if (location) {
      responseHeaders.set("location", location);
    }
    const retryAfter = upstream.headers.get("retry-after");
    if (retryAfter) {
      responseHeaders.set("retry-after", retryAfter);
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
