import { Alert } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import type { ActiveExamSessionSummary } from "../../../src/core/db/repositories";
import type { LearningGoal } from "../../../src/core/preferences/userPreferencesModel";
import { resolveLearningProgress } from "../../../src/engine/learningProgress";
import {
  resolveScriptPhaseSummary,
  SCRIPT_LESSONS,
} from "../../../src/features/alphabet/engine/scriptCurriculum";
import { SCRIPT_ROUNDS } from "../../../src/features/alphabet/engine/scriptRounds";
import { LearnPathPartSection } from "../../../src/features/learning-path/components/LearnPathPartSection";
import { ScriptStopsAfterChapter } from "../../../src/features/learning-path/components/LearnPathScriptRows";
import { buildCurriculumParts } from "../../../src/features/learning-path/engine/learnPathLayoutModel";
import {
  buildScriptStops,
  type ScriptStops,
} from "../../../src/features/learning-path/engine/scriptStopsModel";
import { useBesidePath } from "../../helpers/besidePath";
import { makeExamResult, makeLesson } from "../engine/learningProgressFixtures";

jest.mock("../../../src/core/db/repositories", () => ({}));
jest.mock("expo-router", () => ({ useIsFocused: () => true }));
afterEach(() => jest.restoreAllMocks());

function makeSummary(lessonsDone: number, isExamPassed = false, extraRounds = 0) {
  const firstOpen = SCRIPT_ROUNDS.filter(
    ({ lessonId }) => lessonId === SCRIPT_LESSONS[lessonsDone]?.id
  );
  const entries = SCRIPT_LESSONS.slice(0, lessonsDone).map(({ id }) => [
    id,
    { status: "completed", bestScore: 90 },
  ]);
  return resolveScriptPhaseSummary(
    Object.fromEntries(entries) as never,
    false,
    isExamPassed ? makeExamResult("phase_script") : null,
    Object.fromEntries(
      firstOpen
        .slice(0, extraRounds)
        .map(({ key }) => [key, { status: "completed", bestScore: 90 }])
    ) as never
  );
}

const handlers = {
  onOpenScriptLesson: jest.fn(),
  onRepeatLetters: jest.fn(),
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
      renderChapterExtras={({ orderIndex }, isChapterPassed, onMeasureActive) => (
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

const orders = [1, 2, 3, 4, 5, 6];
const lettersOf = (stops: ScriptStops) => orders.map((o) => stops.lettersAfter(o));

test("every letter round has one place, and the next one is known", () => {
  useBesidePath();
  const stops = buildScriptStops(makeSummary(0), "speak")!;
  expect(lettersOf(stops).map((stop) => stop?.rounds.map((r) => r.key).length ?? 0)).toEqual([
    3, 3, 3, 5, 3, 0,
  ]);
  expect(lettersOf(stops).map((stop) => stop?.state)).toEqual([
    "open",
    "later",
    "later",
    "later",
    "later",
    undefined,
  ]);
  expect(orders.filter(stops.hasExamAfter)).toEqual([5]);
  expect(stops.openOrder).toBe(1);
  expect(buildScriptStops(makeSummary(3), "speak")!.openOrder).toBe(4);
  expect(buildScriptStops(makeSummary(6), "speak")!.openOrder).toBe(5);
});

test("the line of a chapter tells what is next and how far the learner is", () => {
  useBesidePath();
  const lineOf = (lessonsDone: number, rounds: number, order: number) => {
    const stop = buildScriptStops(makeSummary(lessonsDone, false, rounds), "speak")!;
    const { titleNl, progressNl } = stop.lettersAfter(order)!;
    return [titleNl, progressNl];
  };
  expect(lineOf(0, 0, 1)).toEqual(["Letters: 3 nieuw", "0 van 3"]);
  expect(lineOf(0, 1, 1)).toEqual(["Letters: 2 nieuw", "1 van 3"]);
  expect(lineOf(1, 0, 1)).toEqual(["Letters: 3 van 3", "3 van 3"]);
  expect(lineOf(3, 0, 4)).toEqual(["Letters verbinden", "0 van 5"]);
  expect(lineOf(4, 0, 4)).toEqual(["Extra tekens: 3 nieuw", "2 van 5"]);
  expect(lineOf(5, 0, 5)).toEqual(["Klinkers: 3 nieuw", "0 van 3"]);
});

test("the list runs chapter, letters, chapter, with the exam at its own place", async () => {
  useBesidePath();
  const view = await renderPart(1);
  const all = JSON.stringify(view.toJSON());
  const places = ["Les 1", "Letters: 3 van 3", "Les 2", "0 van 3", "Les 3", "Schrifttoets", "Les 6"]
    .map((title) => all.indexOf(title)); // prettier-ignore
  expect(places).not.toContain(-1);
  expect(places).toEqual([...places].sort((a, b) => a - b));

  await fireEvent.press(view.getAllByLabelText("Letters: 3 nieuw. 0 van 3 rondes klaar")[0]);
  expect(handlers.onOpenScriptLesson).toHaveBeenCalledWith("script_02_letters_b", SCRIPT_ROUNDS[3]);
  await fireEvent.press(view.getByText("Letters: 3 van 3"));
  expect(handlers.onRepeatLetters.mock.calls[0][0].rounds).toEqual(SCRIPT_ROUNDS.slice(0, 3));
});

test("letters that come later explain themselves and point to the exam", async () => {
  useBesidePath();
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  handlers.onOpenScriptLesson.mockClear();
  const view = await renderPart(0);
  await fireEvent.press(view.getAllByText("Letters: 3 nieuw")[1]);
  expect(alert).toHaveBeenCalledTimes(1);
  expect(handlers.onOpenScriptLesson).not.toHaveBeenCalled();
});

test("a passed phase stays open as long as the next letters are in it", async () => {
  useBesidePath();
  const open = await renderPart(1, 3, [101]);
  expect(open.getByText("Letters: 3 van 3")).toBeTruthy();
  await open.unmount();
  const closed = await renderPart(3, 3, [101]);
  expect(closed.queryByText("Letters: 3 van 3")).toBeNull();
  expect(closed.getByText("Letters verbinden")).toBeTruthy();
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
