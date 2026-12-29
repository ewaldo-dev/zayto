/**
 * Expo keeps one callback per system picker for the whole app: opening a second picker replaces
 * it, and the first request then never gets an answer. This lock is shared by all screens.
 */

/** Android can drop an answer when it closes the app screen, so an old lock never blocks forever. */
export const PICKER_LOCK_MAX_MS = 60 * 1000;

let current: { startedAtMs: number } | null = null;

/** Runs `openPicker` unless another picker is open; then it resolves to `whenBusy` at once. */
export async function withDocumentPicker<T>(
  whenBusy: T,
  openPicker: () => Promise<T>,
  nowMs: number = Date.now()
): Promise<T> {
  if (current !== null && nowMs - current.startedAtMs < PICKER_LOCK_MAX_MS) return whenBusy;
  const own = { startedAtMs: nowMs };
  current = own;
  try {
    return await openPicker();
  } finally {
    if (current === own) current = null;
  }
}
