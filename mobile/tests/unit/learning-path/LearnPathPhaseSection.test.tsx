import { render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { LEARNING_PHASES } from "../../../src/engine/learningPathMeta";
import type { PhaseChapter, PhaseProgressSummary } from "../../../src/engine/learningProgress";
import { CHAPTER_STORIES } from "../../../src/features/chapter-story/model/chapterStoryCurriculum";
import { ChapterStoryPathRow } from "../../../src/features/learning-path/components/ChapterStoryPathRow";
import { LearnPathPhaseSection } from "../../../src/features/learning-path/components/LearnPathPhaseSection";

jest.mock("lucide-react-native", () => ({
  ArrowRight: () => null,
  Award: () => null,
  BookOpen: () => null,
  Check: () => null,
  ChevronDown: () => null,
  ChevronUp: () => null,
  ClipboardCheck: () => null,
  Lock: () => null,
}));

function makePassedLesson(orderIndex: number): PhaseChapter {
  return {
    id: `lesson_${orderIndex}`,
    slug: `lesson-${orderIndex}`,
    orderIndex,
    titleNl: `Les ${orderIndex}`,
    titleSuraytSerto: "ܫܠܳܡܳܐ",
    titleSuraytLat: "shlomo",
    locationTheme: "Midyat",
    coursePart: 1,
    sourceSection: `1.${orderIndex}`,
    descriptionNl: "Testles",
    totalWords: 10,
    learnedWords: 10,
    masteredWords: 0,
    progressPercent: 100,
    examPassed: true,
    bestExamScore: 95,
    needsRemediation: false,
    hasAttemptedExam: true,
    chapterState: "passed",
    isResumed: false,
    displayStatus: "passed",
  };
}

describe("LearnPathPhaseSection (collapsed)", () => {
  test("renders full phase title without numberOfLines clipping and groups label for screen readers", async () => {
    const phase = LEARNING_PHASES[1];
    const phaseSummary: PhaseProgressSummary = {
      phase,
      lessons: [5, 6, 7, 8].map(makePassedLesson),
      passedChapters: 4,
      skippedChapters: 0,
      resumedChapters: 0,
      totalChapters: 4,
      allChaptersPassed: true,
      phaseExamKey: `phase_${phase.id}`,
      phaseExamPassed: true,
      phaseExamNeedsRemediation: false,
      phaseExamBestScore: 92,
      isPhaseExamReady: false,
      isPhaseExamEarly: false,
      isPhaseUnlocked: true,
      phaseLockMessageNl: null,
      isPhaseExamUnlocked: true,
      phaseExamLockMessageNl: null,
    };

    const { getByText, getByRole } = await render(
      <LearnPathPhaseSection
        phaseSummary={phaseSummary}
        chapterLocks={{}}
        activeLessonId="lesson_9"
        activePhaseExamKey={null}
        isScriptGateActive={false}
        completedStories={{}}
        onTapChapter={jest.fn()}
        onTapChapterStory={jest.fn()}
        onTapPhaseExam={jest.fn()}
      />
    );

    const titleNode = getByText("Fase 3: Eerste zinnen & praatjes");
    expect(titleNode.props.numberOfLines).toBeUndefined();
    expect(getByText("4/4, toets 92%")).toBeTruthy();

    const rowButton = getByRole("button");
    expect(rowButton.props.accessible).toBe(true);
    expect(rowButton.props.accessibilityLabel).toBe(
      "Fase 3: Eerste zinnen & praatjes, 4/4, toets 92%. Tik om uit te klappen"
    );
  });

  test("expanded chapter rows wrap long titles without numberOfLines clipping", async () => {
    const phase = LEARNING_PHASES[1];
    const longChapter = {
      ...makePassedLesson(5),
      titleNl: "Over je familie vertellen en groeten",
      bestExamScore: 95,
    };
    const activeChapter = {
      ...makePassedLesson(6),
      examPassed: false,
      chapterState: "in_progress" as const,
      displayStatus: "in_progress" as const,
      progressPercent: 40,
    };
    const phaseSummary: PhaseProgressSummary = {
      phase,
      lessons: [longChapter, activeChapter],
      passedChapters: 1,
      skippedChapters: 0,
      resumedChapters: 0,
      totalChapters: 2,
      allChaptersPassed: false,
      phaseExamKey: `phase_${phase.id}`,
      phaseExamPassed: false,
      phaseExamNeedsRemediation: false,
      phaseExamBestScore: null,
      isPhaseExamReady: false,
      isPhaseExamEarly: false,
      isPhaseUnlocked: true,
      phaseLockMessageNl: null,
      isPhaseExamUnlocked: false,
      phaseExamLockMessageNl: null,
    };

    const { getByText } = await render(
      <LearnPathPhaseSection
        phaseSummary={phaseSummary}
        chapterLocks={{}}
        activeLessonId="lesson_6"
        activePhaseExamKey={null}
        isScriptGateActive={false}
        completedStories={{}}
        onTapChapter={jest.fn()}
        onTapChapterStory={jest.fn()}
        onTapPhaseExam={jest.fn()}
      />
    );

    const chapterTitle = getByText("Voorstellen & hoe gaat het?");
    expect(chapterTitle.props.numberOfLines).toBeUndefined();
    expect(StyleSheet.flatten(chapterTitle.props.style)).toMatchObject({
      flexShrink: 1,
      minWidth: 0,
    });
  });
});

describe("ChapterStoryPathRow", () => {
  test("renders long story title without clipping and stacks completed score metadata underneath", async () => {
    const longStory = CHAPTER_STORIES[CHAPTER_STORIES.length - 1];
    const { getByText } = await render(
      <ChapterStoryPathRow
        story={longStory}
        state="completed"
        progress={{
          storyId: longStory.id,
          bestScore: 90,
          completedAt: 1712570400000,
        }}
        onPress={jest.fn()}
      />
    );

    const titleNode = getByText(longStory.titleNl);
    const scoreNode = getByText("Verhaal (90%)");

    expect(titleNode.props.numberOfLines).toBeUndefined();
    expect(scoreNode.props.numberOfLines).toBeUndefined();
    expect(titleNode.parent).toBe(scoreNode.parent);
  });
});

describe("LearnPathPhaseSection (phase exam states)", () => {
  test("wraps long phase exam title, exposes button role, and shows Fouten when remediation is needed", async () => {
    const phase = LEARNING_PHASES[1];
    const phaseSummary: PhaseProgressSummary = {
      phase,
      lessons: [5, 6].map(makePassedLesson),
      passedChapters: 2,
      skippedChapters: 0,
      resumedChapters: 0,
      totalChapters: 2,
      allChaptersPassed: true,
      phaseExamKey: `phase_${phase.id}`,
      phaseExamPassed: false,
      phaseExamNeedsRemediation: true,
      phaseExamBestScore: 70,
      isPhaseExamReady: true,
      isPhaseExamEarly: false,
      isPhaseUnlocked: true,
      phaseLockMessageNl: null,
      isPhaseExamUnlocked: true,
      phaseExamLockMessageNl: null,
    };

    const { getByText, getAllByRole } = await render(
      <LearnPathPhaseSection
        phaseSummary={phaseSummary}
        chapterLocks={{}}
        activeLessonId="lesson_9"
        activePhaseExamKey={null}
        isScriptGateActive={false}
        completedStories={{}}
        onTapChapter={jest.fn()}
        onTapChapterStory={jest.fn()}
        onTapPhaseExam={jest.fn()}
      />
    );

    const examTitle = getByText(`Fasetoets 3: ${phase.title}`);
    expect(examTitle.props.numberOfLines).toBeUndefined();
    expect(StyleSheet.flatten(examTitle.props.style)).toMatchObject({
      flexShrink: 1,
      minWidth: 0,
    });
    expect(getByText("Fouten")).toBeTruthy();
    expect(getAllByRole("button").length).toBeGreaterThanOrEqual(3);
  });
});
