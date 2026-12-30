import fs from "node:fs";
import path from "node:path";
import { buildPresetSeed, type SeedPractice } from "./presetSeedSql";

/** One seed file; `nowMs` is the moment on the emulator clock at which the preset was reached. */
interface SeedSpec {
  name: string;
  preset: string;
  nowMs?: number;
  practice?: SeedPractice;
}

/**
 * Generator, not a test: Jest only supplies TypeScript, path aliases, and native module mocks.
 * Started by `device-test.mjs` through `jest.seed.config.js`, never by a regular `npx jest`.
 */
test("writes the emulator seeds", async () => {
  const specs = JSON.parse(process.env.ZAYTO_SEED_SPECS ?? "[]") as SeedSpec[];
  const outDir = process.env.ZAYTO_SEED_DIR;
  if (!outDir) throw new Error("ZAYTO_SEED_DIR is not set.");

  fs.mkdirSync(outDir, { recursive: true });
  for (const { name, preset, nowMs, practice } of specs) {
    const now = nowMs === undefined ? new Date() : new Date(nowMs);
    const { sql, totalXp } = await buildPresetSeed(preset, now, practice);
    fs.writeFileSync(path.join(outDir, `${name}.sql`), sql, "utf8");
    fs.writeFileSync(path.join(outDir, `${name}.json`), JSON.stringify({ totalXp }), "utf8");
  }
});
