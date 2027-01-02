import { fireEvent, render } from "@testing-library/react-native";
import type { ActiveExamSessionSummary } from "../../../src/core/db/repositories";
import type { LearningGoal } from "../../../src/core/preferences/userPreferencesModel";
import { resolveLearningProgress } from "../../../src/engine/learningProgress";
import {
  resolveScriptPhaseSummary,
  SCRIPT_LESSONS,
} from "../../../src/features/alphabet/engine/scriptCurriculum";
import { LearnPathPartSection } from "../../../src/features/learning-path/components/LearnPathPartSection";
import { ScriptStopsAfterChapter } from "../../../src/features/learning-path/components/LearnPathScriptRows";
import { buildCurriculumParts } from "../../../src/features/learning-path/engine/learnPathLayoutModel";
import { buildScriptStops } from "../../../src/features/learning-path/engine/scriptStopsModel";
import { useBesidePath } from "../../helpers/besidePath";
import { makeExamResult, makeLesson } from "../engine/learningProgressFixtures";

jest.mock("../../../src/core/db/repositories", () => ({}));
jest.mock("expo-router", () => ({ useIsFocused: () => true }));
afterEach(() => jest.restoreAllMocks());

function makeSummary(lessonsDone: number, isExamPassed = false) {
  const entries = SCRIPT_LESSONS.slice(0, lessonsDone).map(({ id }) => [
    id,
    { status: "completed", bestScore: 90 },
  ]);
  return resolveScriptPhaseSummary(
    Object.fromEntries(entries) as never,
    false,
    isExamPassed ? makeExamResult("phase_script") : null
  );
}

const handlers = {
  onOpenScriptLesson: jest.fn(),
  onOpenCompletedLesson: jest.fn(),
  onOpenPhaseExam: jest.fn(),
  onOpenRemediation: jest.fn(),
};

/** Draws the first part of the test path the way the screen does. */
async function renderPart(
  lessonsDone: number,
  passedChapters = 0,
  passedPhases: number[] = [],
  sessions: ActiveExamSessionSummary[] = [],
  onMeasureActiveInPart = jest.fn()
) {
  const summary = makeSummary(lessonsDone);
  const chapters = Array.from({ length: 6 }, (_, idx) =>
    makeLesson(
      idx + 1,
      idx < passedChapters ? { learnedWords: 10, isPractised: true, examPassed: true } : {}
    )
  );
  const results = Object.fromEntries(
    passedPhases.map((id) => [`phase_${id}`, makeExamResult(`phase_${id}`)])
  );
  const progress = resolveLearningProgress(chapters, results, sessions, 0, summary, "speak");
  const stops = buildScriptStops(summary, "speak")!;
  return render(
    <LearnPathPartSection
      part={buildCurriculumParts(progress)[0]}
      activeLessonId={progress.activeLessonId}
      activePhaseExamKey={progress.activePhaseExamKey}
      isScriptGateActive={false}
      completedStories={{}}
      onTapChapter={jest.fn()}
      onTapChapterStory={jest.fn()}
      onTapPhaseExam={jest.fn()}
      onMeasureActiveInPart={onMeasureActiveInPart}
      renderScriptStops={(orderIndex, isChapterPassed, onMeasureActive) => (
        <ScriptStopsAfterChapter
          orderIndex={orderIndex}
          isChapterPassed={isChapterPassed}
          stops={stops}
          summary={summary}
          handlers={handlers}
          isExamActive={progress.activePhaseExamKey === "phase_script"}
          onMeasureActive={onMeasureActive}
        />
      )}
      openScriptOrder={stops.openOrder}
    />
  );
}

test("the script has its own section on the current path, for reading and writing, and when passed", () => {
  const goals: LearningGoal[] = ["speak", "read_write"];
  for (const goal of goals) expect(buildScriptStops(makeSummary(0), goal)).toBeNull();
  useBesidePath();
  expect(buildScriptStops(makeSummary(0), "read_write")).toBeNull();
  expect(buildScriptStops(makeSummary(2, true), "speak")).toBeNull();
  expect(buildScriptStops(makeSummary(0), "speak")).not.toBeNull();
});

test("every script step has one place, and the next one is known", () => {
  useBesidePath();
  const orders = [1, 2, 3, 4, 5, 6];
  const stops = buildScriptStops(makeSummary(0), "speak")!;
  expect(orders.map((o) => stops.lessonsAfter(o).map((i) => i.lesson.order))).toEqual([
    [1],
    [2],
    [3],
    [4, 5],
    [6],
    [],
  ]);
  expect(orders.filter(stops.hasExamAfter)).toEqual([5]);
  expect(stops.openOrder).toBe(1);
  expect(buildScriptStops(makeSummary(3), "speak")!.openOrder).toBe(4);
  expect(buildScriptStops(makeSummary(6), "speak")!.openOrder).toBe(5);
});

test("the list runs chapter, script lesson, chapter, with the exam at its own place", async () => {
  useBesidePath();
  const view = await renderPart(0);
  const all = JSON.stringify(view.toJSON());
  const titles = [
    "Les 1",
    `Schriftles 1: ${SCRIPT_LESSONS[0].dashboardTitleNl}`,
    "Les 2",
    `Schriftles 2: ${SCRIPT_LESSONS[1].dashboardTitleNl}`,
    "Les 3",
    "Les 5",
    "Schriftles 6",
    "Schrifttoets",
    "Les 6",
  ];
  const places = titles.map((title) => all.indexOf(title));
  expect(places).not.toContain(-1);
  expect(places).toEqual([...places].sort((a, b) => a - b));

  await fireEvent.press(view.getByText(titles[1]));
  expect(handlers.onOpenScriptLesson).toHaveBeenCalledWith("script_01_letters_a");
});

test("a passed phase stays open as long as the next script step is in it", async () => {
  useBesidePath();
  const open = await renderPart(1, 3, [101]);
  expect(open.getByText(/Schriftles 2/)).toBeTruthy();
  await open.unmount();
  const closed = await renderPart(3, 3, [101]);
  expect(closed.queryByText(/Schriftles 2/)).toBeNull();
  expect(closed.getByText(/Schriftles 4/)).toBeTruthy();
});

test("a script exam that is half done is the active card, and the list can scroll to it", async () => {
  useBesidePath();
  const session: ActiveExamSessionSummary = {
    examKey: "phase_script",
    examType: "phase",
    currentIndex: 2,
    totalQuestions: 20,
    leaveWarnings: 0,
    startedAt: 0,
    timeLimitSec: 600,
    status: "in_progress",
  };
  const onMeasure = jest.fn();
  const view = await renderPart(6, 5, [101], [session], onMeasure);
  const layoutOf = (y: number) => ({
    nativeEvent: { layout: { x: 0, y, width: 320, height: 90 } },
  });
  await fireEvent(view.getByText(/Familie/), "layout", layoutOf(100));
  await fireEvent(view.getByText("20 vragen, 4 pijlers"), "layout", layoutOf(40));
  expect(onMeasure).toHaveBeenLastCalledWith(1, 140, 90);
  await view.unmount();
  expect((await renderPart(6, 5, [101])).queryByText("20 vragen, 4 pijlers")).toBeNull();
});
