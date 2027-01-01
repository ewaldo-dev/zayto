import { fireEvent, render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { getLearningPath } from "../../../src/engine/learningPathMeta";
import type { PhaseChapter, PhaseProgressSummary } from "../../../src/engine/learningProgress";
import { getChapterStories } from "../../../src/features/chapter-story/model/chapterStoryModel";
import { ChapterStoryPathRow } from "../../../src/features/learning-path/components/ChapterStoryPathRow";
import { LearnPathPhaseSection } from "../../../src/features/learning-path/components/LearnPathPhaseSection";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

const CHAPTER_STORIES = getChapterStories();

const LEARNING_PHASES = getLearningPath().phases;

// The active card draws lava, which pauses when its screen is out of view.
jest.mock("expo-router", () => ({ useIsFocused: () => true }));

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

const CHAPTER_TITLES: Record<number, string> = {
  11: "Bouwen & wonen",
  12: "Koken & ingrediënten",
  14: "Hoe voel je je?",
};

function makePassedLesson(orderIndex: number): PhaseChapter {
  return {
    id: `lesson_${orderIndex}`,
    slug: `lesson-${orderIndex}`,
    orderIndex,
    titleNl: CHAPTER_TITLES[orderIndex] ?? `Les ${orderIndex}`,
    titleSuraytSerto: "ܫܠܳܡܳܐ",
    titleSuraytLat: "shlomo",
    locationTheme: "Midyat",
    coursePart: 1,
    sourceSection: `1.${orderIndex}`,
    descriptionNl: "Testles",
    totalWords: 10,
    learnedWords: 10,
    knownFromEarlier: 0,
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
      isPhaseExamUnlocked: true,
      phaseExamLockMessageNl: null,
    };

    const { getByText, getByRole } = await render(
      <LearnPathPhaseSection
        phaseSummary={phaseSummary}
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
      titleNl: "Voorstellen & hoe gaat het?",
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
      isPhaseExamUnlocked: false,
      phaseExamLockMessageNl: null,
    };

    const { getByText } = await render(
      <LearnPathPhaseSection
        phaseSummary={phaseSummary}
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
      isPhaseExamUnlocked: true,
      phaseExamLockMessageNl: null,
    };

    const { getByText, getAllByRole } = await render(
      <LearnPathPhaseSection
        phaseSummary={phaseSummary}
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

describe("LearnPathPhaseSection (blocks)", () => {
  function makeOpenLesson(orderIndex: number, overrides: Partial<PhaseChapter> = {}) {
    return {
      ...makePassedLesson(orderIndex),
      examPassed: false,
      hasAttemptedExam: false,
      bestExamScore: null,
      learnedWords: 0,
      progressPercent: 0,
      chapterState: "upcoming" as const,
      displayStatus: "available" as const,
      ...overrides,
    };
  }

  function renderPhase(options: {
    phaseIndex?: number;
    lessons: PhaseChapter[];
    activeLessonId?: string | null;
    activePhaseExamKey?: string | null;
    phaseExamPassed?: boolean;
    onMeasureActiveRow?: jest.Mock;
  }) {
    const phase = LEARNING_PHASES[options.phaseIndex ?? 2];
    const { lessons, phaseExamPassed = false } = options;
    const passedChapters = lessons.filter((l) => l.displayStatus === "passed").length;
    const allChaptersPassed = passedChapters === lessons.length;
    return render(
      <LearnPathPhaseSection
        phaseSummary={{
          phase,
          lessons,
          passedChapters,
          skippedChapters: lessons.filter((l) => l.displayStatus === "skipped").length,
          resumedChapters: lessons.filter((l) => l.isResumed).length,
          totalChapters: lessons.length,
          allChaptersPassed,
          phaseExamKey: `phase_${phase.id}`,
          phaseExamPassed,
          phaseExamNeedsRemediation: false,
          phaseExamBestScore: null,
          isPhaseExamReady: allChaptersPassed && !phaseExamPassed,
          isPhaseUnlocked: true,
          isPhaseExamEarly: false,
          isPhaseExamUnlocked: allChaptersPassed,
          phaseExamLockMessageNl: null,
        }}
        activeLessonId={options.activeLessonId ?? null}
        activePhaseExamKey={options.activePhaseExamKey ?? null}
        isScriptGateActive={false}
        completedStories={{}}
        onTapChapter={jest.fn()}
        onTapChapterStory={jest.fn()}
        onTapPhaseExam={jest.fn()}
        onMeasureActiveRow={options.onMeasureActiveRow}
      />
    );
  }

  const SIX_LESSONS = [
    makePassedLesson(9),
    makePassedLesson(10),
    makeOpenLesson(11),
    ...[12, 13, 14].map((order) => makeOpenLesson(order, { displayStatus: "locked" })),
  ];

  test("splits the learner's six chapters into two counted blocks before one phase exam", async () => {
    const view = await renderPhase({ lessons: SIX_LESSONS, activeLessonId: "lesson_11" });

    expect(view.getByText("Blok 1: nog 1 hoofdstuk")).toBeTruthy();
    expect(view.getByText("Blok 2: 3 hoofdstukken")).toBeTruthy();
    expect(view.getAllByText(/^Fasetoets/)).toHaveLength(1);

    const serialized = JSON.stringify(view.toJSON());
    const position = (text: string) => serialized.indexOf(text);
    expect(position("Blok 2")).toBeGreaterThan(position("Bouwen & wonen"));
    expect(position("Blok 2")).toBeLessThan(position("Koken & ingrediënten"));
    expect(position("Fasetoets 4")).toBeGreaterThan(position("Hoe voel je je?"));
  });

  test("a passed phase with a resumed chapter counts no skipped chapters as still to do", async () => {
    const view = await renderPhase({
      lessons: SIX_LESSONS.map((lesson) =>
        lesson.displayStatus === "passed"
          ? lesson
          : lesson.id === "lesson_11"
            ? { ...lesson, displayStatus: "in_progress", isResumed: true }
            : { ...lesson, displayStatus: "skipped" }
      ),
      activeLessonId: "lesson_11",
      phaseExamPassed: true,
    });
    expect(view.getAllByText("Overgeslagen")).toHaveLength(3);
    expect(view.queryByText(/^Blok/)).toBeNull();
  });

  test("headers are plain text at full strength, not tappable or dimmed", async () => {
    const view = await renderPhase({ lessons: SIX_LESSONS, activeLessonId: "lesson_11" });
    const header = view.getByText("Blok 2: 3 hoofdstukken");

    expect(header.props.accessibilityRole).toBe("header");
    expect(header.props.numberOfLines).toBeUndefined();
    expect(StyleSheet.flatten(header.props.style).opacity).toBeUndefined();
    expect(view.queryByRole("button", { name: /Blok/ })).toBeNull();
  });

  test("the rail runs through a later header and starts below the first one", async () => {
    const view = await renderPhase({ lessons: SIX_LESSONS, activeLessonId: "lesson_11" });
    const theme = buildSuryoyeTheme("light");
    const [first, second] = view.getAllByTestId("path-rail-line");

    expect(StyleSheet.flatten(first.props.style)).toMatchObject({
      width: 2,
      flex: 1,
      backgroundColor: "transparent",
    });
    expect(StyleSheet.flatten(second.props.style)).toMatchObject({
      width: 2,
      flex: 1,
      backgroundColor: theme.border,
    });
  });

  test("the active row still reports its own layout to the scroll target", async () => {
    const onMeasureActiveRow = jest.fn();
    const view = await renderPhase({
      lessons: SIX_LESSONS,
      activeLessonId: "lesson_11",
      onMeasureActiveRow,
    });
    let row = view.getByRole("button", { name: /Bouwen & wonen/ });
    while (!row.props.onLayout) row = row.parent!;
    await fireEvent(row, "layout", { nativeEvent: { layout: { x: 0, y: 260, height: 90 } } });

    expect(onMeasureActiveRow).toHaveBeenCalledWith(3, 260, 90);
  });

  test("no headers for four chapters or outside the learner's phase", async () => {
    const four = await renderPhase({
      phaseIndex: 0,
      lessons: [1, 2, 3, 4].map((order) => makeOpenLesson(order)),
      activeLessonId: "lesson_1",
    });
    expect(four.queryByText(/^Blok/)).toBeNull();
    await four.unmount();

    const elsewhere = await renderPhase({ lessons: SIX_LESSONS, activeLessonId: "lesson_2" });
    expect(elsewhere.queryByText(/^Blok/)).toBeNull();
  });

  test("finished blocks stay named while the phase exam is next", async () => {
    const view = await renderPhase({
      lessons: [9, 10, 11, 12, 13, 14].map(makePassedLesson),
      activePhaseExamKey: "phase_3",
    });
    expect(view.getByText("Blok 1 klaar")).toBeTruthy();
    expect(view.getByText("Blok 2 klaar")).toBeTruthy();
  });

  test("a collapsed phase has no headers", async () => {
    const view = await renderPhase({
      lessons: [9, 10, 11, 12, 13, 14].map(makePassedLesson),
      phaseExamPassed: true,
    });
    expect(view.queryByText(/^Blok/)).toBeNull();
  });

  test("a lesson with only words known from earlier opens as Start les", async () => {
    const headStart = { learnedWords: 2, knownFromEarlier: 2, progressPercent: 20 };
    const active = await renderPhase({
      lessons: [makeOpenLesson(9, { ...headStart, chapterState: "in_progress" })],
      activeLessonId: "lesson_9",
    });
    expect(active.getByText("Je kent al 2 van de 10 woorden")).toBeTruthy();
    expect(active.getByRole("button", { name: /Start les/ })).toBeTruthy();
    await active.unmount();

    const waiting = await renderPhase({
      lessons: [makeOpenLesson(9, { ...headStart, chapterState: "in_progress" })],
    });
    expect(waiting.queryByText("20%")).toBeNull();
  });
});
