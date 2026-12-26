function decodeBounded(value: string, maxPasses = 3): string {
  let current = value;
  for (let i = 0; i < maxPasses; i++) {
    try {
      const next = decodeURIComponent(current);
      if (next === current) break;
      current = next;
    } catch {
      break;
    }
  }
  return current;
}

function normalizeIntentPathname(pathname: string): string {
  const decoded = decodeBounded(pathname);
  const withoutHttpHost = decoded.replace(/^https?:\/\/[^/?#]+/i, "/");
  const withoutScheme = withoutHttpHost.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "/");
  const normalized = withoutScheme.replace(/^\/+/, "/");
  return normalized.toLowerCase();
}

function parseNormalizedParams(search: string): Map<string, string> {
  const decodedSearch = decodeBounded(search);
  const rawParams = new URLSearchParams(decodedSearch);
  const map = new Map<string, string>();
  rawParams.forEach((value, key) => {
    map.set(key.toLowerCase(), value.toLowerCase());
  });
  return map;
}

/**
 * Sanitizes incoming external deep links (`zayto://...` and universal `https://...` links)
 * before Expo Router resolves them. Blocks external apps or web pages from directly launching
 * state-mutating exam or remediation routes without user interaction inside the app, and
 * redirects legacy `/reading` links into the unified Naslag tab.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string {
  void initial;
  const normalized = (path || "").trim();
  if (!normalized) {
    return "/";
  }

  let pathname = normalized;
  let search = "";
  const queryIdx = normalized.indexOf("?");
  if (queryIdx >= 0) {
    pathname = normalized.slice(0, queryIdx);
    search = normalized.slice(queryIdx + 1).split("#")[0];
  } else {
    pathname = pathname.split("#")[0];
  }

  const lowerPath = normalizeIntentPathname(pathname);
  if (
    lowerPath === "/exam" ||
    lowerPath.startsWith("/exam/") ||
    lowerPath === "/alphabet/exam" ||
    lowerPath.startsWith("/alphabet/exam/")
  ) {
    return "/(tabs)/learn";
  }

  if (lowerPath.startsWith("/lesson/") || lowerPath.startsWith("/alphabet/lesson/")) {
    const params = parseNormalizedParams(search);
    if (params.get("mode") === "remediation" || params.has("examkey")) {
      return "/(tabs)/learn";
    }
  }

  if (lowerPath === "/reading" || lowerPath === "/reading/") {
    const params = parseNormalizedParams(search);
    const rawTab = params.get("tab");
    const section = rawTab === "surcofo" ? "surcofo" : "readings";
    return `/(tabs)/dictionary?section=${section}`;
  }

  return normalized;
}
