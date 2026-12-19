import defaultManifest from "./bundledAudioManifest.json";

export interface BundledAudioManifest {
  bundled: boolean;
  files: string[];
}

const DEFAULT_MANIFEST = defaultManifest as BundledAudioManifest;
const DEFAULT_FILE_SET = new Set<string>(DEFAULT_MANIFEST.bundled ? DEFAULT_MANIFEST.files : []);

/**
 * Extracts the canonical .mp3 filename from a Surayt remote audio URL.
 * Example: "https://textbook.surayt.com/files/14219.mp3" -> "14219.mp3"
 */
export function extractAudioFilename(remoteAudioUrl?: string | null): string | null {
  if (!remoteAudioUrl) return null;
  const trimmed = remoteAudioUrl.trim();
  if (!trimmed) return null;

  const withoutQuery = trimmed.split(/[?#]/)[0];
  const lastSlash = withoutQuery.lastIndexOf("/");
  const basename = lastSlash >= 0 ? withoutQuery.slice(lastSlash + 1) : withoutQuery;

  if (!basename || !basename.toLowerCase().endsWith(".mp3")) {
    return null;
  }
  return basename;
}

/**
 * Resolves a bundled native asset URI for standalone builds when offline audio assets are staged:
 * - Android: "asset:///audio/<filename>.mp3"
 * - iOS: "<iosBundleBaseUri>/audio/<filename>.mp3"
 * Returns null in Expo Go, web, when the file is not in the manifest, or when iOS bundle URI is missing.
 */
export function resolveBundledAudioUri(
  remoteAudioUrl: string | null | undefined,
  platformOS: string,
  manifestOverride?: BundledAudioManifest,
  iosBundleBaseUri?: string | null
): string | null {
  if (platformOS !== "android" && platformOS !== "ios") {
    return null;
  }

  const filename = extractAudioFilename(remoteAudioUrl);
  if (!filename) {
    return null;
  }

  const isBundled = manifestOverride
    ? manifestOverride.bundled && manifestOverride.files.includes(filename)
    : DEFAULT_MANIFEST.bundled && DEFAULT_FILE_SET.has(filename);

  if (!isBundled) {
    return null;
  }

  if (platformOS === "ios") {
    const base = (iosBundleBaseUri ?? "").trim().replace(/\/+$/, "");
    return base ? `${base}/audio/${filename}` : null;
  }

  return `asset:///audio/${filename}`;
}
