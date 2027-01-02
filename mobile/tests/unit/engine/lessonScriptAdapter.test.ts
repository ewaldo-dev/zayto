import type { DueReviewCard } from "../../../src/core/db/repositories";
import type { SentenceRow, SkillPillar, WordRow } from "../../../src/db/schema";
import { adaptStepsToScript } from "../../../src/engine/lessonScriptAdapter";
import {
  buildLessonSteps,
  buildReviewStepForCard,
  buildWordSpeakingCatchUpSteps,
  isSentenceLessonStep,
  type LessonStep,
  type WordLessonStep,
  type WordLessonStepType,
} from "../../../src/engine/lessonSession";
import { FULL_SERTO_ACCESS, type SertoAccess } from "../../../src/engine/scriptReadiness";
import {
  addRetrySteps,
  buildSkippedCheckStep,
} from "../../../src/features/lesson/model/skippedCheckSteps";
import { buildRetryLessonStep } from "../../../src/features/lesson/model/lessonAnswerPersister";
import { resolveQuizFeedbackSolution } from "../../../src/features/quiz/model/quizFeedbackSolution";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

jest.mock("../../../src/core/db/repositories", () => ({}));
jest.mock("../../../src/engine/tracker", () => ({}));

const WORDS: WordRow[] = Array.from({ length: 6 }, (_, idx) => ({
  ...SAMPLE_WORDS[0],
  id: `w_${idx}`,
  suraytLat: `šlomo${idx}`,
  translationNl: `betekenis ${idx}`,
  audioUrl: `${idx}.mp3`,
  audioAltUrl: null,
}));
const [WORD] = WORDS;
const SILENT: WordRow = { ...WORD, id: "w_silent", audioUrl: null };
const LONG: WordRow = { ...WORD, id: "w_long", suraytSerto: "ܫܠܡܐܫܠܡܐܫܠܡܐ" };

const CLOSED: SertoAccess = {
  track: "beside",
  goal: "speak",
  isScriptExamPassed: false,
  isOpen: () => false,
};
const OPEN: SertoAccess = { ...CLOSED, isOpen: () => true };
const WRITER: SertoAccess = { ...OPEN, goal: "read_write" };

const SERTO_TYPES = new Set(["serto_only_to_nl", "serto_tile_build", "word_write"]);

const step = (
  type: WordLessonStepType,
  skillPillar: SkillPillar,
  word: WordRow = WORD
): WordLessonStep => ({
  stepKey: `step_1_${type}_${word.id}`,
  type,
  word,
  options: [],
  skillPillar,
  useUnvocalizedSerto: true,
  writingStage: type === "word_write" ? "copy" : undefined,
});

const adapt = <T extends LessonStep>(steps: T[], access: SertoAccess, silentMode = false) =>
  adaptStepsToScript(steps, { access, distractorPool: WORDS, silentMode });

describe("a word with letters that are not learned yet", () => {
  it("is heard instead of read", () => {
    const [heard] = adapt([step("serto_only_to_nl", "serto_reading")], CLOSED);
    expect(heard).toMatchObject({ type: "audio_only", skillPillar: "listening", latinOnly: true });
    expect(heard.useUnvocalizedSerto).toBeUndefined();
    expect(heard.options).toHaveLength(4);
    expect(heard.options.filter((option) => option.isCorrect)).toHaveLength(1);
  });

  it.each([
    ["without audio", step("serto_only_to_nl", "serto_reading", SILENT), false],
    ["in silent mode", step("serto_only_to_nl", "serto_reading"), true],
    ["instead of tiles", step("serto_tile_build", "grammar_roots"), false],
    ["instead of writing", step("word_write", "grammar_roots"), false],
    ["when a listening question has no audio", step("audio_only", "listening", SILENT), false],
  ])("is typed in Latin %s", (_name, before, silentMode) => {
    const [typed] = adapt([before], CLOSED, silentMode);
    expect(typed).toMatchObject({
      type: "nl_to_surayt_type",
      skillPillar: "grammar_roots",
      options: [],
      latinOnly: true,
    });
    expect(typed.writingStage).toBeUndefined();
  });

  it("keeps the card, the meaning, and the speaking step, in Latin only", () => {
    const before = [
      step("intro", "vocabulary"),
      step("surayt_to_nl", "vocabulary"),
      step("speak_shadow", "listening"),
    ];
    const after = adapt(before, CLOSED);
    expect(after.map(({ type, skillPillar }) => [type, skillPillar])).toEqual(
      before.map(({ type, skillPillar }) => [type, skillPillar])
    );
    expect(after.every((adapted) => adapted.latinOnly)).toBe(true);
  });

  it("never books Serto reading in a whole lesson round", () => {
    for (let round = 0; round < 20; round++) {
      const steps = adapt(buildLessonSteps([...WORDS.slice(0, 3), SILENT], WORDS), CLOSED);
      expect(steps.some((s) => SERTO_TYPES.has(s.type))).toBe(false);
      expect(steps.some((s) => s.skillPillar === "serto_reading")).toBe(false);
      expect(steps.every((s) => s.latinOnly)).toBe(true);
      expect(new Set(steps.map((s) => s.stepKey)).size).toBe(steps.length);
    }
  });

  it("stays Latin in the retry, the explanation, and the feedback", () => {
    const [heard] = adapt([step("serto_only_to_nl", "serto_reading")], CLOSED);
    const retry = buildRetryLessonStep(heard, WORDS)!;
    expect(retry).toMatchObject({
      type: "audio_only",
      skillPillar: "listening",
      latinOnly: true,
    });
    expect(resolveQuizFeedbackSolution(retry, "dual")?.mode).toBe("latin_only");

    const check = buildSkippedCheckStep({ word: WORD, lessonId: "l" } as never, WORDS, WORDS);
    const [adapted] = adapt([check], CLOSED);
    const [, explanation] = addRetrySteps([adapted], 0, adapted, retry);
    expect(explanation).toMatchObject({ type: "intro", latinOnly: true });
  });
});

describe("a sentence", () => {
  const sentence = { id: "s", suraytSerto: "ܫܠܳܡܐ", suraytLat: "šlomo" } as SentenceRow;
  const listen: LessonStep = {
    stepKey: "s",
    type: "dialogue_listen",
    sentence,
    options: [],
    skillPillar: "listening",
  };

  it("shows Serto only when the whole sentence is readable", () => {
    const [closed] = adapt([listen], CLOSED);
    expect(closed).toEqual({ ...listen, latinOnly: true });
    expect(resolveQuizFeedbackSolution(closed, "dual")?.mode).toBe("latin_only");
    const [open] = adapt([listen], OPEN);
    expect(open).toBe(listen);
    expect(resolveQuizFeedbackSolution(open, "dual")?.mode).toBe("dual");
  });
});

test("an open word without audio is never a listening question", () => {
  const silent = [step("audio_only", "listening", SILENT)];
  expect(adapt(silent, OPEN)[0]).toMatchObject({ type: "nl_to_surayt_type", options: [] });
  expect(adapt(silent, WRITER)[0]).toMatchObject({
    type: "serto_tile_build",
    skillPillar: "grammar_roots",
  });
});

describe("the goal to read and write", () => {
  it("builds an open word in Serto instead of typing it", () => {
    const [built] = adapt([step("nl_to_surayt_type", "grammar_roots")], WRITER);
    expect(built).toMatchObject({ type: "serto_tile_build", skillPillar: "grammar_roots" });
  });

  it("reads a word that is too long to build, and books reading", () => {
    const [read] = adapt([step("nl_to_surayt_type", "grammar_roots", LONG)], WRITER);
    expect(read).toMatchObject({ type: "serto_only_to_nl", skillPillar: "serto_reading" });
    expect(read.options).toHaveLength(4);
  });

  it("turns between reading and listening for such a word, so each review brings a new skill", () => {
    const typing = step("nl_to_surayt_type", "grammar_roots", LONG);
    const ask = (word: WordRow, silentMode = false) =>
      [0, 1, 2, 3].map(
        (repetitions) => adapt([{ ...typing, word, repetitions }], WRITER, silentMode)[0]
      );
    const skills = ["serto_reading", "listening", "serto_reading", "listening"];
    expect(ask(LONG).map((s) => s.skillPillar)).toEqual(skills);
    expect(ask(LONG).map((s) => s.type)).toEqual(
      skills.map((skill) => (skill === "listening" ? "audio_only" : "serto_only_to_nl"))
    );
    expect(ask(LONG, true).every((s) => s.type === "serto_only_to_nl")).toBe(true);
    const noAudio = { ...LONG, audioUrl: null };
    expect(ask(noAudio).every((s) => s.type === "serto_only_to_nl")).toBe(true);
  });

  it("still types a word that is not readable yet", () => {
    const closed = { ...CLOSED, goal: "read_write" as const };
    const [typed] = adapt([step("serto_tile_build", "grammar_roots")], closed);
    expect(typed.type).toBe("nl_to_surayt_type");
  });

  it("leaves speaking out, but never empties a word or a round", () => {
    const lesson = buildLessonSteps(WORDS.slice(0, 4), WORDS);
    expect(lesson.some((s) => s.type === "speak_shadow")).toBe(true);
    const adapted = adapt(lesson, WRITER);
    expect(adapted.some((s) => s.type === "speak_shadow")).toBe(false);
    const practised = adapted.filter((s) => s.options.length > 0 || s.type !== "intro");
    for (const word of WORDS.slice(0, 4)) {
      expect(practised.some((s) => !isSentenceLessonStep(s) && s.word.id === word.id)).toBe(true);
    }
    expect(adapt(buildWordSpeakingCatchUpSteps([WORD], WORDS), WRITER)).toHaveLength(1);
  });
});

test("a word with only the fallback recording counts as a word with audio", () => {
  const fallback: WordRow = { ...WORD, id: "w_alt", audioUrl: null, audioAltUrl: "alt.mp3" };
  expect(adapt([step("serto_only_to_nl", "serto_reading", fallback)], CLOSED)[0].type).toBe(
    "audio_only"
  );
  const card = {
    word: fallback,
    status: "review",
    repetitions: 2,
    correctStreak: 2,
    passedPillars: ["vocabulary"],
  } as unknown as DueReviewCard;
  expect(buildReviewStepForCard(card, WORDS, 1).type).toBe("audio_only");
});

describe("the path that teaches the script first", () => {
  it("gets back the very same steps", () => {
    const steps = buildLessonSteps(WORDS.slice(0, 4), WORDS);
    expect(adapt(steps, FULL_SERTO_ACCESS)).toBe(steps);
  });
});

describe("the review of a word that is not readable yet", () => {
  const ask = (passedPillars: SkillPillar[], word = WORD, repetitions = 2) => {
    const card = {
      word,
      status: "review",
      repetitions,
      correctStreak: 2,
      passedPillars,
    } as unknown as DueReviewCard;
    const reviewStep = buildReviewStepForCard(card, WORDS, 1, false, true, false);
    return adapt([reviewStep], CLOSED)[0];
  };

  it("moves on from listening to typing instead of asking to listen forever", () => {
    expect(ask(["vocabulary"]).type).toBe("audio_only");
    expect(ask(["vocabulary", "listening"])).toMatchObject({
      type: "nl_to_surayt_type",
      skillPillar: "grammar_roots",
    });
    expect(ask(["vocabulary"], SILENT).type).toBe("nl_to_surayt_type");
  });

  it("always has one step, never in Serto", () => {
    for (const goal of ["speak", "read_write"] as const) {
      for (const word of [WORD, SILENT, LONG]) {
        for (let repetitions = 0; repetitions < 8; repetitions++) {
          const passed: SkillPillar[] = ["vocabulary", "listening", "grammar_roots"];
          const base = ask(passed, word, repetitions);
          expect(adapt([base], { ...CLOSED, goal })).toHaveLength(1);
          expect(SERTO_TYPES.has(base.type)).toBe(false);
          if (!word.audioUrl) expect(base.type).not.toBe("audio_only");
        }
      }
    }
  });
});
