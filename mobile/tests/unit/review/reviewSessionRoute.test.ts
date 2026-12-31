import {
  buildMissedWordsHref,
  limitMissedWords,
  parseMissedWordIds,
  parseReviewSessionMode,
} from "../../../src/features/review/model/reviewSessionRoute";

const ids = (count: number) => Array.from({ length: count }, (_, i) => `w_${i}`);

describe("route of a mistakes round", () => {
  test("carries the exact words and where the learner came from", () => {
    expect(buildMissedWordsHref(["w_1", "w_2"], "lesson")).toEqual({
      pathname: "/review-session",
      params: { mode: "missed", words: "w_1,w_2", from: "lesson" },
    });
    expect(buildMissedWordsHref(["w_1"]).params).toEqual({ mode: "missed", words: "w_1" });
  });

  test.each([
    ["due", "due"],
    ["early", "early"],
    ["struggle", "struggle"],
    ["missed", "missed"],
    ["other", "due"],
    [undefined, "due"],
  ])("reads the mode %p as %s", (param, mode) => {
    expect(parseReviewSessionMode(param)).toBe(mode);
  });

  test("reads back what it wrote", () => {
    const { words } = buildMissedWordsHref(ids(3)).params;
    expect(parseMissedWordIds(words)).toEqual(ids(3));
  });

  test("holds every word once and at most ten", () => {
    expect(limitMissedWords(["w_1", "w_2", "w_1"])).toEqual(["w_1", "w_2"]);
    expect(limitMissedWords(ids(12))).toEqual(ids(10));
    expect(parseMissedWordIds(buildMissedWordsHref(ids(12)).params.words)).toEqual(ids(10));
    expect(parseMissedWordIds(ids(12).join(","))).toEqual(ids(10));
  });

  test.each([undefined, "", " , "])("no words in the link (%p) means a normal round", (param) => {
    expect(parseMissedWordIds(param)).toEqual([]);
  });
});
