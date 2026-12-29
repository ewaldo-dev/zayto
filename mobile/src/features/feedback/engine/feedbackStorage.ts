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

export interface PersistedScreenshotResult {
  uri: string;
  bytes: Uint8Array;
}

/**
 * Persists a temporary captured JPEG file into the app's document/feedback folder
 * and returns both the saved URI and raw bytes so immediate online uploads avoid
 * re-reading the file from disk. The caller deletes the temporary file once the report is
 * safely queued, so a failed save can be retried with the same screenshot.
 * Uses byte read/write instead of File.copy() to avoid Android Scoped Storage rejections.
 */
export async function persistFeedbackScreenshotWithBytes(
  tempUri: string,
  feedbackId: string
): Promise<PersistedScreenshotResult | null> {
  if (Platform.OS === "web" || !tempUri || !SAFE_ID_RE.test(feedbackId)) {
    return null;
  }
  try {
    const dir = ensureFeedbackDirectory();
    const source = new File(normalizeFileUri(tempUri));
    const bytes = await source.bytes();
    const target = new File(dir, `${feedbackId}.jpg`);
    target.create({ overwrite: true });
    await target.write(bytes);
    return { uri: target.uri, bytes };
  } catch (err) {
    console.warn("Failed to persist feedback screenshot:", err);
    return null;
  }
}

/**
 * Persists a temporary captured JPEG file into the app's document/feedback folder
 * so it survives app restarts while offline.
 */
export async function persistFeedbackScreenshot(
  tempUri: string,
  feedbackId: string
): Promise<string | null> {
  const result = await persistFeedbackScreenshotWithBytes(tempUri, feedbackId);
  return result ? result.uri : null;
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
