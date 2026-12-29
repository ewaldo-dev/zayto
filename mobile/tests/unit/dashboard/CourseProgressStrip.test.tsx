import { StyleSheet } from "react-native";
import { render } from "@testing-library/react-native";
import type { LessonWithProgress } from "../../../src/core/db/repositories";
import { LEARNING_PHASES } from "../../../src/engine/learningPathMeta";
import type {
  LearningProgressSnapshot,
  PhaseProgressSummary,
} from "../../../src/engine/learningProgress";
import { resolveScriptPhaseSummary } from "../../../src/features/alphabet/engine/scriptCurriculum";
import { CourseProgressStrip } from "../../../src/features/dashboard/components/CourseProgressStrip";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

jest.mock("lucide-react-native", () => ({
  Award: () => null,
  BookOpen: () => null,
  ChevronRight: () => null,
}));

function makeLesson(
  id: string,
  orderIndex: number,
  chapterState: LessonWithProgress["chapterState"]
): LessonWithProgress {
  return {
    id,
    slug: id,
    orderIndex,
    titleNl: `Les ${orderIndex}`,
    titleSuraytSerto: "ܫܠܳܡܳܐ",
    titleSuraytLat: "shlomo",
    locationTheme: "Midyat",
    coursePart: 1,
    sourceSection: `1.${orderIndex}`,
    descriptionNl: "Testles",
    totalWords: 10,
    learnedWords: chapterState === "passed" ? 10 : 0,
    masteredWords: 0,
    progressPercent: chapterState === "passed" ? 100 : 0,
    examPassed: chapterState === "passed",
    bestExamScore: chapterState === "passed" ? 90 : null,
    needsRemediation: false,
    hasAttemptedExam: chapterState === "passed",
    chapterState,
  };
}

function makeSnapshot(overrides: {
  phaseIndex: number;
  passedChapters: number;
  totalChapters: number;
  pendingExamsCount?: number;
  isScriptGateActive?: boolean;
}): LearningProgressSnapshot {
  const phase = LEARNING_PHASES[overrides.phaseIndex];
  const lessons = Array.from({ length: overrides.totalChapters }, (_, idx) =>
    makeLesson(
      `lesson_${idx + 1}`,
      phase.minOrder + idx,
      idx < overrides.passedChapters ? "passed" : "upcoming"
    )
  );
  const currentPhase: PhaseProgressSummary = {
    phase,
    lessons,
    passedChapters: overrides.passedChapters,
    totalChapters: overrides.totalChapters,
    allChaptersPassed: overrides.passedChapters === overrides.totalChapters,
    phaseExamKey: `phase_${phase.id}`,
    phaseExamPassed: false,
    phaseExamNeedsRemediation: false,
    phaseExamBestScore: null,
    isPhaseExamReady: false,
    isPhaseUnlocked: true,
    phaseLockMessageNl: null,
    isPhaseExamUnlocked: false,
    phaseExamLockMessageNl: null,
  };
  return {
    phases: [currentPhase],
    currentPhase,
    primaryAction: null,
    activeLessonId: lessons[0]?.id ?? null,
    activePhaseExamKey: null,
    chapterLocks: {},
    pendingExamsCount: overrides.pendingExamsCount ?? 0,
    pendingChapterExamsCount: overrides.pendingExamsCount ?? 0,
    passedChaptersCount: overrides.passedChapters,
    totalChaptersCount: overrides.totalChapters,
    passedPhasesCount: 0,
    totalPhasesCount: LEARNING_PHASES.length,
    isScriptGateActive: overrides.isScriptGateActive ?? false,
    scriptPhase: resolveScriptPhaseSummary({}, false, null),
  };
}

describe("CourseProgressStrip", () => {
  test("renders script phase title without numberOfLines clipping and compact ratio counter", async () => {
    const snapshot = makeSnapshot({
      phaseIndex: 0,
      passedChapters: 0,
      totalChapters: 4,
      isScriptGateActive: true,
    });
    const { getByText, getByRole } = await render(
      <CourseProgressStrip progress={snapshot} onPress={jest.fn()} />
    );

    const titleNode = getByText("Fase 1: Het schrift");
    expect(titleNode.props.numberOfLines).toBeUndefined();
    expect(getByText("0/6")).toBeTruthy();

    const card = getByRole("button");
    expect(card.props.accessible).toBe(true);
    expect(card.props.accessibilityLabel).toBe("Fase 1: Het schrift, 0 van 6 lessen behaald");
  });

  test("renders Fase 3 title in full without numberOfLines clipping and compact counter", async () => {
    const snapshot = makeSnapshot({
      phaseIndex: 1,
      passedChapters: 0,
      totalChapters: 4,
    });
    const { getByText, getByRole } = await render(
      <CourseProgressStrip progress={snapshot} onPress={jest.fn()} />
    );

    const titleNode = getByText("Fase 3: Eerste zinnen & praatjes");
    expect(titleNode.props.numberOfLines).toBeUndefined();
    expect(getByText("0/4")).toBeTruthy();

    const card = getByRole("button");
    expect(card.props.accessible).toBe(true);
    expect(card.props.accessibilityLabel).toBe(
      "Fase 3: Eerste zinnen & praatjes, 0 van 4 hoofdstukken gehaald"
    );
  });

  test("renders longest phase title and double-digit counts with pending exam badge separately", async () => {
    const snapshot7 = makeSnapshot({
      phaseIndex: 5,
      passedChapters: 3,
      totalChapters: 5,
      pendingExamsCount: 1,
    });
    const render7 = await render(<CourseProgressStrip progress={snapshot7} onPress={jest.fn()} />);
    expect(
      render7.getByText("Fase 7: Verdieping alledaags leven").props.numberOfLines
    ).toBeUndefined();
    expect(render7.getByText("Toets klaar")).toBeTruthy();
    expect(render7.getByText("3/5")).toBeTruthy();
    expect(render7.getByText("Nog 2 hoofdstukken tot Fasetoets 7")).toBeTruthy();
    expect(render7.getByRole("button").props.accessibilityLabel).toBe(
      "Fase 7: Verdieping alledaags leven, 3 van 5 hoofdstukken gehaald, 1 toets staat klaar"
    );

    const snapshot10 = makeSnapshot({
      phaseIndex: 8,
      passedChapters: 10,
      totalChapters: 10,
      pendingExamsCount: 2,
    });
    const render10 = await render(
      <CourseProgressStrip progress={snapshot10} onPress={jest.fn()} />
    );
    expect(render10.getByText("Fase 10: Vloeiend spreken").props.numberOfLines).toBeUndefined();
    expect(render10.getByText("2 toetsen")).toBeTruthy();
    expect(render10.getByText("10/10")).toBeTruthy();
    expect(render10.getByRole("button").props.accessibilityLabel).toBe(
      "Fase 10: Vloeiend spreken, 10 van 10 hoofdstukken gehaald, 2 toetsen staan klaar"
    );
  });

  test.each(["light", "dark"] as const)(
    "renders cardless on background with flush-left alignment and WCAG AA rail tokens (%s mode)",
    async (mode) => {
      useAppStore.setState({ themeMode: mode });
      const theme = buildSuryoyeTheme(mode);
      const snapshot = makeSnapshot({
        phaseIndex: 0,
        passedChapters: 2,
        totalChapters: 4,
      });

      const { getByRole, toJSON } = await render(
        <CourseProgressStrip progress={snapshot} onPress={jest.fn()} />
      );

      const strip = getByRole("button");
      const containerStyle = StyleSheet.flatten(strip.props.style as never) as {
        backgroundColor?: string;
        marginHorizontal?: number;
        paddingHorizontal?: number;
        minHeight?: number;
      };
      expect(containerStyle.backgroundColor).toBe("transparent");
      expect(containerStyle.marginHorizontal).toBe(-8);
      expect(containerStyle.paddingHorizontal).toBe(8);
      expect(containerStyle.minHeight).toBeGreaterThanOrEqual(44);

      const serialized = JSON.stringify(toJSON());
      expect(serialized).toContain(theme.railCompleted);
      expect(serialized).toContain(theme.borderStrong);
    }
  );
});
