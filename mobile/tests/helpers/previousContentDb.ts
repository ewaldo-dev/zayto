import fs from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import type { Database } from "sql.js";
import { openBundledDbCopy } from "../../scripts/device/presetSeedSql";

const PREVIOUS_DB_PATH = path.resolve(__dirname, "../fixtures/surayt-v37.db.gz");

/** The bundled database of version 37: the last one with the path of 45 chapters. */
export function openPreviousContentDb(): Promise<Database> {
  return openBundledDbCopy(gunzipSync(fs.readFileSync(PREVIOUS_DB_PATH)));
}
