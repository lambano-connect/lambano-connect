function extractHostname(entry: string): string | null {
  const trimmed = entry.trim();
  if (!trimmed) {
    return null;
  }
  const normalized = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed) ? trimmed : `http://${trimmed}`;
  try {
    return new URL(normalized).hostname || null;
  } catch {
    const authority = trimmed.replace(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//, "").split("/")[0];
    if (!authority) {
      return null;
    }
    if (authority.startsWith("[")) {
      const endBracket = authority.indexOf("]");
      return endBracket !== -1 ? authority.slice(0, endBracket + 1) : null;
    }
    return authority.split(":")[0] || null;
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
