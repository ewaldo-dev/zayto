import fs from "node:fs";
import path from "node:path";
import { buildPresetSeed } from "./presetSeedSql";

/**
 * Generator, not a test: Jest only supplies TypeScript, path aliases, and native module mocks.
 * Started by `device-test.mjs` through `jest.seed.config.js`, never by a regular `npx jest`.
 */
test("writes the emulator seed", async () => {
  const preset = process.env.ZAYTO_SEED_PRESET ?? "";
  const outDir = process.env.ZAYTO_SEED_DIR;
  if (!outDir) throw new Error("ZAYTO_SEED_DIR is not set.");

  const seed = await buildPresetSeed(preset);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, `${preset}.sql`), seed.sql, "utf8");
  fs.writeFileSync(
    path.join(outDir, `${preset}.json`),
    JSON.stringify({ totalXp: seed.totalXp }),
    "utf8"
  );
});
