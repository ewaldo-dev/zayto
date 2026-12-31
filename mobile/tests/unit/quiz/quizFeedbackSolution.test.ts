import type { ScriptDisplayMode } from "../../../src/core/preferences/userPreferencesModel";
import type { LessonStep } from "../../../src/engine/lessonSession";
import {
  resolveQuizFeedbackSolution,
  resolveScriptReviewSolution,
} from "../../../src/features/quiz/model/quizFeedbackSolution";

const WORD = { suraytSerto: "ܫܠܳܡܳܐ", suraytLat: "šlomo (m.)", translationNl: "hallo" };
const SENTENCE = {
  suraytSerto: "ܫܠܳܡܳܐ ܐܰܚܘܢܝ",
  suraytLat: "Šlomo aḥuni",
  translationNl: "Dag broer",
};
const PREFERENCES: ScriptDisplayMode[] = ["dual", "latin_only", "serto_only"];

const stepOf = (type: string) =>
  ({ type, word: WORD, sentence: SENTENCE }) as unknown as LessonStep;
const solve = (type: string, preference: ScriptDisplayMode) =>
  resolveQuizFeedbackSolution(stepOf(type), preference);

describe("resolveQuizFeedbackSolution", () => {
  test.each(["surayt_to_nl", "word_write", "intro", "speak_shadow", "nl_to_surayt"])(
    "%s adds nothing, because the answer is already on screen",
    (type) => {
      for (const preference of PREFERENCES) expect(solve(type, preference)).toBeNull();
    }
  );

  test.each(["serto_only_to_nl", "nl_to_surayt_type"])(
    "%s shows only Latin under every preference",
    (type) => {
      for (const preference of PREFERENCES) {
        expect(solve(type, preference)).toEqual({ latin: "šlomo", mode: "latin_only" });
      }
    }
  );

  test("tile building shows only Serto and keeps Latin for screen readers", () => {
    for (const preference of PREFERENCES) {
      expect(solve("serto_tile_build", preference)).toEqual({
        serto: WORD.suraytSerto,
        latin: "šlomo",
        mode: "serto_only",
      });
    }
  });

  test("a heard word follows the script preference", () => {
    for (const preference of PREFERENCES) {
      expect(solve("audio_only", preference)).toEqual({
        serto: WORD.suraytSerto,
        latin: "šlomo",
        mode: preference,
      });
    }
  });

  test.each(["dialogue_listen", "sentence_build"])(
    "%s shows the sentence in the preferred script",
    (type) => {
      for (const preference of PREFERENCES) {
        expect(solve(type, preference)).toEqual({
          serto: SENTENCE.suraytSerto,
          latin: SENTENCE.suraytLat,
          mode: preference,
        });
      }
    }
  );

  test("never contains the Dutch translation", () => {
    for (const type of ["serto_only_to_nl", "audio_only", "serto_tile_build", "dialogue_listen"]) {
      expect(JSON.stringify(solve(type, "dual"))).not.toMatch(/hallo|Dag broer/);
    }
  });

  test("the typed spelling matches the spelling of the almost note", () => {
    const step = {
      type: "nl_to_surayt_type",
      word: { ...WORD, suraytLat: "mu(m.ev.)" },
    } as unknown as LessonStep;
    expect(resolveQuizFeedbackSolution(step, "dual")?.latin).toBe("mu");
  });
});

describe("resolveScriptReviewSolution", () => {
  test.each(["serto_to_latin", "joining_to_letter", "vowel_to_sound", "audio_to_serto"])(
    "%s shows the bare name, which review options leave out",
    (questionType) => {
      expect(
        resolveScriptReviewSolution({ questionType, correctNameLat: "Bet (zacht: v)" })
      ).toEqual({ latin: "Bet (zacht: v)", mode: "latin_only" });
    }
  );

  test("adds nothing when the question names the letter or the name is missing", () => {
    expect(
      resolveScriptReviewSolution({ questionType: "latin_to_serto", correctNameLat: "Bet" })
    ).toBeNull();
    expect(
      resolveScriptReviewSolution({ questionType: "serto_to_latin", correctNameLat: " " })
    ).toBeNull();
  });
});
