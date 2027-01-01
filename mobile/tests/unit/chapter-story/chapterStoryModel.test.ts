import type {
  ChapterStoryProgress,
  LessonWithProgress,
  StoryTokenGlossEntry,
  StoryWordGloss,
} from "../../../src/core/db/repositories";
import type { SentenceRow } from "../../../src/db/schema";
import { getLearningPath } from "../../../src/engine/learningPathMeta";
import {
  CHAPTER_STORIES,
  getChapterStories,
} from "../../../src/features/chapter-story/model/chapterStoryCurriculum";
import {
  buildShuffledStoryQuestions,
  buildStorySentenceViewModel,
  canShowModalSentenceNl,
  canToggleSentenceNl,
  estimateStoryMinutes,
  getChapterStoryAfterLesson,
  getChapterStoryById,
  normalizeSertoToken,
  resolveChapterStoryStatus,
  resolveSentenceNlVisibility,
} from "../../../src/features/chapter-story/model/chapterStoryModel";

const SAMPLE_SENTENCE: SentenceRow = {
  id: "s_u06_a6281465ac",
  lessonId: "lesson_06_bayto",
  sourceSection: "1.6.1",
  suraytLat: "I Saro w u Aday koyëtwi b bayto.",
  suraytSerto: "ܐܝ ܣܰܪܐ ܘܐܘ ܐܰܕܰܝ ܟܳܝܷܬܘܝ ܒܒܰܝܬܐ.",
  suraytSertoUnvocalized: "ܐܝ ܣܪܐ ܘܐܘ ܐܕܝ ܟܝܬܘܝ ܒܒܝܬܐ.",
  translationNl: "Saro en Aday wonen in een huis.",
  translationEn: "Saro and Aday live in a house.",
  translationDe: "Saro und Aday wohnen in einem Haus.",
  category: "wonen",
  audioUrl: "https://textbook.surayt.com/files/sample.mp3",
  audioAltUrl: null,
  audioVerified: 1,
  audioLocal: null,
  wordTokensJson: "[]",
  sentenceKind: "narrative",
  audioBytes: 30000,
  buildChunksJson: null,
  sourceOrder: 2,
};

const BAYTO_GLOSS: StoryWordGloss = {
  wordId: "w_u06_bayto",
  suraytLat: "bayto",
  suraytSerto: "ܒܰܝܬܐ",
  suraytSertoUnvocalized: "ܒܝܬܐ",
  translationNl: "huis",
  partOfSpeech: "zelfstandig naamwoord",
  audioUrl: "https://textbook.surayt.com/files/bayto.mp3",
  audioAltUrl: null,
  lessonId: "lesson_06_bayto",
  priorityTier: 1,
};

const KOYETWI_GLOSS: StoryWordGloss = {
  wordId: "w_u06_koyetwi",
  suraytLat: "koyëtwi",
  suraytSerto: "ܟܳܝܷܬܘܝ",
  suraytSertoUnvocalized: "ܟܝܬܘܝ",
  translationNl: "zij wonen",
  partOfSpeech: "werkwoord",
  audioUrl: null,
  audioAltUrl: null,
  lessonId: "lesson_06_bayto",
  priorityTier: 2,
};

describe("chapterStoryCurriculum invariants", () => {
  it("places every story of the learning path after a chapter", () => {
    const { storyPlacements } = getLearningPath();
    const placed = getChapterStories().map((story) => [story.id, story.afterLessonId]);
    expect(Object.fromEntries(placed)).toEqual(storyPlacements);
    expect(getChapterStories()).toBe(CHAPTER_STORIES);
  });

  it("defines all 12 stories with unique IDs, 2 balanced questions, and clean Dutch typography", () => {
    expect(CHAPTER_STORIES).toHaveLength(12);
    const ids = new Set<string>();
    const afterIds = new Set<string>();

    for (const story of CHAPTER_STORIES) {
      expect(ids.has(story.id)).toBe(false);
      expect(afterIds.has(story.afterLessonId)).toBe(false);
      ids.add(story.id);
      afterIds.add(story.afterLessonId);

      expect(getChapterStoryById(story.id)).toBe(story);
      expect(getChapterStoryAfterLesson(story.afterLessonId)).toBe(story);
      expect(story.titleNl.length).toBeGreaterThan(3);
      expect(story.contextIntroNl.length).toBeGreaterThan(20);
      expect(story.contextIntroNl.endsWith(".")).toBe(true);
      expect(story.contextIntroNl.includes(". ")).toBe(false);
      expect(story.questions).toHaveLength(2);

      const textBundle = [
        story.titleNl,
        story.contextIntroNl,
        ...story.questions.flatMap((q) => [
          q.promptNl,
          q.correctOptionNl,
          ...q.distractorsNl,
          q.explanationNl,
        ]),
      ].join(" ");
      expect(textBundle).not.toContain("\u00B7");
      expect(textBundle).not.toContain("\u2014");
      expect(/\p{Extended_Pictographic}/u.test(textBundle)).toBe(false);

      for (const q of story.questions) {
        expect(q.distractorsNl).toHaveLength(3);
        expect(q.distractorsNl).not.toContain(q.correctOptionNl);
      }
    }
  });
});

describe("chapterStoryModel", () => {
  it("normalizes Serto tokens by stripping Zow'e vowels and edge punctuation", () => {
    expect(normalizeSertoToken("ܒܒܰܝܬܐ.")).toBe("ܒܒܝܬܐ");
    expect(normalizeSertoToken("ܟܳܝܷܬܘܝ")).toBe("ܟܝܬܘܝ");
    expect(normalizeSertoToken("(1-4-1995)")).toBe("");
  });

  it("keeps embedded RTL date tokens intact without attaching spurious word glosses", () => {
    const dateSentence: SentenceRow = {
      ...SAMPLE_SENTENCE,
      id: "s_u19_71a6aa32e6",
      suraytLat: "Maṭën l Berlin (1995).",
      suraytSerto: "ܡܰܛܷܢ ܠܒܶܪܠܝܢ (1-4-1995).",
      suraytSertoUnvocalized: "ܡܛܢ ܠܒܪܠܝܢ (1-4-1995).",
    };
    const entries: StoryTokenGlossEntry[] = [
      {
        tokenNorm: "bayto",
        isCore: true,
        linkedWordIds: ["w_u06_bayto"],
        primaryGloss: BAYTO_GLOSS,
      },
    ];

    const vm = buildStorySentenceViewModel(dateSentence, entries, new Set());
    const dateToken = vm.sertoTokens.find((t) => t.text.includes("1-4-1995"));
    expect(dateToken?.text).toBe("(1-4-1995).");
    expect(dateToken?.gloss).toBeNull();
    expect(dateToken?.isUnknownCore).toBe(false);
  });

  it("resolves tappable Latin and proclitic-prefixed Serto tokens and flags unknown core words", () => {
    const entries: StoryTokenGlossEntry[] = [
      {
        tokenNorm: "bayto",
        isCore: true,
        linkedWordIds: ["w_u01_bayto", "w_u06_bayto"],
        primaryGloss: BAYTO_GLOSS,
      },
      {
        tokenNorm: "koyetwi",
        isCore: true,
        linkedWordIds: ["w_u06_koyetwi"],
        primaryGloss: KOYETWI_GLOSS,
      },
    ];

    // Learner knows w_u01_bayto (alternate linked word_id), does NOT know koyetwi
    const vm = buildStorySentenceViewModel(SAMPLE_SENTENCE, entries, new Set(["w_u01_bayto"]));

    const latinBayto = vm.latinTokens.find((t) => t.text.startsWith("bayto"));
    const latinKoyetwi = vm.latinTokens.find((t) => t.text === "koyëtwi");
    expect(latinBayto?.gloss?.wordId).toBe("w_u06_bayto");
    expect(latinBayto?.isUnknownCore).toBe(false);
    expect(latinKoyetwi?.gloss?.wordId).toBe("w_u06_koyetwi");
    expect(latinKoyetwi?.isUnknownCore).toBe(true);

    // Serto word ܒܒܰܝܬܐ. has leading proclitic ܒ attached to ܒܝܬܐ
    const sertoBayto = vm.sertoTokens.find((t) => t.text.includes("ܒܒܰܝܬܐ"));
    const sertoKoyetwi = vm.sertoTokens.find((t) => t.text === "ܟܳܝܷܬܘܝ");
    expect(sertoBayto?.gloss?.wordId).toBe("w_u06_bayto");
    expect(sertoBayto?.isUnknownCore).toBe(false);
    expect(sertoKoyetwi?.gloss?.wordId).toBe("w_u06_koyetwi");
    expect(sertoKoyetwi?.isUnknownCore).toBe(true);

    // Unknown core words appear first in sentenceGlosses
    expect(vm.sentenceGlosses.map((g) => g.wordId)).toEqual(["w_u06_koyetwi", "w_u06_bayto"]);
  });

  it("shuffles question options without losing the correct answer", () => {
    const story = CHAPTER_STORIES[1];
    const shuffled = buildShuffledStoryQuestions(story.questions, () => 0.1);
    expect(shuffled).toHaveLength(2);
    for (let i = 0; i < shuffled.length; i++) {
      expect(shuffled[i].optionsNl).toHaveLength(4);
      expect(shuffled[i].optionsNl).toContain(story.questions[i].correctOptionNl);
      expect(shuffled[i].correctOptionNl).toBe(story.questions[i].correctOptionNl);
    }
  });

  it("resolves locked, available, and completed rail states and estimates duration", () => {
    const story = CHAPTER_STORIES[1];
    const baseLesson = {
      id: story.afterLessonId,
      chapterState: "in_progress",
    } as LessonWithProgress;

    expect(resolveChapterStoryStatus(story, baseLesson, {})).toBe("locked");
    expect(resolveChapterStoryStatus(story, { ...baseLesson, chapterState: "passed" }, {})).toBe(
      "available"
    );

    const completed: Record<string, ChapterStoryProgress> = {
      [story.id]: { storyId: story.id, bestScore: 100, completedAt: 1000 },
    };
    expect(resolveChapterStoryStatus(story, baseLesson, completed)).toBe("completed");
    expect(estimateStoryMinutes(16)).toBe(4);
    expect(estimateStoryMinutes(33)).toBe(7);
  });

  it("enforces graduated scaffolding NL visibility across card and modal helpers", () => {
    const openSet = new Set(["s1", "s2"]);

    // Card-level inline NL toggle is exclusive to post_completion_review
    expect(canToggleSentenceNl("reading")).toBe(false);
    expect(canToggleSentenceNl("question_review")).toBe(false);
    expect(canToggleSentenceNl("post_completion_review")).toBe(true);

    // Modal-level sentence NL emergency brake is exclusive to reading
    expect(canShowModalSentenceNl("reading")).toBe(true);
    expect(canShowModalSentenceNl("question_review")).toBe(false);
    expect(canShowModalSentenceNl("post_completion_review")).toBe(false);

    // "reading" and "question_review": never show inline Dutch sentence cards
    expect(resolveSentenceNlVisibility("reading", "s1", true, openSet)).toBe(false);
    expect(resolveSentenceNlVisibility("reading", "s2", false, openSet)).toBe(false);
    expect(resolveSentenceNlVisibility("question_review", "s1", true, openSet)).toBe(false);
    expect(resolveSentenceNlVisibility("question_review", "s2", false, openSet)).toBe(false);

    // "post_completion_review": supports show-all and per-sentence open set
    expect(resolveSentenceNlVisibility("post_completion_review", "s3", true, new Set())).toBe(true);
    expect(resolveSentenceNlVisibility("post_completion_review", "s1", false, openSet)).toBe(true);
    expect(resolveSentenceNlVisibility("post_completion_review", "s3", false, openSet)).toBe(false);
  });
});
