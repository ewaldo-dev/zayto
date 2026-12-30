import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import ts from "typescript";
import { isSameLocalDay } from "../../../src/core/utils/localDate";

const at = (...parts: [number, number, number, number, number]) => new Date(...parts).getTime();

/** Jest cannot change its own time zone, so these cases run in a separate Node process. */
function isSameDayInAmsterdam(first: string, second: string): boolean {
  const source = fs.readFileSync(
    path.resolve(__dirname, "../../../src/core/utils/localDate.ts"),
    "utf8"
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  });
  const script = `${outputText}
    process.stdout.write(String(exports.isSameLocalDay(Date.parse("${first}"), Date.parse("${second}"))));`;
  const env = { ...process.env, TZ: "Europe/Amsterdam" };
  return execFileSync(process.execPath, ["-e", script], { env }).toString() === "true";
}

describe("isSameLocalDay", () => {
  test("splits at local midnight", () => {
    expect(isSameLocalDay(at(2026, 11, 30, 0, 0), at(2026, 11, 30, 23, 59))).toBe(true);
    expect(isSameLocalDay(at(2026, 11, 30, 23, 50), at(2026, 11, 31, 0, 10))).toBe(false);
    expect(isSameLocalDay(at(2025, 11, 30, 12, 0), at(2026, 11, 30, 12, 0))).toBe(false);
  });

  test("follows the local calendar on days of 23 and 25 hours", () => {
    // 29 March 2026: 00:30 CET to 23:30 CEST is one day, although only 22 hours apart.
    expect(isSameDayInAmsterdam("2026-03-28T23:30:00Z", "2026-03-29T21:30:00Z")).toBe(true);
    expect(isSameDayInAmsterdam("2026-03-29T21:30:00Z", "2026-03-29T22:30:00Z")).toBe(false);
    // 25 October 2026: 00:10 CEST to 23:50 CET is one day of almost 25 hours.
    expect(isSameDayInAmsterdam("2026-10-24T22:10:00Z", "2026-10-25T22:50:00Z")).toBe(true);
    expect(isSameDayInAmsterdam("2026-10-24T21:50:00Z", "2026-10-24T22:10:00Z")).toBe(false);
  });
});
