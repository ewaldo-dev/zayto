import { Directory, File, Paths } from "expo-file-system";
import { Platform } from "react-native";

const FEEDBACK_DIR_NAME = "feedback";
const SAFE_ID_RE = /^[A-Za-z0-9_-]{4,64}$/;

function ensureFeedbackDirectory(): Directory {
  const dir = new Directory(Paths.document, FEEDBACK_DIR_NAME);
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

function normalizeFileUri(rawUri: string): string {
  const trimmed = rawUri.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("file://") || trimmed.startsWith("content://")) {
    return trimmed;
  }
  return `file://${trimmed}`;
}

/**
 * Persists a temporary captured JPEG file into the app's document/feedback folder
 * so it survives app restarts while offline.
 */
export function persistFeedbackScreenshot(tempUri: string, feedbackId: string): string | null {
  if (Platform.OS === "web" || !tempUri || !SAFE_ID_RE.test(feedbackId)) {
    return null;
  }
  try {
    const dir = ensureFeedbackDirectory();
    const target = new File(dir, `${feedbackId}.jpg`);
    if (target.exists) {
      target.delete();
    }
    const source = new File(normalizeFileUri(tempUri));
    source.copy(target);
    try {
      if (source.exists) source.delete();
    } catch {
      // Best-effort cleanup of temp file
    }
    return target.uri;
  } catch (err) {
    console.warn("Failed to persist feedback screenshot:", err);
    return null;
  }
}

/**
 * Reads a persisted screenshot file as raw bytes for Sentry attachment upload.
 */
export async function readFeedbackScreenshotBytes(uri: string | null): Promise<Uint8Array | null> {
  if (Platform.OS === "web" || !uri) return null;
  try {
    const file = new File(normalizeFileUri(uri));
    if (!file.exists) return null;
    return await file.bytes();
  } catch (err) {
    console.warn("Failed to read persisted feedback screenshot:", err);
    return null;
  }
}

/**
 * Deletes a persisted or temporary screenshot file safely.
 */
export function deleteFeedbackScreenshot(uri: string | null): void {
  if (Platform.OS === "web" || !uri) return;
  try {
    const file = new File(normalizeFileUri(uri));
    if (file.exists) {
      file.delete();
    }
  } catch {
    // Best-effort cleanup
  }
}
