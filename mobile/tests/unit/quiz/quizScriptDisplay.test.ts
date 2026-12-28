import {
  resolveQuizFeedbackContext,
  resolveQuizFeedbackScriptMode,
  resolveWordStimulusScript,
} from "../../../src/features/quiz/model/quizScriptDisplay";

describe("quizScriptDisplay", () => {
  test("translation prompts follow every script preference", () => {
    const base = {
      task: "surayt_to_nl" as const,
      scriptContext: "follow_preference" as const,
      examMode: false,
      repetitions: 0,
      latinHintRevealed: false,
    };

    expect(resolveWordStimulusScript({ ...base, preference: "latin_only" })).toEqual({
      displayMode: "latin_only",
      canRevealLatinHint: false,
    });
    expect(resolveWordStimulusScript({ ...base, preference: "serto_only" })).toEqual({
      displayMode: "serto_only",
      canRevealLatinHint: false,
    });
    expect(resolveWordStimulusScript({ ...base, preference: "dual" })).toEqual({
      displayMode: "dual",
      canRevealLatinHint: false,
    });
  });

  test("dual translation prompts keep the existing progressive Latin hint", () => {
    const base = {
      task: "surayt_to_nl" as const,
      scriptContext: "follow_preference" as const,
      preference: "dual" as const,
      examMode: false,
    };

    expect(
      resolveWordStimulusScript({ ...base, repetitions: 2, latinHintRevealed: false })
    ).toEqual({ displayMode: "serto_only", canRevealLatinHint: true });
    expect(
      resolveWordStimulusScript({ ...base, repetitions: 2, latinHintRevealed: true })
    ).toEqual({ displayMode: "dual", canRevealLatinHint: false });
    expect(
      resolveWordStimulusScript({ ...base, repetitions: 3, latinHintRevealed: false })
    ).toEqual({ displayMode: "serto_only", canRevealLatinHint: false });
  });

  test("Serto reading tasks, forced context, and exams never become Latin-only", () => {
    const common = {
      preference: "latin_only" as const,
      examMode: false,
      repetitions: 0,
      latinHintRevealed: false,
    };

    expect(
      resolveWordStimulusScript({
        ...common,
        task: "serto_only_to_nl",
        scriptContext: "follow_preference",
      }).displayMode
    ).toBe("serto_only");
    expect(
      resolveWordStimulusScript({
        ...common,
        task: "surayt_to_nl",
        scriptContext: "force_serto",
      }).displayMode
    ).toBe("serto_only");
    expect(
      resolveWordStimulusScript({
        ...common,
        task: "surayt_to_nl",
        scriptContext: "follow_preference",
        examMode: true,
      }).displayMode
    ).toBe("serto_only");
  });

  test("feedback follows the preference except for Serto reading and production steps", () => {
    expect(resolveQuizFeedbackContext("surayt_to_nl")).toBe("follow_preference");
    expect(resolveQuizFeedbackContext("dialogue_listen")).toBe("follow_preference");
    expect(resolveQuizFeedbackContext("serto_only_to_nl")).toBe("force_serto");
    expect(resolveQuizFeedbackContext("serto_tile_build")).toBe("force_serto");
    expect(resolveQuizFeedbackContext("word_write")).toBe("force_serto");
    expect(resolveQuizFeedbackContext("surayt_to_nl", true)).toBe("force_serto");
    expect(resolveQuizFeedbackScriptMode("follow_preference", "latin_only")).toBe(
      "latin_only"
    );
    expect(resolveQuizFeedbackScriptMode("force_serto", "latin_only")).toBe("serto_only");
  });
});
