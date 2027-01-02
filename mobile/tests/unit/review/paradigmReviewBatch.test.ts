import type {
  ParadigmEntry,
  ParadigmFormEntry,
} from "../../../src/core/db/repositories/ParadigmRepository";
import {
  buildMixedReviewBatch,
  isParadigmReviewStep,
  type DueParadigmHydratedItem,
} from "../../../src/features/review/model/reviewBatchBuilder";
import {
  formatDueCountsNl,
  resolvePlannedReviewCounts,
} from "../../../src/features/review/model/reviewDueModel";

function makeForm(
  paradigmId: string,
  person: string,
  suraytLat: string,
  suraytSerto: string,
  translationNl: string,
  orderIndex: number
): ParadigmFormEntry {
  return {
    paradigmId,
    person,
    suraytLat,
    suraytSerto,
    translationNl,
    origin: "source",
    wordId: null,
    orderIndex,
    audioUrl: null,
    audioAltUrl: null,
  };
}

function makeHydratedVerb(id: string, nameNl: string): DueParadigmHydratedItem {
  const entry: ParadigmEntry = {
    paradigm: {
      id,
      kind: "verb",
      nameNl,
      root: "abc",
      stem: "I",
      tense: "present",
      noteNl: null,
      orderIndex: 1,
    },
    forms: [
      makeForm(id, "1sg_m", "obacno", "ܐܳܒܰܥܢܐ", "ik (m.) wil", 1),
      makeForm(id, "3sg_m", "obac", "ܐܳܒܰܥ", "hij wil", 2),
      makeForm(id, "3sg_f", "ëbco", "ܐܷܒܥܐ", "zij wil", 3),
      makeForm(id, "1pl", "ëbcina", "ܐܷܒܥܝܢܰܐ", "wij willen", 4),
    ],
  };
  return {
    card: { paradigmId: id, status: "review", repetitions: 2, passedPillars: [] },
    entry,
    formProgress: [],
    siblingEntry: null,
    categoryDistractorForms: [],
  };
}

describe("Fase 4: atomic paradigm groups & consistent review counts", () => {
  test("caps mixed paradigms at 2 and paradigm-only rounds at 4, with clear Dutch formatting", () => {
    expect(resolvePlannedReviewCounts(6, 1, 5)).toEqual({
      wordCount: 6,
      scriptCount: 1,
      paradigmCount: 2,
      totalCount: 9,
    });
    expect(resolvePlannedReviewCounts(0, 0, 6)).toEqual({
      wordCount: 0,
      scriptCount: 0,
      paradigmCount: 4,
      totalCount: 4,
    });
    expect(formatDueCountsNl(6, 0, 1)).toBe("6 woorden en 1 rijtje");
    expect(formatDueCountsNl(0, 0, 2)).toBe("2 rijtjes");
    expect(formatDueCountsNl(2, 1, 2)).toBe("2 woorden, 1 teken en 2 rijtjes");
  });

  test("keeps every paradigm 3-question group intact and contiguous (never split or truncated mid-group)", () => {
    const p1 = makeHydratedVerb("par_1", "willen");
    const p2 = makeHydratedVerb("par_2", "kopen");
    const p3 = makeHydratedVerb("par_3", "komen");

    const batch = buildMixedReviewBatch({
      mode: "due",
      silentMode: true,
      writingMuted: false,
      wordDue: 0,
      scriptDue: 0,
      paradigmDue: 3,
      wordCards: [],
      scriptCards: [],
      paradigmItems: [p1, p2, p3],
      wordPool: [],
      allLetters: [],
      allVowels: [],
    });

    expect(batch.paradigmCount).toBe(3);
    // 3 paradigms * 3 questions = 9 steps, each group contiguous and ending with isLastInGroup=true
    expect(batch.steps).toHaveLength(9);
    const paradigmSteps = batch.steps.filter(isParadigmReviewStep);
    expect(paradigmSteps).toHaveLength(9);

    for (const pid of ["par_1", "par_2", "par_3"]) {
      const indices = paradigmSteps
        .map((s, idx) => (s.paradigmId === pid ? idx : -1))
        .filter((idx) => idx >= 0);
      expect(indices).toHaveLength(3);
      // Contiguous group
      expect(indices[1]).toBe(indices[0] + 1);
      expect(indices[2]).toBe(indices[1] + 1);
      // Exactly one isLastInGroup at the end
      expect(paradigmSteps[indices[0]].isLastInGroup).toBe(false);
      expect(paradigmSteps[indices[1]].isLastInGroup).toBe(false);
      expect(paradigmSteps[indices[2]].isLastInGroup).toBe(true);
    }
  });
});

describe("the script of a paradigm in a review beside the script", () => {
  test.each([
    ["speak", ["serto_tile_build", "latin_type"]],
    ["read_write", ["serto_tile_build", "serto_tile_build"]],
  ] as const)("with the goal %s an open paradigm is produced as %s", (goal, expected) => {
    const { steps } = buildMixedReviewBatch({
      mode: "due",
      silentMode: false,
      writingMuted: false,
      scriptMode: "dual",
      sertoAccess: { track: "beside", goal, isScriptExamPassed: true, isOpen: () => true },
      wordDue: 0,
      scriptDue: 0,
      paradigmDue: 1,
      wordCards: [],
      scriptCards: [],
      paradigmItems: [makeHydratedVerb("open", "willen")],
      wordPool: [],
      allLetters: [],
      allVowels: [],
    });
    const produced = steps
      .filter(isParadigmReviewStep)
      .filter((s) => s.question.skill === "production")
      .map((s) => s.question.questionType);
    expect(produced).toEqual(expected);
  });

  test("is decided per paradigm, and one closed form keeps it in Latin", () => {
    const [open, closed] = [makeHydratedVerb("open", "willen"), makeHydratedVerb("dicht", "gaan")];
    closed.entry.forms[3].suraytSerto = "\u072c\u0742";
    const { steps } = buildMixedReviewBatch({
      mode: "due",
      silentMode: false,
      writingMuted: false,
      scriptMode: "dual",
      sertoAccess: {
        track: "beside",
        goal: "speak",
        isScriptExamPassed: false,
        isOpen: (serto) => !serto?.includes("\u0742"),
      },
      wordDue: 0,
      scriptDue: 0,
      paradigmDue: 2,
      wordCards: [],
      scriptCards: [],
      paradigmItems: [open, closed],
      wordPool: [],
      allLetters: [],
      allVowels: [],
    });
    const paradigmSteps = steps.filter(isParadigmReviewStep);
    const modesOf = (id: string) =>
      new Set(paradigmSteps.filter((s) => s.paradigmId === id).map((s) => s.scriptMode));
    expect(modesOf("open")).toEqual(new Set(["dual"]));
    expect(modesOf("dicht")).toEqual(new Set(["latin_only"]));
    const closedTypes = paradigmSteps
      .filter((s) => s.paradigmId === "dicht")
      .map((s) => s.question.questionType);
    expect(closedTypes).not.toContain("serto_tile_build");
  });
});
