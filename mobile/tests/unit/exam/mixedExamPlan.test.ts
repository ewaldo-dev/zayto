import type { WordRow } from "../../../src/db/schema";
import { planMixedExam } from "../../../src/features/exam/engine/mixedExamPlan";

interface Kind {
  open?: boolean;
  audio?: boolean;
}
const word = (id: string, { open = false, audio = true }: Kind = {}) =>
  ({
    id,
    suraytSerto: open ? "open" : "closed",
    audioUrl: audio ? `${id}.mp3` : null,
    audioAltUrl: null,
  }) as WordRow;
const words = (count: number, prefix: string, kind: Kind = {}) =>
  Array.from({ length: count }, (_, i) => word(`${prefix}${i}`, kind));
const isOpen = (serto: string | null | undefined) => serto === "open";

const CHAPTER = { total: 12, reading: 5, listening: 3 };
const PHASE = { total: 24, reading: 8, listening: 8 };

function plan(pool: WordRow[], counts = CHAPTER, extra = {}) {
  const selected = pool.slice(0, counts.total);
  const result = planMixedExam({ selected, pool, isOpen, counts, ...extra });
  const count = (...types: string[]) =>
    result.questions.filter(({ type }) => types.includes(type)).length;
  return {
    ...result,
    reading: count("serto_only_to_nl"),
    listening: count("audio_only"),
    production: count("nl_to_surayt_type", "serto_tile_build"),
  };
}

test("a chapter with enough readable words asks five, three, and four", () => {
  const result = plan([...words(6, "a", { open: true }), ...words(14, "b")]);
  expect(result).toMatchObject({ mode: "mixed", reading: 5, listening: 3, production: 4 });
  expect(new Set(result.questions.map((q) => q.word.id)).size).toBe(12);
});

test("readable words come in from outside the selection, and only they are read", () => {
  const result = plan([...words(12, "b"), ...words(6, "a", { open: true })]);
  expect(result).toMatchObject({ mode: "mixed", reading: 5, listening: 3, production: 4 });
  for (const { type, word: asked } of result.questions) {
    if (type === "serto_only_to_nl" || type === "serto_tile_build") {
      expect(isOpen(asked.suraytSerto)).toBe(true);
    }
  }
});

test("under six readable words at most three are read, and they have no minimum", () => {
  const five = plan([...words(5, "a", { open: true }), ...words(14, "b")]);
  expect(five).toMatchObject({ mode: "mixed_few", reading: 3, listening: 4, production: 5 });
  expect(five.questions.some(({ type }) => type === "serto_tile_build")).toBe(false);
  expect(plan([...words(1, "a", { open: true }), ...words(14, "b")])).toMatchObject({
    mode: "mixed_few",
    reading: 1,
    listening: 5,
    production: 6,
  });
});

test("without readable words half is listening and half is typed", () => {
  expect(plan(words(20, "b"))).toMatchObject({
    mode: "latin",
    reading: 0,
    listening: 6,
    production: 6,
  });
});

test("a word without a recording is never asked by ear: the slot moves to production", () => {
  const silent = plan([
    ...words(6, "a", { open: true, audio: false }),
    ...words(14, "b", { audio: false }),
  ]);
  expect(silent).toMatchObject({ reading: 5, listening: 0, production: 7 });
  const few = plan([...words(6, "a", { open: true }), ...words(14, "b", { audio: false })]);
  expect(few.listening + few.production).toBe(7);
  for (const { type, word: asked } of few.questions) {
    if (type === "audio_only") expect(asked.audioUrl).toBeTruthy();
  }
});

test("a phase exam counts its dialogues and loose letters in their own part", () => {
  const pool = [...words(12, "a", { open: true }), ...words(40, "b")];
  const result = plan(pool, PHASE, { dialogueCount: 2, letterCount: 2 });
  expect(result).toMatchObject({ mode: "mixed", reading: 6, listening: 6, production: 8 });
  expect(result.letterCount).toBe(2);
  const few = plan(words(40, "b"), PHASE, { dialogueCount: 2, letterCount: 2 });
  expect(few).toMatchObject({ mode: "latin", letterCount: 0, listening: 10, production: 12 });
});

test("after the script exam with the goal to read and write production is built in Serto", () => {
  const pool = words(20, "a", { open: true });
  const result = plan(pool, CHAPTER, { buildsInSerto: true });
  expect(result.mode).toBe("serto_build");
  expect(result).toMatchObject({ reading: 5, listening: 3, production: 4 });
  expect(result.questions.some(({ type }) => type === "nl_to_surayt_type")).toBe(false);
});
