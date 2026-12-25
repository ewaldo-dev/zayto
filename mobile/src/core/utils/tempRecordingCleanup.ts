import { Directory, File, Paths } from "expo-file-system";
import { Platform } from "react-native";

const TEMP_RECORDING_DIR_NAMES = ["Audio", "ExpoAudio"] as const;
const URI_SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const FILE_SCHEME_RE = /^file:\/\//i;

function normalizeCanonicalPath(rawUri: string): string | null {
  const trimmed = rawUri.trim();
  if (!trimmed) return null;

  if (URI_SCHEME_RE.test(trimmed) && !FILE_SCHEME_RE.test(trimmed)) {
    return null;
  }

  const withoutScheme = trimmed.replace(FILE_SCHEME_RE, "");
  let decoded: string;
  try {
    decoded = decodeURIComponent(withoutScheme);
  } catch {
    return null;
  }

  const normalized = decoded.replace(/\\/g, "/").replace(/\/+/g, "/");
  if (normalized.split("/").includes("..")) {
    return null;
  }

  return normalized.replace(/^\/private\/var\//, "/var/");
}

function toFileUri(rawUri: string): string {
  return FILE_SCHEME_RE.test(rawUri) ? rawUri : `file://${rawUri}`;
}

function isTempRecordingFilename(name: string): boolean {
  const lower = name.toLowerCase();
  return lower.startsWith("recording-") || lower.endsWith(".m4a");
}

function getAllowedTempRecordingRoots(): string[] {
  const roots: string[] = [];
  for (const dirName of TEMP_RECORDING_DIR_NAMES) {
    const dir = new Directory(Paths.cache, dirName);
    const canonical = normalizeCanonicalPath(dir.uri);
    if (canonical) {
      roots.push(canonical.endsWith("/") ? canonical : `${canonical}/`);
    }
  }
  return roots;
}

function isAllowedTempRecordingUri(rawUri: string): boolean {
  const canonical = normalizeCanonicalPath(rawUri);
  if (!canonical) return false;

  const roots = getAllowedTempRecordingRoots();
  for (const root of roots) {
    if (!canonical.startsWith(root)) continue;
    const relative = canonical.slice(root.length);
    if (relative.length > 0 && !relative.includes("/") && isTempRecordingFilename(relative)) {
      return true;
    }
  }
  return false;
}

function extractEntryName(entry: { name?: string; uri: string }): string {
  if (typeof entry.name === "string" && entry.name.length > 0) {
    return entry.name;
  }
  const canonical = normalizeCanonicalPath(entry.uri);
  if (!canonical) return "";
  const parts = canonical.split("/");
  return parts[parts.length - 1] ?? "";
}

/**
 * Deletes a single temporary voice recording file if and only if it lives directly inside
 * the app's expo-audio cache folder (`Paths.cache/Audio` or `Paths.cache/ExpoAudio`) and
 * matches temporary recording naming conventions. Safe no-op on web or missing files.
 */
export function deleteTempRecordingFile(uri: string | null | undefined): void {
  if (Platform.OS === "web" || !uri) return;
  try {
    const trimmed = uri.trim();
    if (!trimmed || !isAllowedTempRecordingUri(trimmed)) return;
    const file = new File(toFileUri(trimmed));
    if (file.exists) {
      file.delete();
    }
  } catch {
    // Best-effort cleanup of transient local audio files.
  }
}

/**
 * Sweeps orphaned temporary voice recordings left behind in `Paths.cache/Audio` (Android)
 * or `Paths.cache/ExpoAudio` (iOS) after an app crash or OS force-kill.
 */
export function purgeOrphanedTempRecordings(): void {
  if (Platform.OS === "web") return;
  for (const dirName of TEMP_RECORDING_DIR_NAMES) {
    try {
      const dir = new Directory(Paths.cache, dirName);
      if (!dir.exists) continue;
      for (const entry of dir.list()) {
        try {
          if (!(entry instanceof File)) continue;
          const name = extractEntryName(entry);
          if (!isTempRecordingFilename(name)) continue;
          if (entry.exists) {
            entry.delete();
          }
        } catch {
          // Skip individual files that cannot be inspected or deleted.
        }
      }
    } catch {
      // Never block app startup if cache directory cleanup fails.
    }
  }
}
