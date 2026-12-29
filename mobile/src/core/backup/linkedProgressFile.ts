import { Platform } from "react-native";
import { progressBackupRepository } from "../db/repositories";
import {
  hasRestoredLearningProgress,
  LinkedProgressFile,
  serializeProgressBackup,
} from "./progressBackupModel";
import {
  createLinkedDocument,
  releaseLinkedDocument,
  writeLinkedDocument,
} from "./zaytoFilesModule";

const LINKED_FILE_NAME = "zayto-voortgang-automatisch.json";
const LINKED_FILE_MIME_TYPE = "application/json";

export type LinkProgressFileResult = "linked" | "cancelled" | "failed" | "empty" | "not_supported";

let changeListener: ((link: LinkedProgressFile | null) => void) | null = null;
let inFlight: Promise<void> | null = null;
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
    const isVerified = created.status === "saved";
    saveLink({
      uri: created.uri,
      name: created.name,
      signature: isVerified ? signature : null,
      writtenAtMs: isVerified ? nowMs : null,
      error: isVerified ? null : "unverified",
    });
    if (previousUri && previousUri !== created.uri) await releaseLinkedDocument(previousUri);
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
  if (!link) return;
  try {
    await releaseLinkedDocument(link.uri);
  } catch (err) {
    console.warn("Failed to release the linked progress file:", err);
  }
}

async function writeCurrentProgress(): Promise<void> {
  const link = progressBackupRepository.getLinkedProgressFile();
  if (!link) return;
  const signature = progressBackupRepository.getProgressStateSignature();
  if (link.error === null && link.signature === signature) return;
  const nowMs = Date.now();
  const payload = progressBackupRepository.exportProgressSnapshot(nowMs);
  // An empty database must never replace progress in the learner's own file.
  if (!hasRestoredLearningProgress(payload)) return;

  const result = await writeLinkedDocument(link.uri, serializeProgressBackup(payload));
  if (progressBackupRepository.getLinkedProgressFile()?.uri !== link.uri) return;
  saveLink(
    result === "saved"
      ? { ...link, signature, writtenAtMs: nowMs, error: null }
      : { ...link, signature: null, error: result }
  );
}

/**
 * Brings the linked file up to date when progress changed. Safe to call at every save point:
 * overlapping calls are coalesced, and the stored signature only changes after a verified
 * write, so an interrupted write is repeated at the next save point or app start.
 */
export function syncLinkedProgressFile(): Promise<void> {
  if (!isLinkedProgressFileSupported()) return Promise.resolve();
  if (inFlight) {
    rerunRequested = true;
    return inFlight;
  }
  inFlight = (async () => {
    // Yield first, so `inFlight` is set before any work can trigger another sync.
    await Promise.resolve();
    try {
      do {
        rerunRequested = false;
        await writeCurrentProgress();
      } while (rerunRequested);
    } catch (err) {
      console.warn("Failed to update the linked progress file:", err);
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}
