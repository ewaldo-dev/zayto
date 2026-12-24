import { render } from "@testing-library/react-native";
import type { LessonWithProgress } from "../../../src/core/db/repositories";
import { LEARNING_PHASES } from "../../../src/engine/learningPathMeta";
import type { PhaseProgressSummary } from "../../../src/engine/learningProgress";
import { LearnPathPhaseSection } from "../../../src/features/learning-path/components/LearnPathPhaseSection";

jest.mock("lucide-react-native", () => ({
  Award: () => null,
  Check: () => null,
  ChevronDown: () => null,
  ChevronUp: () => null,
  Lock: () => null,
}));

jest.mock("expo-haptics", () => ({
  selectionAsync: jest.fn(),
}));

function makePassedLesson(orderIndex: number): LessonWithProgress {
  return {
    id: `lesson_${orderIndex}`,
    slug: `lesson-${orderIndex}`,
    orderIndex,
    titleNl: `Les ${orderIndex}`,
    titleSuraytSerto: "ܫܠܳܡܳܐ",
    titleSuraytLat: "shlomo",
    locationTheme: "Midyat",
    cefrLevel: "A1",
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
  };
}

describe("LearnPathPhaseSection (collapsed)", () => {
  test("renders full phase title without numberOfLines clipping and groups label for screen readers", async () => {
    const phase = LEARNING_PHASES[1];
    const phaseSummary: PhaseProgressSummary = {
      phase,
      lessons: [5, 6, 7, 8].map(makePassedLesson),
      passedChapters: 4,
      totalChapters: 4,
      allChaptersPassed: true,
      phaseExamKey: `phase_${phase.id}`,
      phaseExamPassed: true,
      phaseExamNeedsRemediation: false,
      phaseExamBestScore: 92,
      isPhaseExamReady: false,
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
});
