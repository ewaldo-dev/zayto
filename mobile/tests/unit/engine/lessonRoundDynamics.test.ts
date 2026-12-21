import { WordRow } from "../../../src/db/schema";
import { buildLessonSteps, isDialogueLessonStep } from "../../../src/engine/lessonSession";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

function makeWord(idx: number): WordRow {
  const base = SAMPLE_WORDS[idx % SAMPLE_WORDS.length];
  return {
    ...base,
    id: `w_ref_${idx}`,
    suraytLat: `${base.suraytLat}_${idx}`,
    suraytLatSearch: `${base.suraytLatSearch}_${idx}`,
    translationNl: `${base.translationNl} ${idx}`,
  };
}

describe("buildLessonSteps intro-free refresher padding", () => {
  const fourWords = [0, 1, 2, 3].map(makeWord);

  test("gives all 4 new words full intro and quiz steps when refresherWordIds is empty", () => {
    const steps = buildLessonSteps(fourWords, fourWords, [], { mode: "silent", states: {} }, true);

    const introIds = steps
      .filter((s) => !isDialogueLessonStep(s) && s.type === "intro")
      .map((s) => (!isDialogueLessonStep(s) ? s.word.id : ""));
    const receptiveIds = steps
      .filter((s) => !isDialogueLessonStep(s) && s.type === "surayt_to_nl")
      .map((s) => (!isDialogueLessonStep(s) ? s.word.id : ""));

    expect(introIds).toHaveLength(4);
    expect(new Set(introIds)).toEqual(new Set(fourWords.map((w) => w.id)));
    expect(new Set(receptiveIds)).toEqual(new Set(fourWords.map((w) => w.id)));
    expect(steps.some((s) => s.isRefresher)).toBe(false);
  });

  test("handles 3 new words + 1 refresher without intro or speaking for the refresher", () => {
    const refresherIds = [fourWords[3].id];
    const steps = buildLessonSteps(
      fourWords,
      fourWords,
      [],
      { mode: "all", states: {} },
      true,
      undefined,
      refresherIds
    );

    const introIds = steps
      .filter((s) => !isDialogueLessonStep(s) && s.type === "intro")
      .map((s) => (!isDialogueLessonStep(s) ? s.word.id : ""));
    const speakIds = steps
      .filter((s) => !isDialogueLessonStep(s) && s.type === "speak_shadow")
      .map((s) => (!isDialogueLessonStep(s) ? s.word.id : ""));
    const refresherSteps = steps.filter(
      (s) => !isDialogueLessonStep(s) && s.word.id === fourWords[3].id
    );

    expect(introIds).toEqual([fourWords[0].id, fourWords[1].id, fourWords[2].id]);
    expect(speakIds).not.toContain(fourWords[3].id);
    expect(refresherSteps).toHaveLength(1);
    expect(refresherSteps[0].isRefresher).toBe(true);
    expect(refresherSteps[0].type).not.toBe("intro");
    expect(refresherSteps[0].type).not.toBe("surayt_to_nl");
  });

  test("skips intro and speaking steps for refresher words in a 2+2 mixed round", () => {
    const refresherIds = [fourWords[2].id, fourWords[3].id];

    const steps = buildLessonSteps(
      fourWords,
      fourWords,
      [],
      { mode: "all", states: {} },
      true,
      undefined,
      refresherIds
    );

    const introIds = steps
      .filter((s) => !isDialogueLessonStep(s) && s.type === "intro")
      .map((s) => (!isDialogueLessonStep(s) ? s.word.id : ""));
    const speakIds = steps
      .filter((s) => !isDialogueLessonStep(s) && s.type === "speak_shadow")
      .map((s) => (!isDialogueLessonStep(s) ? s.word.id : ""));
    const refresherSteps = steps.filter(
      (s) => !isDialogueLessonStep(s) && refresherIds.includes(s.word.id)
    );

    expect(introIds).toEqual([fourWords[0].id, fourWords[1].id]);
    expect(speakIds.every((id) => !refresherIds.includes(id))).toBe(true);
    expect(refresherSteps).toHaveLength(2);
    expect(refresherSteps.every((s) => s.isRefresher === true)).toBe(true);
    expect(refresherSteps.every((s) => s.type !== "intro" && s.type !== "surayt_to_nl")).toBe(true);
  });

  test("produces zero intro cards when every word in the round is a refresher", () => {
    const refresherIds = fourWords.map((w) => w.id);

    const steps = buildLessonSteps(
      fourWords,
      fourWords,
      [],
      { mode: "focus", states: {} },
      true,
      undefined,
      refresherIds
    );

    expect(steps.some((s) => s.type === "intro")).toBe(false);
    expect(steps.some((s) => s.type === "speak_shadow")).toBe(false);
    expect(steps).toHaveLength(4);
    expect(steps.every((s) => s.isRefresher === true)).toBe(true);
  });
});
