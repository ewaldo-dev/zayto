import { drizzle } from "drizzle-orm/sql-js";
import { openBundledDbCopy } from "../../../scripts/device/presetSeedSql";
import { AlphabetRepository } from "../../../src/core/db/repositories/AlphabetRepository";
import * as schema from "../../../src/db/schema";
import { getLearnedLetters } from "../../../src/engine/scriptReadiness";
import {
  buildScriptLessonDeck,
  resolveScriptPhaseSummary,
  SCRIPT_LESSONS,
} from "../../../src/features/alphabet/engine/scriptCurriculum";
import {
  findScriptRound,
  SCRIPT_ROUNDS,
  type ScriptRoundDefinition,
} from "../../../src/features/alphabet/engine/scriptRounds";

const DONE = { status: "completed" as const, bestScore: 90 };
const [L1, L2, L3, L4, L5, L6] = SCRIPT_LESSONS.map((lesson) => lesson.id);

type Alphabet = {
  letters: ReturnType<AlphabetRepository["getAllLetters"]>;
  vowels: ReturnType<AlphabetRepository["getAllVowels"]>;
};
let alphabet: Alphabet;

beforeAll(async () => {
  const sqlDb = await openBundledDbCopy();
  const repository = new AlphabetRepository(drizzle(sqlDb, { schema }) as never);
  alphabet = { letters: repository.getAllLetters("syriac"), vowels: repository.getAllVowels() };
  sqlDb.close();
});

const after = (...keys: string[]) =>
  resolveScriptPhaseSummary({}, false, null, Object.fromEntries(keys.map((k) => [k, DONE])));

const build = (round: ScriptRoundDefinition, options = {}, source = alphabet) =>
  buildScriptLessonDeck(round.lessonId, source.letters, source.vowels, {
    round,
    rng: () => 0.4,
    ...options,
  })!;

const targetsOf = (round: ScriptRoundDefinition, source = alphabet) =>
  build(round, {}, source).introCards.map((card) => card.id);

describe("the 17 letter rounds", () => {
  it("are pinned", () => {
    const table = SCRIPT_ROUNDS.map(({ lessonId, number, orders, vowelIds }) => [
      lessonId,
      number,
      orders.length > 0 ? orders : vowelIds,
    ]);
    expect(table).toEqual([
      [L1, 1, [1, 2, 4]],
      [L1, 2, [7, 9]],
      [L1, 3, [10, 11]],
      [L2, 1, [13, 14, 15]],
      [L2, 2, [16, 18, 19]],
      [L2, 3, [20, 21]],
      [L3, 1, [22, 23, 25]],
      [L3, 2, [26, 27]],
      [L3, 3, [28, 30]],
      [L4, 1, [1, 7, 10]],
      [L4, 2, [2, 16, 18, 19]],
      [L5, 1, [3, 5, 6]],
      [L5, 2, [8, 12, 17]],
      [L5, 3, [24, 29, 31]],
      [L6, 1, ["vowel_surayt_06", "vowel_surayt_07", "vowel_surayt_08"]],
      [L6, 2, ["vowel_surayt_09", "vowel_surayt_10"]],
      [L6, 3, ["vowel_letter_11", "vowel_letter_12"]],
    ]);
  });

  it("teach together what the six lessons teach, and every sign is in the database", () => {
    for (const lesson of SCRIPT_LESSONS) {
      const orders = SCRIPT_ROUNDS.filter((r) => r.lessonId === lesson.id).flatMap((r) => r.orders);
      expect([...orders].sort((a, b) => a - b)).toEqual(
        [...lesson.targetOrderSyriac].sort((a, b) => a - b)
      );
    }
    const vowels = alphabet.vowels.filter((v) => v.system === "surayt").map((v) => v.id);
    expect(SCRIPT_ROUNDS.flatMap((r) => r.vowelIds)).toEqual(vowels);
    const known = new Set(alphabet.letters.map((l) => l.orderSyriac));
    expect(SCRIPT_ROUNDS.flatMap((r) => r.orders).every((order) => known.has(order))).toBe(true);
  });

  it("do not change when the database returns another order", () => {
    const reversed = {
      letters: [...alphabet.letters].reverse(),
      vowels: [...alphabet.vowels].reverse(),
    };
    for (const round of SCRIPT_ROUNDS) {
      expect(targetsOf(round, reversed)).toEqual(targetsOf(round));
    }
  });

  it.each([
    ["with sound and writing", {}],
    ["silent", { silentMode: true }],
    ["without writing", { writingMuted: true }],
    ["silent without writing", { silentMode: true, writingMuted: true }],
  ])("ask at least 6 questions, %s", (_name, options) => {
    for (const round of SCRIPT_ROUNDS) {
      const deck = build(round, options);
      expect([round.key, deck.introCards.length]).toEqual([
        round.key,
        round.orders.length + round.vowelIds.length,
      ]);
      expect(deck.totalQuizQuestions).toBeGreaterThanOrEqual(6);
      expect(deck.totalQuizQuestions).toBe(
        deck.steps.filter((s) => s.kind === "quiz" || s.kind === "write").length
      );
      const ids = deck.steps.flatMap((s) =>
        s.kind === "quiz" ? [s.question.id] : s.kind === "write" ? [s.prompt.id] : []
      );
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("ask only signs of this round and of earlier rounds in the first three lessons", () => {
    const orderById = new Map(alphabet.letters.map((l) => [l.id, l.orderSyriac]));
    const taught = new Set<number>();
    for (const round of SCRIPT_ROUNDS.slice(0, 9)) {
      round.orders.forEach((order) => taught.add(order));
      for (const question of build(round).questions) {
        for (const option of question.options) {
          expect(taught).toContain(orderById.get(option.id));
        }
      }
    }
  });
});

describe("progress per round", () => {
  it("opens the letters of a round that was passed, without the rest of its lesson", () => {
    expect([...getLearnedLetters(after(`${L1}_1`))]).toEqual([1, 2, 4]);
  });

  it("does not count joining letters as learned", () => {
    expect(getLearnedLetters(after(`${L4}_1`, `${L4}_2`)).size).toBe(0);
  });

  it("counts every round of a lesson that was passed before", () => {
    const phase = resolveScriptPhaseSummary({ [L1]: DONE }, false);
    expect([...getLearnedLetters(phase)]).toEqual([1, 2, 4, 7, 9, 10, 11]);
    expect(phase.lessons[0].passedRoundNumbers).toEqual([1, 2, 3]);
    expect(phase.nextRound?.key).toBe(`${L2}_1`);
  });

  it("names the first round that is left, in any order of passing", () => {
    expect(after().nextRound?.key).toBe(`${L1}_1`);
    expect(after(`${L1}_2`).nextRound?.key).toBe(`${L1}_1`);
    expect(after(`${L1}_1`, `${L1}_2`).nextRound?.key).toBe(`${L1}_3`);
  });

  it("finds a round by lesson and number", () => {
    expect(findScriptRound(L5, 3)?.orders).toEqual([24, 29, 31]);
    expect(findScriptRound(L4, 3)).toBeNull();
    expect(findScriptRound("unknown", 1)).toBeNull();
  });
});
