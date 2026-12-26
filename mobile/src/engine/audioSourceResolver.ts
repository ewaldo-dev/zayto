import Constants from "expo-constants";
import { Directory, File, Paths } from "expo-file-system";
import { Platform } from "react-native";
import { extractAudioFilename, resolveBundledAudioUri } from "./offlineAudioResolver";

const ALLOWED_REMOTE_AUDIO_HOSTS = new Set(["textbook.surayt.com"]);
const SAFE_CACHE_KEY_RE = /^[A-Za-z0-9_-]{1,128}$/;
const SAFE_DEV_HOST_RE = /^[A-Za-z0-9](?:[A-Za-z0-9.-]{0,126}[A-Za-z0-9])?$/;
const DEV_AUDIO_PORT = 8765;
const DEV_AUDIO_TIMEOUT_MS = 1500;
const REMOTE_AUDIO_TIMEOUT_MS = 4000;

/**
 * Validates that a remote audio URL uses HTTPS and points to an allowlisted host.
 */
export function isAllowedRemoteAudioUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password) return false;
    return ALLOWED_REMOTE_AUDIO_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Allows remote textbook.surayt.com audio fallback strictly in development builds
 * (Expo Go and local dev). Production builds only play locally bundled audio.
 */
export function isRemoteAudioFallbackAllowed(
  isDev: boolean = typeof __DEV__ !== "undefined" && __DEV__
): boolean {
  return isDev;
}

/**
 * Checks whether the optional local dev audio server (`npm run dev:audio`) is explicitly
 * enabled via `EXPO_PUBLIC_DEV_AUDIO`. Defaults to false so dev runs incur no LAN timeout.
 */
export function isDevLocalAudioEnabled(
  rawFlag: string | undefined = process.env.EXPO_PUBLIC_DEV_AUDIO
): boolean {
  if (!rawFlag) return false;
  const norm = rawFlag.trim().toLowerCase();
  return norm === "1" || norm === "true" || norm === "yes";
}

/**
 * Builds a LAN URL for the optional local dev audio server (`npm run dev:audio`)
 * serving `scraper/audio_cache/`. Strictly disabled in production builds and when
 * `EXPO_PUBLIC_DEV_AUDIO` is not enabled.
 */
export function resolveDevLocalAudioUrl(
  remoteAudioUrl?: string | null,
  hostUri: string | null | undefined = Constants.expoConfig?.hostUri,
  isDev: boolean = typeof __DEV__ !== "undefined" && __DEV__,
  devAudioEnabled: boolean = isDevLocalAudioEnabled()
): string | null {
  if (!isDev || !devAudioEnabled || !remoteAudioUrl || !isAllowedRemoteAudioUrl(remoteAudioUrl)) {
    return null;
  }
  const filename = extractAudioFilename(remoteAudioUrl);
  if (!filename) {
    return null;
  }
  const stem = filename.replace(/\.mp3$/i, "");
  if (!sanitizeCacheKey(stem)) {
    return null;
  }
  const rawHost = (hostUri ?? "").trim().split("/")[0]?.split(":")[0]?.trim() ?? "";
  if (!SAFE_DEV_HOST_RE.test(rawHost) || rawHost.includes("..")) {
    return null;
  }
  return `http://${rawHost}:${DEV_AUDIO_PORT}/${stem}.mp3`;
}

/**
 * Validates a cache filename stem, rejecting path separators, traversal, and control chars.
 */
export function sanitizeCacheKey(rawKey: string): string | null {
  const trimmed = (rawKey || "").trim();
  if (!SAFE_CACHE_KEY_RE.test(trimmed)) {
    return null;
  }
  return trimmed;
}

/**
 * Derives a deterministic, URL-scoped cache key so on-disk cached MP3 files never collide
 * across UI slots or serve stale audio when an item's audioUrl changes.
 */
export function resolveAudioCacheKey(
  cacheKey: string,
  remoteAudioUrl?: string | null
): string | null {
  const filename = extractAudioFilename(remoteAudioUrl);
  if (filename) {
    const stem = filename.replace(/\.mp3$/i, "");
    const safeUrlStem = sanitizeCacheKey(`url_${stem}`);
    if (safeUrlStem) {
      return safeUrlStem;
    }
  }
  return sanitizeCacheKey(cacheKey);
}

/**
 * Ensures the native on-disk audio cache directory exists.
 */
export function ensureAudioCacheDir(): Directory | null {
  if (Platform.OS === "web") {
    return null;
  }
  try {
    const cacheDir = new Directory(Paths.cache, "surayt_audio_cache");
    if (!cacheDir.exists) {
      cacheDir.create({ idempotent: true });
    }
    return cacheDir;
  } catch (err) {
    console.warn("Failed to create audio cache directory:", err);
    return null;
  }
}

async function downloadAudioWithTimeout(
  url: string,
  destination: File,
  timeoutMs: number
): Promise<File | null> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let timedOut = false;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        timedOut = true;
        reject(new Error("Audio download timeout"));
      }, timeoutMs);
    });
    const downloadPromise = File.downloadFileAsync(url, destination, { idempotent: true }).then(
      (downloaded) => {
        if (timedOut) {
          try {
            if (downloaded.exists) {
              downloaded.delete();
            }
          } catch {}
          return null;
        }
        return downloaded;
      }
    );
    const downloaded = await Promise.race([downloadPromise, timeoutPromise]);
    if (!downloaded) {
      return null;
    }
    const newSize = downloaded.exists ? (downloaded.info().size ?? 0) : 0;
    if (newSize > 1024) {
      return downloaded;
    }
    if (downloaded.exists) {
      downloaded.delete();
    }
    return null;
  } catch {
    try {
      if (destination.exists) {
        destination.delete();
      }
    } catch {}
    return null;
  } finally {
    if (timer !== null) {
      clearTimeout(timer);
    }
  }
}

/**
 * Resolves a playable URI from bundled native app assets (Android APK/AAB or iOS .app),
 * local offline cache, optional local dev server (`npm run dev:audio`), or remote URL.
 */
export async function resolveAudioSourceUri(
  cacheDir: Directory | null,
  cacheKey: string,
  remoteAudioUrl?: string | null
): Promise<string | null> {
  if (!remoteAudioUrl) {
    return null;
  }

  let iosBundleUri: string | null = null;
  if (Platform.OS === "ios") {
    try {
      iosBundleUri = Paths.bundle?.uri ?? null;
    } catch {
      iosBundleUri = null;
    }
  }
  const bundledUri = resolveBundledAudioUri(remoteAudioUrl, Platform.OS, undefined, iosBundleUri);
  if (bundledUri) {
    return bundledUri;
  }

  const devFallbackAllowed = isRemoteAudioFallbackAllowed();
  const remoteAllowed = devFallbackAllowed && isAllowedRemoteAudioUrl(remoteAudioUrl);
  const devLocalUrl = resolveDevLocalAudioUrl(remoteAudioUrl, undefined, devFallbackAllowed);

  if (Platform.OS !== "web" && cacheDir) {
    const safeKey = resolveAudioCacheKey(cacheKey, remoteAudioUrl);
    if (!safeKey) {
      return remoteAllowed ? remoteAudioUrl : null;
    }
    const cachedFile = new File(cacheDir, `${safeKey}.mp3`);
    const cachedSize = cachedFile.exists ? (cachedFile.info().size ?? 0) : 0;
    if (cachedFile.exists && cachedSize > 1024) {
      return cachedFile.uri;
    }
    const candidates: { url: string; timeoutMs: number }[] = [];
    if (devLocalUrl) {
      candidates.push({ url: devLocalUrl, timeoutMs: DEV_AUDIO_TIMEOUT_MS });
    }
    if (remoteAllowed) {
      candidates.push({ url: remoteAudioUrl, timeoutMs: REMOTE_AUDIO_TIMEOUT_MS });
    }
    for (let i = 0; i < candidates.length; i++) {
      const candidate = candidates[i];
      const tempFile = new File(cacheDir, `${safeKey}.${i}.${Date.now()}.tmp`);
      const downloaded = await downloadAudioWithTimeout(
        candidate.url,
        tempFile,
        candidate.timeoutMs
      );
      if (downloaded) {
        try {
          if (cachedFile.exists) {
            cachedFile.delete();
          }
          downloaded.move(cachedFile);
          return cachedFile.uri;
        } catch {
          return downloaded.uri;
        }
      }
    }
    return remoteAllowed ? remoteAudioUrl : null;
  }

  return remoteAllowed ? remoteAudioUrl : null;
}
