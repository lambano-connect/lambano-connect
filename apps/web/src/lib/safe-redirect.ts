const SAFE_REDIRECT_ORIGIN = "https://lambano.local";

function hasBackslashOrControlChar(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f || code === 0x5c) {
      return true;
    }
  }
  return false;
}

export function resolveSafeNextPath(rawNext: string | undefined): string {
  if (!rawNext || hasBackslashOrControlChar(rawNext)) {
    return "/";
  }

  const trimmed = rawNext.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return "/";
  }

  try {
    const parsed = new URL(trimmed, SAFE_REDIRECT_ORIGIN);
    if (
      parsed.origin !== SAFE_REDIRECT_ORIGIN ||
      !parsed.pathname.startsWith("/") ||
      parsed.pathname.startsWith("//")
    ) {
      return "/";
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return "/";
  }
}
