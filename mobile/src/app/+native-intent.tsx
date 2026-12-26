function normalizeIntentPathname(pathname: string): string {
  const withoutScheme = pathname.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "/");
  const normalized = withoutScheme.replace(/^\/+/, "/");
  return normalized.toLowerCase();
}

/**
 * Sanitizes incoming external deep links (`zayto://...`) before Expo Router resolves them.
 * Blocks external apps or web pages from directly launching state-mutating exam or
 * remediation routes without user interaction inside the app, and redirects legacy
 * `/reading` links into the unified Naslag tab.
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
    const params = new URLSearchParams(search);
    if (params.get("mode") === "remediation" || params.has("examKey")) {
      return "/(tabs)/learn";
    }
  }

  if (lowerPath === "/reading" || lowerPath === "/reading/") {
    const params = new URLSearchParams(search);
    const rawTab = params.get("tab");
    const section = rawTab?.toLowerCase() === "surcofo" ? "surcofo" : "readings";
    return `/(tabs)/dictionary?section=${section}`;
  }

  return normalized;
}
