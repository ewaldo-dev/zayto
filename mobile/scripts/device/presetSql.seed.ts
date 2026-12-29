import fs from "node:fs";
import path from "node:path";
import { buildPresetSeed } from "./presetSeedSql";

/**
 * Generator, not a test: Jest only supplies TypeScript, path aliases, and native module mocks.
 * Started by `device-test.mjs` through `jest.seed.config.js`, never by a regular `npx jest`.
 */
test("writes the emulator seeds", async () => {
  const presets = (process.env.ZAYTO_SEED_PRESETS ?? "").split(",");
  const outDir = process.env.ZAYTO_SEED_DIR;
  if (!outDir) throw new Error("ZAYTO_SEED_DIR is not set.");

  fs.mkdirSync(outDir, { recursive: true });
  for (const preset of presets) {
    const { sql, totalXp } = await buildPresetSeed(preset);
    fs.writeFileSync(path.join(outDir, `${preset}.sql`), sql, "utf8");
    fs.writeFileSync(path.join(outDir, `${preset}.json`), JSON.stringify({ totalXp }), "utf8");
  }
});
