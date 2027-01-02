import { Alert, type AlertButton } from "react-native";
import { act, renderHook } from "@testing-library/react-native";
import { seedCourseLessons } from "../../setup/courseSeed";
import { setupTrackerDb as setupDb } from "../../setup/trackerHarness";
import { examRepository, studyContentRepository } from "../../../src/core/db/repositories";
import { useBesidePath } from "../../helpers/besidePath";
import { useLearnPathController } from "../../../src/features/learning-path/hooks/useLearnPathController";

const mockPush = jest.fn();
const mockFocusEffect = jest.fn();

jest.mock("../../../src/db/client", () => ({
  getDb: jest.fn(),
}));

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush }),
  useFocusEffect: (effect: () => void) => mockFocusEffect(effect),
}));

async function setupController() {
  const db = await setupDb();
  seedCourseLessons(db, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  studyContentRepository.setScriptPhaseSkipped(true);
}

async function renderController() {
  const { result } = await renderHook(() => useLearnPathController({ current: null }));
  return result.current;
}

type Controller = Awaited<ReturnType<typeof renderController>>;

function findLesson(ctrl: Controller, id: string) {
  const lesson = ctrl.progress.phases.flatMap((p) => p.lessons).find((l) => l.id === id);
  if (!lesson) throw new Error(`Missing ${id}`);
  return lesson;
}

function failPhaseExam(examKey: string) {
  examRepository.recordOutcome({
    examKey,
    examType: "phase",
    passed: false,
    level: "normal",
    scorePct: 30,
    missedWordIds: ["w_1"],
  });
}

describe("useLearnPathController lock messages", () => {
  const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);

  function getButtons(): AlertButton[] {
    return alertSpy.mock.calls[0]?.[2] ?? [];
  }

  beforeEach(() => {
    alertSpy.mockClear();
    mockPush.mockClear();
  });

  test.each(["lesson_2", "lesson_9"])("%s offers the exam that is open now", async (lessonId) => {
    await setupController();
    const ctrl = await renderController();
    ctrl.handleTapChapter(findLesson(ctrl, lessonId));

    expect(getButtons().map((b) => b.text)).toEqual(["Annuleren", "Naar Fasetoets 2"]);
    getButtons()[1].onPress?.();
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/exam/[key]",
      params: { key: "phase_1" },
    });
  });

  test("an open remediation is offered instead of the exam", async () => {
    await setupController();
    failPhaseExam("phase_1");
    const ctrl = await renderController();
    ctrl.handleTapChapter(findLesson(ctrl, "lesson_2"));

    expect(getButtons()[1].text).toBe("Oefen je fouten voor Fasetoets 2");
    getButtons()[1].onPress?.();
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/lesson/[id]",
      params: { id: "lesson_4", mode: "remediation", examKey: "phase_1" },
    });
  });

  test("the locked exam of a later phase offers the open one", async () => {
    await setupController();
    const ctrl = await renderController();
    const later = ctrl.progress.phases[2];
    ctrl.handleTapPhaseExam(
      later.phaseExamKey,
      later.isPhaseExamUnlocked,
      later.phaseExamLockMessageNl,
      false,
      "lesson_10"
    );
    expect(getButtons().map((b) => b.text)).toEqual(["Annuleren", "Naar Fasetoets 2"]);
  });

  test("a skipped chapter with every word learned never starts its exam by itself", async () => {
    await setupController();
    examRepository.recordOutcome({
      examKey: "phase_1",
      examType: "phase",
      passed: true,
      level: "normal",
      scorePct: 90,
      missedWordIds: [],
    });
    const ctrl = await renderController();
    const skipped = findLesson(ctrl, "lesson_2");
    expect(skipped.displayStatus).toBe("skipped");
    ctrl.handleTapChapter({ ...skipped, chapterState: "ready_for_exam" });

    expect(mockPush).not.toHaveBeenCalled();
    expect(getButtons().map((b) => b.text)).toEqual([
      "Annuleren",
      "Woorden opfrissen",
      "Start hoofdstuktoets",
    ]);
    getButtons()[1].onPress?.();
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/lesson/[id]",
      params: { id: "lesson_2", mode: "refresh" },
    });

    mockPush.mockClear();
    ctrl.handleTapChapter(skipped);
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/lesson/[id]", params: { id: "lesson_2" } });
  });

  test("Part 1 still open: Fasetoets 1 and the script lessons are both offered", async () => {
    await setupController();
    studyContentRepository.setScriptPhaseSkipped(false);
    const ctrl = await renderController();
    ctrl.handleTapChapter(findLesson(ctrl, "lesson_1"));

    expect(alertSpy.mock.calls[0][1]).toBe(
      "Haal eerst Fasetoets 1 (Het schrift) om Deel 2 vrij te spelen."
    );
    expect(getButtons().map((b) => b.text)).toEqual([
      "Annuleren",
      "Naar Fasetoets 1",
      "Start het schrift",
    ]);
    getButtons()[1].onPress?.();
    expect(mockPush).toHaveBeenCalledWith("/alphabet/exam");
  });

  test("Part 1 with an open remediation offers only the remediation", async () => {
    await setupController();
    studyContentRepository.setScriptPhaseSkipped(false);
    failPhaseExam("phase_script");
    const ctrl = await renderController();
    ctrl.handleTapChapter(findLesson(ctrl, "lesson_1"));
    expect(getButtons().map((b) => b.text)).toEqual(["Annuleren", "Oefen zwakke punten"]);
  });
});

test("beside the conversations, the words to write follow a script exam that was just passed", async () => {
  await setupController();
  studyContentRepository.setScriptPhaseSkipped(false);
  useBesidePath();
  const { result } = await renderHook(() => useLearnPathController({ current: null }));
  const passedChapter = { ...findLesson(result.current, "lesson_1"), displayStatus: "passed" };
  await act(async () => result.current.handleTapChapter(passedChapter as never));
  expect(result.current.selectedChapterWritableCount).toBe(0);

  studyContentRepository.setScriptPhaseSkipped(true);
  const focus = mockFocusEffect.mock.lastCall![0];
  await act(async () => {
    focus();
    focus();
  });
  expect(result.current.selectedChapterWritableCount).toBe(1);
  jest.restoreAllMocks();
});
