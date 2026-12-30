import { File } from "expo-file-system";

/** SQLite messages that mean the file itself is damaged, so retrying can never help. */
const DAMAGE_MESSAGES =
  /file is not a database|database disk image is malformed|malformed database/i;
/** The database file comes last: a new database must never meet the journals of the old one. */
const FILE_SUFFIXES = ["-wal", "-shm", "-journal", ""] as const;

export function isDamagedDatabaseError(error: unknown): boolean {
  return DAMAGE_MESSAGES.test(error instanceof Error ? error.message : String(error));
}

/**
 * Renames a damaged database and its journals, so that the bundled one can take its place. Nothing
 * is deleted, and an earlier copy is never replaced.
 */
export function setDamagedDatabaseAside(directory: string, dbName: string): void {
  const uri = directory.startsWith("file://") ? directory : `file://${directory}`;
  const stem = dbName.replace(/\.db$/, "");
  const asideName = (stamp: number, suffix: string) => `${stem}-damaged-${stamp}.db${suffix}`;

  let stamp = Date.now();
  while (FILE_SUFFIXES.some((suffix) => new File(uri, asideName(stamp, suffix)).exists)) {
    stamp += 1;
  }
  for (const suffix of FILE_SUFFIXES) {
    const source = new File(uri, `${dbName}${suffix}`);
    if (source.exists) source.moveSync(new File(uri, asideName(stamp, suffix)));
  }
}
