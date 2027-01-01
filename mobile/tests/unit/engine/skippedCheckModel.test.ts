import {
  applyCheckAnswer,
  EMPTY_SKIPPED_CHECK_STATE,
  findRecommendedLessonIds,
  parseSkippedCheckState,
  selectSkippedCheckWords,
  SkippedCheckCandidate,
  SkippedCheckState,
} from "../../../src/engine/skippedCheckModel";

const candidate = (
  wordId: string,
  lessonId: string,
  lessonOrder: number,
  priorityTier = 2
): SkippedCheckCandidate => ({ wordId, lessonId, lessonOrder, priorityTier });

const answer = (
  state: SkippedCheckState,
  wordId: string,
  isCorrect: boolean,
  todayIso = "2027-01-01",
  lessonId = "l1"
) => applyCheckAnswer(state, { wordId, lessonId, isCorrect, todayIso });

const picked = (words: SkippedCheckCandidate[], state = EMPTY_SKIPPED_CHECK_STATE) =>
  selectSkippedCheckWords(words, state, "2027-01-02").map((w) => w.wordId);

describe("selectSkippedCheckWords", () => {
  test("takes at most two, core words first and then in path order", () => {
    const words = [
      candidate("b", "l2", 2),
      candidate("c", "l3", 3, 1),
      candidate("a", "l1", 1),
      candidate("d", "l1", 1),
    ];
    expect(picked(words)).toEqual(["c", "a"]);
  });

  test("asks a pending word again from the next local day, before new words", () => {
    const state = answer(EMPTY_SKIPPED_CHECK_STATE, "b", true, "2027-01-01").state;
    const words = [candidate("a", "l1", 1, 1), candidate("b", "l2", 2)];

    expect(selectSkippedCheckWords(words, state, "2027-01-01").map((w) => w.wordId)).toEqual(["a"]);
    expect(selectSkippedCheckWords(words, state, "2027-01-02")).toMatchObject([
      { wordId: "b", isConfirmation: true },
      { wordId: "a", isConfirmation: false },
    ]);
  });

  test("looks further in the chapter with the most mistakes", () => {
    const state = answer(EMPTY_SKIPPED_CHECK_STATE, "x", false, "2027-01-01", "l2").state;
    expect(picked([candidate("a", "l1", 1), candidate("b", "l2", 2)], state)).toEqual(["b", "a"]);
  });
});

describe("applyCheckAnswer", () => {
  test("keeps a first correct answer off the card until a second one", () => {
    const first = answer(EMPTY_SKIPPED_CHECK_STATE, "a", true);
    expect(first.shouldBook).toBe(false);
    expect(first.state.pending).toEqual({ a: "2027-01-01" });

    const second = answer(first.state, "a", true, "2027-01-02");
    expect(second.shouldBook).toBe(true);
    expect(second.state.pending).toEqual({});
    expect(second.state.checked.a).toEqual({ lessonId: "l1", wrong: false });
  });

  test("books a mistake at once, also at the confirmation, and closes the pending word", () => {
    const direct = answer(EMPTY_SKIPPED_CHECK_STATE, "a", false);
    expect(direct).toMatchObject({ shouldBook: true });
    expect(direct.state.checked.a).toEqual({ lessonId: "l1", wrong: true });

    const first = answer(EMPTY_SKIPPED_CHECK_STATE, "b", true);
    const second = answer(first.state, "b", false, "2027-01-02");
    expect(second.shouldBook).toBe(true);
    expect(second.state.pending).toEqual({});
    expect(second.state.checked.b).toEqual({ lessonId: "l1", wrong: true });
  });
});

describe("findRecommendedLessonIds", () => {
  const checked = (wrong: number, right: number) => {
    let state = EMPTY_SKIPPED_CHECK_STATE;
    for (let i = 0; i < wrong; i++) state = answer(state, `w${i}`, false).state;
    for (let i = 0; i < right; i++) state = answer(state, `r${i}`, true).state;
    return findRecommendedLessonIds(state);
  };

  test("needs three mistakes that are at least half of the checked words", () => {
    expect(checked(2, 0)).toEqual([]);
    expect(checked(3, 4)).toEqual([]);
    expect(checked(3, 3)).toEqual(["l1"]);
  });
});

describe("parseSkippedCheckState", () => {
  test("falls back to an empty state for missing or broken values", () => {
    for (const raw of [undefined, "", "nope", "[]", '{"pending":5,"announced":{}}']) {
      expect(parseSkippedCheckState(raw)).toEqual(EMPTY_SKIPPED_CHECK_STATE);
    }
  });

  test("drops malformed inner entries from corrupted backup JSON without crashing", () => {
    const raw = JSON.stringify({
      pending: { ok: "2027-01-01", badNum: 123, badNull: null },
      checked: {
        ok: { lessonId: "l1", wrong: true },
        badNull: null,
        badLesson: { lessonId: 42, wrong: false },
        badWrong: { lessonId: "l1", wrong: "yes" },
      },
      announced: ["l1", 99, null],
    });
    const parsed = parseSkippedCheckState(raw);
    expect(parsed).toEqual({
      pending: { ok: "2027-01-01" },
      checked: { ok: { lessonId: "l1", wrong: true } },
      announced: ["l1"],
    });
    expect(() => findRecommendedLessonIds(parsed)).not.toThrow();
    expect(() =>
      selectSkippedCheckWords(
        [candidate("ok", "l1", 1), candidate("badNum", "l1", 1)],
        parsed,
        "2027-01-02"
      )
    ).not.toThrow();
  });
});
