import React from "react";
import { BackHandler } from "react-native";
import { act, fireEvent, render } from "@testing-library/react-native";
import { setupTrackerDb as setupDb } from "../../setup/trackerHarness";
import { examRepository, studyContentRepository } from "../../../src/core/db/repositories";
import { examSessions } from "../../../src/db/schema";
import { SCRIPT_LESSONS } from "../../../src/features/alphabet/engine/scriptCurriculum";
import ScriptExamEntryScreen from "../../../src/features/alphabet/ScriptExamEntryScreen";

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockCanGoBack = jest.fn(() => true);

jest.mock("../../../src/db/client", () => ({
  getDb: jest.fn(),
}));

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: mockBack, canGoBack: mockCanGoBack, replace: mockReplace }),
  useLocalSearchParams: () => ({}),
  useFocusEffect: (effect: () => void) => jest.requireActual("react").useEffect(effect, [effect]),
}));

jest.mock("../../../src/features/alphabet/ScriptExamScreen", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: ({ mode }: { mode: string }) => <Text>{`EXAM ${mode}`}</Text>,
  };
});

jest.mock("lucide-react-native", () => ({
  ArrowRight: () => null,
  ClipboardCheck: () => null,
  Clock: () => null,
  LockOpen: () => null,
  ShieldCheck: () => null,
}));

const START = "Start fasetoets";

function completeLessons(count: number) {
  SCRIPT_LESSONS.slice(0, count).forEach((lesson) =>
    studyContentRepository.recordScriptLessonCompletion(lesson.id, 90, true)
  );
}

function recordExam(passed: boolean, scorePct: number) {
  examRepository.recordOutcome({
    examKey: "phase_script",
    examType: "script_phase",
    passed,
    level: "normal",
    scorePct,
    missedWordIds: ["let_1"],
  });
}

function saveSession(overrides: { questionsJson?: string; startedAt?: number } = {}) {
  examRepository.saveActiveSession({
    examKey: "phase_script",
    examType: "script_phase",
    questionsJson: JSON.stringify([
      { id: "q1", type: "serto_to_latin", pillar: "vowels", itemId: "v_a" },
    ]),
    answersJson: "[]",
    currentIndex: 0,
    leaveWarnings: 0,
    startedAt: Date.now(),
    timeLimitSec: 300,
    status: "in_progress",
    examLevel: "normal",
    ...overrides,
  });
}

describe("ScriptExamEntryScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCanGoBack.mockReturnValue(true);
  });

  test.each([0, 3])("%i lessons done: explains first, then starts the long version", async (n) => {
    const db = await setupDb();
    completeLessons(n);
    const view = await render(<ScriptExamEntryScreen />);

    expect(view.getByText("Fasetoets 1: Het schrift")).toBeTruthy();
    expect(
      view.getByText(
        "24 vragen in 6 minuten. Je hebt 18 goede antwoorden nodig, en minstens de helft per onderdeel."
      )
    ).toBeTruthy();
    expect(db.select().from(examSessions).all()).toEqual([]);

    await fireEvent.press(view.getByText(START));
    expect(view.getByText("EXAM placement")).toBeTruthy();
  });

  test("all lessons done: goes straight to the short version", async () => {
    await setupDb();
    completeLessons(6);
    const view = await render(<ScriptExamEntryScreen />);
    expect(view.getByText("EXAM phase")).toBeTruthy();
  });

  test.each([0, 6])("already passed with %i lessons done: asks before a repeat", async (n) => {
    const db = await setupDb();
    completeLessons(n);
    recordExam(true, 92);
    const view = await render(<ScriptExamEntryScreen />);

    expect(view.getByText("Gehaald op normaal, beste score 92%")).toBeTruthy();
    expect(db.select().from(examSessions).all()).toEqual([]);
    await fireEvent.press(view.getByText(START));
    expect(view.getByText("EXAM phase")).toBeTruthy();
  });

  test.each([
    ["a running session", () => saveSession()],
    ["an expired session", () => saveSession({ startedAt: Date.now() - 3_600_000 })],
    ["an open remediation", () => recordExam(false, 40)],
  ])("%s opens the exam screen, also with lessons left", async (_label, prepare) => {
    await setupDb();
    completeLessons(2);
    prepare();
    const view = await render(<ScriptExamEntryScreen />);
    expect(view.getByText("EXAM phase")).toBeTruthy();
  });

  test("a corrupt session falls back to the start screen", async () => {
    await setupDb();
    saveSession({ questionsJson: "{broken" });
    const view = await render(<ScriptExamEntryScreen />);
    expect(view.getByText(START)).toBeTruthy();
  });

  test("lessons ticked off during the exam do not switch the running version", async () => {
    await setupDb();
    const view = await render(<ScriptExamEntryScreen />);
    await fireEvent.press(view.getByText(START));
    completeLessons(6);
    await view.rerender(<ScriptExamEntryScreen />);
    expect(view.getByText("EXAM placement")).toBeTruthy();

    // Opening the exam again reads the progress anew.
    const reopened = await render(<ScriptExamEntryScreen />);
    expect(reopened.getByText("EXAM phase")).toBeTruthy();
  });

  test("a double tap on the way back leaves only once", async () => {
    await setupDb();
    const view = await render(<ScriptExamEntryScreen />);
    const back = view.getByText("Terug naar leerpad");
    await fireEvent.press(back);
    await fireEvent.press(back);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test("right after onboarding both ways back open the learning path", async () => {
    await setupDb();
    mockCanGoBack.mockReturnValue(false);
    const remove = jest.fn();
    const listen = jest.spyOn(BackHandler, "addEventListener").mockReturnValue({ remove });

    const byButton = await render(<ScriptExamEntryScreen />);
    await fireEvent.press(byButton.getByText("Terug naar leerpad"));
    expect(mockReplace).toHaveBeenLastCalledWith("/(tabs)/learn");
    await byButton.unmount();
    expect(remove).toHaveBeenCalledTimes(listen.mock.calls.length);

    mockReplace.mockClear();
    await render(<ScriptExamEntryScreen />);
    const onHardwareBack = listen.mock.calls.at(-1)![1];
    await act(async () => {
      expect(onHardwareBack({} as never)).toBe(true);
    });
    expect(mockReplace).toHaveBeenCalledWith("/(tabs)/learn");
    expect(mockBack).not.toHaveBeenCalled();
    listen.mockRestore();
  });

  test("starting the exam releases the Android back button", async () => {
    await setupDb();
    const remove = jest.fn();
    const listen = jest.spyOn(BackHandler, "addEventListener").mockReturnValue({ remove });
    const view = await render(<ScriptExamEntryScreen />);
    expect(remove.mock.calls.length).toBe(listen.mock.calls.length - 1);
    await fireEvent.press(view.getByText(START));
    expect(remove).toHaveBeenCalledTimes(listen.mock.calls.length);
    listen.mockRestore();
  });
});
