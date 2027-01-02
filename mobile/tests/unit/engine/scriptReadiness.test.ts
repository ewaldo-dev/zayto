import { openBundledDbCopy } from "../../../scripts/device/presetSeedSql";
import { LEARNING_PATH } from "../../../src/engine/learningPathDefinition";
import { getLearningPath, setRenewedChaptersAvailable } from "../../../src/engine/learningPathMeta";
import { getScheduledRounds } from "../../../src/engine/scriptScheduleModel";
import { readSertoAccess } from "../../../src/engine/learningProgressReader";
import {
  FULL_SERTO_ACCESS,
  getLearnedLetters,
  isSertoOpen,
  resolveSertoAccess,
} from "../../../src/engine/scriptReadiness";
import {
  resolveScriptPhaseSummary,
  SCRIPT_LESSONS,
} from "../../../src/features/alphabet/engine/scriptCurriculum";
import { SCRIPT_ROUNDS } from "../../../src/features/alphabet/engine/scriptRounds";
import { BESIDE_PATH, useBesidePath } from "../../helpers/besidePath";

function phaseAfter(lessonCount: number, isSkipped = false) {
  const done = SCRIPT_LESSONS.slice(0, lessonCount).map((lesson) => [
    lesson.id,
    { status: "completed" as const, bestScore: 90 },
  ]);
  return resolveScriptPhaseSummary(Object.fromEntries(done), isSkipped);
}

const AFTER_3 = getLearnedLetters(phaseAfter(3));
const AFTER_5 = getLearnedLetters(phaseAfter(5));

// Opening the bundled database switches to its path; these tests choose their own.
beforeEach(() => setRenewedChaptersAvailable(false));
afterEach(() => jest.restoreAllMocks());

describe("isSertoOpen", () => {
  it.each([
    ["spaces and punctuation", "\u072b\u0720\u0721\u0710, \u0720\u0710? 12."],
    ["tatweel, joiner and syame", "\u071d\u0640\u071d\u0308\u200c\u0710"],
    ["vowel signs", "\u072b\u0720\u0733\u0721\u0710"],
    ["final Semkath", "\u0726\u0720\u071d\u0724"],
    ["a hard mark outside Fe", "\u0712\u0741\u0710"],
    ["a dot above outside Fe", "\u0721\u0307\u0710"],
  ])("opens plain letters with %s", (_name, text) => {
    expect(isSertoOpen(text, AFTER_3)).toBe(true);
  });

  it.each([
    ["soft, rukkakha", "\u072c\u0742"],
    ["soft, alphabet table sign", "\u072c\u073c"],
    ["soft, dot below", "\u072c\u0323"],
    ["p, qushshaya", "\u0726\u0741"],
    ["p, dot above", "\u0726\u0307"],
    ["p, vowel before the mark", "\u0726\u0733\u0741"],
    ["\u010d, vowel before the mark", "\u072b\u0730\u0330"],
    ["\u010d, mark before the vowel", "\u072b\u0330\u0730"],
    ["\u017e, vowel before the mark", "\u0719\u0737\u0330"],
    ["j", "\u0714"],
  ])("keeps %s closed until script lesson 5", (_name, text) => {
    const word = `\u0710${text}\u0710`;
    expect(isSertoOpen(word, AFTER_3)).toBe(false);
    expect(isSertoOpen(word, AFTER_5)).toBe(true);
  });

  it("does not carry a mark over a space or punctuation", () => {
    expect(isSertoOpen("\u0726 \u0741\u0710", AFTER_3)).toBe(true);
    expect(isSertoOpen("\u072b.\u0330\u0710", AFTER_3)).toBe(true);
  });

  it("reads the whole sentence, also after a comma", () => {
    expect(isSertoOpen("\u0720\u0710\u060c \u072c\u0742\u0710", AFTER_3)).toBe(false);
    expect(isSertoOpen("\u0720\u0710, \u072c\u0742\u0710", AFTER_3)).toBe(false);
  });

  it.each(["", "   ", "?! ...", "12", "\u0730", null, undefined])("keeps %p closed", (text) => {
    expect(isSertoOpen(text, AFTER_5)).toBe(false);
  });

  it("keeps a letter that no lesson teaches closed", () => {
    expect(isSertoOpen("\u0710\u072d", AFTER_5)).toBe(false);
  });

  it("knows every letter of the bundled words, sentences and paradigm forms", async () => {
    const db = await openBundledDbCopy();
    const closed: string[] = [];
    for (const table of ["words", "sentences", "paradigm_forms"]) {
      const [result] = db.exec(`SELECT surayt_serto FROM ${table} WHERE trim(surayt_serto) <> ''`);
      expect(result.values.length).toBeGreaterThan(500);
      for (const [text] of result.values) {
        if (!isSertoOpen(String(text), AFTER_5)) closed.push(`${table}: ${text}`);
      }
    }
    db.close();
    expect(closed).toEqual([]);
  });
});

describe("resolveSertoAccess", () => {
  it("never holds Serto back on the path that teaches the script first", () => {
    expect(getLearningPath()).toBe(LEARNING_PATH);
    expect(LEARNING_PATH).toMatchObject({ scriptTrack: "first", scriptSchedule: null });
    expect(readSertoAccess()).toBe(FULL_SERTO_ACCESS);
  });

  it("opens every letter after the script exam, or after skipping it", () => {
    const skipped = resolveSertoAccess("speak", phaseAfter(0, true));
    expect(skipped.isScriptExamPassed).toBe(true);
    expect(skipped.isOpen("\u072c\u0742")).toBe(true);
    const fresh = resolveSertoAccess("speak", phaseAfter(0));
    expect(fresh.isScriptExamPassed).toBe(false);
    expect(fresh.isOpen("\u0710")).toBe(false);
  });

  it("schedules every letter round once, in teaching order", () => {
    useBesidePath();
    const { scriptSchedule } = getLearningPath();
    expect(getLearningPath()).toBe(BESIDE_PATH);
    const scheduled = getScheduledRounds(scriptSchedule!);
    expect(scheduled.map(({ round }) => round)).toEqual(SCRIPT_ROUNDS);
    expect(scheduled.map(({ chapterOrder }) => chapterOrder)).toEqual([
      1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 4, 4, 5, 5, 5,
    ]);
  });
});
