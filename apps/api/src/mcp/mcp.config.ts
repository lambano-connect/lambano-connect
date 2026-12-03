function extractHostname(entry: string): string | null {
  const trimmed = entry.trim();
  if (!trimmed) {
    return null;
  }
  try {
    return new URL(trimmed).hostname;
  } catch {
    return (
      trimmed
        .replace(/^https?:\/\//i, "")
        .split("/")[0]
        ?.split(":")[0] || null
    );
  }
}

export function resolveMcpAllowedOrigins(env: NodeJS.ProcessEnv = process.env): string[] {
  const origins = new Set<string>(["localhost", "127.0.0.1", "[::1]"]);
  const rawList = [env.MCP_ALLOWED_ORIGINS, env.CORS_ORIGIN]
    .filter((value): value is string => Boolean(value?.trim()))
    .join(",");

  for (const item of rawList.split(",")) {
    const hostname = extractHostname(item);
    if (hostname) {
      origins.add(hostname);
    }
  }

  return [...origins];
}
