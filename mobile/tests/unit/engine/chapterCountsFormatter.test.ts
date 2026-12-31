import { formatChapterCountsNl } from "../../../src/engine/chapterCountsFormatter";

describe("formatChapterCountsNl", () => {
  test.each([
    [31, 13, 1, "31 gehaald, 13 overgeslagen, 1 bezig"],
    [1, 3, 0, "1 gehaald, 3 overgeslagen"],
    [0, 4, 0, "4 overgeslagen"],
    [3, 0, 1, "3 gehaald, 1 bezig"],
  ])("%i passed, %i skipped, %i resumed", (passed, skipped, resumed, expected) => {
    const counts = {
      passedChapters: passed,
      skippedChapters: skipped,
      resumedChapters: resumed,
    };
    expect(formatChapterCountsNl(counts)).toBe(expected);
  });

  test("returns null while no chapter was ever skipped", () => {
    const counts = { passedChapters: 4, skippedChapters: 0, resumedChapters: 0 };
    expect(formatChapterCountsNl(counts)).toBeNull();
  });
});
