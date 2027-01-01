import Constants from "expo-constants";
import type { RawSqliteDb } from "./clientSchemaBootstrap";

/** Device state, not learner progress: it is not on the backup allowlist. */
export const CONTENT_SYNC_FAILED_META_KEY = "content_sync_failed";
export const CONTENT_SYNC_RETRY_DELAY_MS = 24 * 60 * 60 * 1000;

/** An app update can bring the fix, so a failure only counts for the app that had it. */
function readAppVersion(): string {
  const { version, ios, android } = Constants.expoConfig ?? {};
  return [version, ios?.buildNumber, android?.versionCode].filter(Boolean).join("+");
}

interface StoredSyncFailure {
  appVersion: string;
  version: number;
  atMs: number;
}

/**
 * True while this app failed to update to this version less than a day ago, so the seed database
 * is not copied again on every start. A newer version or app, or a clock that was set back,
 * retries at once.
 */
export function isContentSyncBackedOff(
  db: Pick<RawSqliteDb, "getFirstSync">,
  toVersion: number,
  nowMs = Date.now()
): boolean {
  try {
    const row = db.getFirstSync<{ value: string }>(
      "SELECT value FROM app_meta WHERE key = ?",
      [CONTENT_SYNC_FAILED_META_KEY]
    );
    if (!row) return false;
    const { appVersion, version, atMs } = JSON.parse(row.value) as Partial<StoredSyncFailure>;
    const ageMs = nowMs - Number(atMs);
    const isSameUpdate = version === toVersion && appVersion === readAppVersion();
    return isSameUpdate && ageMs >= 0 && ageMs < CONTENT_SYNC_RETRY_DELAY_MS;
  } catch {
    return false;
  }
}

/** Best effort: when even this row does not fit, the next start simply tries again. */
export function rememberContentSyncFailure(
  db: Pick<RawSqliteDb, "runSync">,
  toVersion: number,
  nowMs = Date.now()
): void {
  const value = JSON.stringify({
    appVersion: readAppVersion(),
    version: toVersion,
    atMs: nowMs,
  } satisfies StoredSyncFailure);
  try {
    db.runSync(
      `INSERT INTO app_meta (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [CONTENT_SYNC_FAILED_META_KEY, value]
    );
  } catch (err) {
    console.warn("Failed to remember the failed content update:", err);
  }
}

export function forgetContentSyncFailure(db: Pick<RawSqliteDb, "runSync">): void {
  try {
    db.runSync("DELETE FROM app_meta WHERE key = ?", [CONTENT_SYNC_FAILED_META_KEY]);
  } catch (err) {
    console.warn("Failed to clear the failed content update:", err);
  }
}
