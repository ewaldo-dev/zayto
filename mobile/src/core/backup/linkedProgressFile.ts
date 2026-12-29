import { Platform } from "react-native";
import { progressBackupRepository } from "../db/repositories";
import {
  hasRestoredLearningProgress,
  LinkedProgressFile,
  serializeProgressBackup,
} from "./progressBackupModel";
import type { ProgressSyncPass } from "./progressBackupService";
import {
  createLinkedDocument,
  releaseLinkedDocument,
  writeLinkedDocument,
} from "./zaytoFilesModule";

const LINKED_FILE_NAME = "zayto-voortgang-automatisch.json";
const LINKED_FILE_MIME_TYPE = "application/json";

export type LinkProgressFileResult = "linked" | "cancelled" | "failed" | "empty" | "not_supported";

/** Pause between automatic attempts while the file cannot be reached. */
export const NO_ACCESS_RETRY_MS = 15 * 60 * 1000;

let lastNoAccessAtMs: number | null = null;
let changeListener: ((link: LinkedProgressFile | null) => void) | null = null;
let isSyncing = false;
let inFlight: Promise<void> = Promise.resolve();
let rerunRequested = false;

/** Android only: iOS offers no lasting write access to a picked file through Expo. */
export function isLinkedProgressFileSupported(): boolean {
  return Platform.OS === "android";
}

/** Registers the listener that mirrors the linked file status into the UI. */
export function setLinkedFileListener(
  listener: ((link: LinkedProgressFile | null) => void) | null
): void {
  changeListener = listener;
}

function saveLink(link: LinkedProgressFile | null): void {
  progressBackupRepository.setLinkedProgressFile(link);
  changeListener?.(link);
}

/**
 * Gives up write access to a file that is no longer linked. Waits for a write that is still
 * running, because that may have to put the earlier content back. Never throws: the link itself
 * is already gone, so a failure here must not turn a completed action into an error.
 */
export async function releaseUnlinkedFile(uri: string): Promise<void> {
  try {
    await inFlight;
    if (progressBackupRepository.getLinkedProgressFile()?.uri === uri) return;
    await releaseLinkedDocument(uri);
  } catch (err) {
    console.warn("Failed to release the linked progress file:", err);
  }
}

/** Lets the learner choose a place once and keeps write access to the created file. */
export async function linkProgressFile(
  nowMs: number = Date.now()
): Promise<LinkProgressFileResult> {
  try {
    const payload = progressBackupRepository.exportProgressSnapshot(nowMs);
    if (!hasRestoredLearningProgress(payload)) return "empty";
    const signature = progressBackupRepository.getProgressStateSignature();
    const previousUri = progressBackupRepository.getLinkedProgressFile()?.uri;
    const created = await createLinkedDocument(
      LINKED_FILE_NAME,
      LINKED_FILE_MIME_TYPE,
      serializeProgressBackup(payload)
    );
    if (created.status !== "saved" && created.status !== "unverified") return created.status;
    lastNoAccessAtMs = null;
    const isVerified = created.status === "saved";
    saveLink({
      uri: created.uri,
      name: created.name,
      signature: isVerified ? signature : null,
      writtenAtMs: isVerified ? nowMs : null,
      error: isVerified ? null : "unverified",
    });
    if (previousUri && previousUri !== created.uri) void releaseUnlinkedFile(previousUri);
    return "linked";
  } catch (err) {
    console.warn("Failed to link a progress file:", err);
    return "failed";
  }
}

/** Stops updating the file. The file itself belongs to the learner and is never deleted. */
export async function unlinkProgressFile(): Promise<void> {
  const link = progressBackupRepository.getLinkedProgressFile();
  saveLink(null);
  if (link) void releaseUnlinkedFile(link.uri);
}

async function writeCurrentProgress(
  pass: ProgressSyncPass | null,
  isSavePoint: boolean
): Promise<void> {
  const link = progressBackupRepository.getLinkedProgressFile();
  if (!link) return;
  const nowMs = Date.now();
  if (
    isSavePoint &&
    link.error === "no_access" &&
    lastNoAccessAtMs !== null &&
    nowMs - lastNoAccessAtMs < NO_ACCESS_RETRY_MS
  ) {
    return;
  }
  const signature = pass?.signature ?? progressBackupRepository.getProgressStateSignature();
  if (link.error === null && link.signature === signature) return;
  const payload = pass?.payload ?? progressBackupRepository.exportProgressSnapshot(nowMs);
  // An empty database must never replace progress in the learner's own file.
  if (!hasRestoredLearningProgress(payload)) return;

  const result = await writeLinkedDocument(
    link.uri,
    pass?.json ?? serializeProgressBackup(payload)
  );
  if (progressBackupRepository.getLinkedProgressFile()?.uri !== link.uri) return;
  lastNoAccessAtMs = result === "no_access" ? Date.now() : null;
  saveLink(
    result === "saved"
      ? { ...link, signature, writtenAtMs: nowMs, error: null }
      : { ...link, signature: null, error: result }
  );
}

async function runLinkedSync(pass: ProgressSyncPass | null, isSavePoint: boolean): Promise<void> {
  try {
    let current = pass;
    do {
      rerunRequested = false;
      await writeCurrentProgress(current, isSavePoint);
      // Progress may have changed while writing, so a repeat always reads it again.
      current = null;
    } while (rerunRequested);
  } catch (err) {
    console.warn("Failed to update the linked progress file:", err);
  } finally {
    isSyncing = false;
  }
}

/**
 * Brings the linked file up to date when progress changed. Safe to call at every save point:
 * overlapping calls are coalesced, and the stored signature only changes after a verified
 * write, so an interrupted write is repeated at the next save point or app start.
 *
 * `pass` is what the automatic copy just computed. It is used before this function returns,
 * so it can never be older than the database. Save points always hand it over (`null` when the
 * automatic copy is off); only they pause after lost access. App start and "Probeer opnieuw"
 * leave it out and always try right away.
 */
export function syncLinkedProgressFile(pass?: ProgressSyncPass | null): Promise<void> {
  if (!isLinkedProgressFileSupported()) return Promise.resolve();
  if (isSyncing) {
    rerunRequested = true;
    return inFlight;
  }
  isSyncing = true;
  inFlight = runLinkedSync(pass ?? null, pass !== undefined);
  return inFlight;
}
