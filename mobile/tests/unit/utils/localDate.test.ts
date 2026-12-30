import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import ts from "typescript";
import { addLocalDays, getLocalMidnight, isSameLocalDay } from "../../../src/core/utils/localDate";

const at = (...parts: [number, number, number, number, number]) => new Date(...parts).getTime();

/** Jest cannot change its own time zone, so these cases run in a separate Node process. */
function evaluateInAmsterdam(expression: string): string {
  const source = fs.readFileSync(
    path.resolve(__dirname, "../../../src/core/utils/localDate.ts"),
    "utf8"
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  });
  const script = `${outputText}
    process.stdout.write(String(${expression}));`;
  const env = { ...process.env, TZ: "Europe/Amsterdam" };
  return execFileSync(process.execPath, ["-e", script], { env }).toString();
}

function isSameDayInAmsterdam(first: string, second: string): boolean {
  const call = `exports.isSameLocalDay(Date.parse("${first}"), Date.parse("${second}"))`;
  return evaluateInAmsterdam(call) === "true";
}

const toIsoInAmsterdam = (call: string) =>
  evaluateInAmsterdam(`new Date(exports.${call}).toISOString()`);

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

describe("getLocalMidnight", () => {
  test("gives the start of today or of a later day, also exactly at midnight", () => {
    const nextMidnight = at(2026, 11, 31, 0, 0);
    expect(getLocalMidnight(at(2026, 11, 30, 0, 0), 1)).toBe(nextMidnight);
    expect(getLocalMidnight(at(2026, 11, 30, 23, 59), 1)).toBe(nextMidnight);
    expect(getLocalMidnight(at(2026, 11, 30, 23, 59))).toBe(at(2026, 11, 30, 0, 0));
  });

  test("follows the local calendar on days of 23 and 25 hours", () => {
    expect(toIsoInAmsterdam('getLocalMidnight(Date.parse("2026-03-29T10:00:00Z"), 1)')).toBe(
      "2026-03-29T22:00:00.000Z"
    );
    expect(toIsoInAmsterdam('getLocalMidnight(Date.parse("2026-10-25T10:00:00Z"), 1)')).toBe(
      "2026-10-25T23:00:00.000Z"
    );
  });
});

describe("addLocalDays", () => {
  test("keeps the clock time across months", () => {
    expect(addLocalDays(at(2026, 0, 30, 20, 0), 3)).toBe(at(2026, 1, 2, 20, 0));
  });

  test("always lands on a later calendar day when the clock changes", () => {
    // 00:10 on a day of 25 hours: 24 hours later would still be the same day.
    expect(toIsoInAmsterdam('addLocalDays(Date.parse("2026-10-24T22:10:00Z"), 1)')).toBe(
      "2026-10-25T23:10:00.000Z"
    );
    // 23:30 before a day of 23 hours: 24 hours later would skip a whole day.
    expect(toIsoInAmsterdam('addLocalDays(Date.parse("2026-03-28T22:30:00Z"), 1)')).toBe(
      "2026-03-29T21:30:00.000Z"
    );
  });
});
