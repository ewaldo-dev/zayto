import { StyleSheet, type ViewStyle } from "react-native";
import { render } from "@testing-library/react-native";
import type { LessonWithProgress } from "../../../src/core/db/repositories";
import { getLearningPath } from "../../../src/engine/learningPathMeta";
import type {
  LearningProgressSnapshot,
  PhaseChapter,
  PhaseProgressSummary,
} from "../../../src/engine/learningProgress";
import { resolveScriptPhaseSummary } from "../../../src/features/alphabet/engine/scriptCurriculum";
import { CourseProgressStrip } from "../../../src/features/dashboard/components/CourseProgressStrip";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

const LEARNING_PHASES = getLearningPath().phases;

jest.mock("lucide-react-native", () => ({
  ChevronRight: () => null,
}));

function makeLesson(
  id: string,
  orderIndex: number,
  chapterState: LessonWithProgress["chapterState"],
  progressPercent?: number
): PhaseChapter {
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
    learnedWords: chapterState === "passed" ? 10 : Math.round((progressPercent ?? 0) / 10),
    knownFromEarlier: 0,
    masteredWords: 0,
    progressPercent: progressPercent ?? (chapterState === "passed" ? 100 : 0),
    examPassed: chapterState === "passed",
    bestExamScore: chapterState === "passed" ? 90 : null,
    needsRemediation: chapterState === "needs_remediation",
    hasAttemptedExam: chapterState === "passed" || chapterState === "needs_remediation",
    chapterState,
    isResumed: false,
    displayStatus: chapterState === "upcoming" ? "available" : chapterState,
  };
}

function makeSnapshot(overrides: {
  phaseIndex: number;
  passedChapters: number;
  skippedChapters?: 0;
  resumedChapters?: 0;
  totalChapters: number;
  pendingExamsCount?: number;
  isScriptGateActive?: boolean;
  isPhaseExamReady?: boolean;
  phaseExamPassed?: boolean;
  activeLessonId?: string;
  customStates?: { state: LessonWithProgress["chapterState"]; pct?: number }[];
}): LearningProgressSnapshot {
  const phase = LEARNING_PHASES[overrides.phaseIndex];
  const lessons = Array.from({ length: overrides.totalChapters }, (_, idx) => {
    const custom = overrides.customStates?.[idx];
    return makeLesson(
      `lesson_${idx + 1}`,
      phase.minOrder + idx,
      custom ? custom.state : idx < overrides.passedChapters ? "passed" : "upcoming",
      custom?.pct
    );
  });
  const currentPhase: PhaseProgressSummary = {
    phase,
    lessons,
    passedChapters: overrides.passedChapters,
    skippedChapters: 0,
    resumedChapters: 0,
    totalChapters: overrides.totalChapters,
    allChaptersPassed: overrides.passedChapters === overrides.totalChapters,
    phaseExamKey: `phase_${phase.id}`,
    phaseExamPassed: overrides.phaseExamPassed ?? false,
    phaseExamNeedsRemediation: false,
    phaseExamBestScore: null,
    isPhaseExamReady: overrides.isPhaseExamReady ?? false,
    isPhaseExamEarly: false,
    isPhaseUnlocked: true,
    isPhaseExamUnlocked: false,
    phaseExamLockMessageNl: null,
  };
  return {
    phases: [currentPhase],
    currentPhase,
    primaryAction: null,
    activeLessonId: overrides.activeLessonId ?? lessons[0]?.id ?? null,
    activePhaseExamKey: null,
    openPhaseExam: null,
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

interface RenderedNode {
  props: Record<string, unknown>;
  children: (RenderedNode | string)[] | null;
}

function collectStyles(node: unknown): ViewStyle[] {
  const { props, children } = node as RenderedNode;
  return [
    StyleSheet.flatten(props.style as ViewStyle) ?? {},
    ...(children ?? []).flatMap((child) => (typeof child === "string" ? [] : collectStyles(child))),
  ];
}

describe("CourseProgressStrip", () => {
  beforeEach(() => {
    useAppStore.setState({ themeMode: "light" });
  });

  test("renders the short phase title with no normal-progress subtext and 8px pill segments", async () => {
    const snapshot = makeSnapshot({
      phaseIndex: 0,
      passedChapters: 2,
      skippedChapters: 0,
      resumedChapters: 0,
      totalChapters: 4,
    });
    const { getByText, queryByText, toJSON } = await render(
      <CourseProgressStrip progress={snapshot} onPress={jest.fn()} />
    );

    expect(getByText("Fase 2", { includeHiddenElements: true })).toBeTruthy();
    expect(getByText("2/4", { includeHiddenElements: true })).toBeTruthy();
    expect(queryByText("Eerste gesprekken", { includeHiddenElements: true })).toBeNull();
    expect(queryByText(/Nog 2/i, { includeHiddenElements: true })).toBeNull();

    const serialized = JSON.stringify(toJSON());
    expect(serialized).toContain('"height":8');
    expect(serialized).toContain('"borderRadius":4');
  });

  test("renders calm exam status line only for pending exams, phase exam ready, or passed", async () => {
    const pendingSnapshot = makeSnapshot({
      phaseIndex: 5,
      passedChapters: 3,
      skippedChapters: 0,
      resumedChapters: 0,
      totalChapters: 5,
      pendingExamsCount: 2,
    });
    const pendingRender = await render(
      <CourseProgressStrip progress={pendingSnapshot} onPress={jest.fn()} />
    );
    expect(pendingRender.getByText("Fase 7", { includeHiddenElements: true })).toBeTruthy();
    expect(
      pendingRender.getByText("2 toetsen klaar", { includeHiddenElements: true })
    ).toBeTruthy();
    expect(pendingRender.getByRole("button").props.accessibilityLabel).toBe(
      "Fase 7: Verdieping alledaags leven, 3 van 5 hoofdstukken gehaald, 2 toetsen klaar"
    );

    const readySnapshot = makeSnapshot({
      phaseIndex: 0,
      passedChapters: 4,
      skippedChapters: 0,
      resumedChapters: 0,
      totalChapters: 4,
      isPhaseExamReady: true,
    });
    const readyRender = await render(
      <CourseProgressStrip progress={readySnapshot} onPress={jest.fn()} />
    );
    expect(readyRender.getByText("Fasetoets klaar", { includeHiddenElements: true })).toBeTruthy();

    const passedSnapshot = makeSnapshot({
      phaseIndex: 0,
      passedChapters: 4,
      skippedChapters: 0,
      resumedChapters: 0,
      totalChapters: 4,
      phaseExamPassed: true,
    });
    const passedRender = await render(
      <CourseProgressStrip progress={passedSnapshot} onPress={jest.fn()} />
    );
    expect(passedRender.getByText("Fase behaald", { includeHiddenElements: true })).toBeTruthy();
  });

  test("distinguishes ready_for_exam/needs_remediation (80%) and in_progress (18-68%) honestly within one olive family (Guardrail #8)", async () => {
    const theme = buildSuryoyeTheme("light");
    const snapshot = makeSnapshot({
      phaseIndex: 0,
      passedChapters: 1,
      skippedChapters: 0,
      resumedChapters: 0,
      totalChapters: 4,
      customStates: [
        { state: "passed", pct: 100 },
        { state: "ready_for_exam", pct: 100 },
        { state: "in_progress", pct: 45 },
        { state: "upcoming", pct: 0 },
      ],
    });
    const { toJSON } = await render(
      <CourseProgressStrip progress={snapshot} onPress={jest.fn()} />
    );

    const serialized = JSON.stringify(toJSON());
    expect(serialized).toContain('"width":"80%"');
    expect(serialized).toContain('"width":"45%"');
    expect(serialized).toContain(theme.oliveIndicator);
    expect(serialized).toContain(theme.border);
    expect(serialized).not.toContain(theme.borderStrong);
    expect(serialized).not.toContain(theme.primaryText);
  });

  test.each(["light", "dark"] as const)(
    "renders elevated Bento SurfaceCard with single-family olive and quiet border tracks (%s mode)",
    async (mode) => {
      useAppStore.setState({ themeMode: mode });
      const theme = buildSuryoyeTheme(mode);
      const snapshot = makeSnapshot({
        phaseIndex: 0,
        passedChapters: 0,
        skippedChapters: 0,
        resumedChapters: 0,
        totalChapters: 4,
        isScriptGateActive: true,
      });

      const { getByRole, getByText, toJSON } = await render(
        <CourseProgressStrip progress={snapshot} onPress={jest.fn()} />
      );

      expect(getByText("Fase 1", { includeHiddenElements: true })).toBeTruthy();
      expect(getByText("0/6", { includeHiddenElements: true })).toBeTruthy();

      const card = getByRole("button");
      const cardStyle = StyleSheet.flatten(card.props.style as never) as {
        flex?: number;
        minWidth?: number;
        overflow?: string;
        backgroundColor?: string;
        borderColor?: string;
      };
      expect(cardStyle.flex).toBe(1);
      expect(cardStyle.minWidth).toBe(0);
      expect(cardStyle.overflow).toBe("hidden");
      expect(cardStyle.backgroundColor).toBe(theme.surfaceElevated);
      expect(cardStyle.borderColor).toBe(theme.border);

      // The first script lesson is next: outlined and lightly tinted, with no fill yet.
      const segments = collectStyles(toJSON()).filter((st) => st.flex === 1 && st.height);
      expect(segments[0]).toMatchObject({
        borderWidth: 1.5,
        borderColor: theme.oliveIndicator,
        backgroundColor: theme.oliveSoft,
      });
      expect(segments.slice(1).map((st) => st.backgroundColor)).toEqual(
        Array(5).fill(theme.border)
      );
    }
  );

  test("an unopened chapter shows only the words known from earlier chapters", async () => {
    const snapshot = makeSnapshot({
      phaseIndex: 1,
      passedChapters: 0,
      totalChapters: 4,
      customStates: [{ state: "in_progress", pct: 10 }],
    });
    snapshot.currentPhase!.lessons[0].knownFromEarlier = 1;
    const { toJSON } = await render(
      <CourseProgressStrip progress={snapshot} onPress={jest.fn()} />
    );
    expect(collectStyles(toJSON()).map((style) => style.width)).toContain("10%");

    // A later chapter that shares words with earlier ones is not in progress yet.
    snapshot.activeLessonId = "lesson_2";
    const later = await render(<CourseProgressStrip progress={snapshot} onPress={jest.fn()} />);
    expect(collectStyles(later.toJSON()).map((style) => style.width)).not.toContain("10%");
  });

  test("marks only the active chapter segment, and none once it is passed", async () => {
    const theme = buildSuryoyeTheme("light");
    const countActiveBorders = async (activeLessonId: string, phaseExamPassed = false) => {
      const snapshot = makeSnapshot({
        phaseIndex: 0,
        passedChapters: phaseExamPassed ? 4 : 1,
        totalChapters: 4,
        activeLessonId,
        phaseExamPassed,
      });
      const { toJSON } = await render(
        <CourseProgressStrip progress={snapshot} onPress={jest.fn()} />
      );
      const styles = collectStyles(toJSON());
      expect(styles.filter((s) => s.borderColor === theme.primaryIndicator)).toHaveLength(0);
      return styles.filter((s) => s.borderColor === theme.oliveIndicator).length;
    };

    expect(await countActiveBorders("lesson_2")).toBe(1);
    expect(await countActiveBorders("lesson_1")).toBe(0);
    expect(await countActiveBorders("lesson_4", true)).toBe(0);
  });

  test("draws an active chapter with progress without an outline", async () => {
    const theme = buildSuryoyeTheme("light");
    const snapshot = makeSnapshot({
      phaseIndex: 0,
      passedChapters: 0,
      totalChapters: 4,
      customStates: [{ state: "in_progress", pct: 45 }],
    });
    const { toJSON } = await render(
      <CourseProgressStrip progress={snapshot} onPress={jest.fn()} />
    );
    expect(collectStyles(toJSON()).filter((s) => s.borderWidth === 1.5)).toHaveLength(0);
    expect(JSON.stringify(toJSON())).toContain(theme.oliveIndicator);
  });

  test.each([
    [0, 4, 4],
    [2, 6, 3],
  ])("phase %i with %i chapters keeps segments %idp apart", async (idx, n, gap) => {
    const snapshot = makeSnapshot({ phaseIndex: idx, passedChapters: 0, totalChapters: n });
    const { toJSON } = await render(
      <CourseProgressStrip progress={snapshot} onPress={jest.fn()} />
    );
    const row = collectStyles(toJSON()).find((s) => s.flexDirection === "row" && s.gap === gap);
    expect(row).toMatchObject({ alignItems: "center" });
  });

  test.each([
    [2, 6, [3]],
    [0, 4, []],
  ])("phase %i with %i chapters leaves extra space before blocks at %j", async (idx, n, starts) => {
    const snapshot = makeSnapshot({ phaseIndex: idx, passedChapters: 0, totalChapters: n });
    const { toJSON } = await render(
      <CourseProgressStrip progress={snapshot} onPress={jest.fn()} />
    );
    const tracks = collectStyles(toJSON()).filter(
      (s) => s.flex === 1 && s.height === 6 + (n < 5 ? 2 : 0)
    );
    expect(tracks).toHaveLength(n);
    expect(tracks.flatMap((s, i) => (s.marginLeft ? [i] : []))).toEqual(starts);
  });
});
