import React from "react";
import { BackHandler } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { seedCourseLessons } from "../../setup/courseSeed";
import { useBesidePath } from "../../helpers/besidePath";
import { setupTrackerDb as setupDb } from "../../setup/trackerHarness";
import {
  examRepository,
  lessonRepository,
  studyContentRepository,
} from "../../../src/core/db/repositories";
import { examSessions } from "../../../src/db/schema";
import ExamEntryScreen from "../../../src/features/exam/ExamEntryScreen";

const mockParams = jest.fn((): { key: string } => ({ key: "phase_1" }));
const mockBack = jest.fn();
const mockExamScreen = jest.fn();

jest.mock("../../../src/db/client", () => ({
  getDb: jest.fn(),
}));

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: mockBack, canGoBack: () => true, replace: jest.fn() }),
  useLocalSearchParams: () => mockParams(),
  useFocusEffect: (effect: () => void) => jest.requireActual("react").useEffect(effect, [effect]),
}));

jest.mock("../../../src/features/exam/ExamScreen", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: unknown) => {
      mockExamScreen(props);
      return <Text>EXAM SCREEN</Text>;
    },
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

async function setupCourse() {
  const db = await setupDb();
  seedCourseLessons(db, [1, 2, 3, 4, 5, 6, 7, 8]);
  studyContentRepository.setScriptPhaseSkipped(true);
  return db;
}

function saveSession(overrides: { questionsJson?: string; startedAt?: number } = {}) {
  examRepository.saveActiveSession({
    examKey: "phase_1",
    examType: "phase",
    questionsJson: JSON.stringify([
      { id: "q1", type: "audio_only", pillar: "listening", word: { id: "w_1" } },
    ]),
    answersJson: "[]",
    currentIndex: 0,
    leaveWarnings: 0,
    startedAt: Date.now(),
    timeLimitSec: 420,
    status: "in_progress",
    examLevel: "normal",
    ...overrides,
  });
}

function recordPhaseExam(examKey: string, passed: boolean) {
  examRepository.recordOutcome({
    examKey,
    examType: "phase",
    passed,
    level: "normal",
    scorePct: passed ? 90 : 30,
    missedWordIds: ["w_1"],
  });
}

describe("ExamEntryScreen", () => {
  beforeEach(() => {
    mockBack.mockClear();
    mockParams.mockReturnValue({ key: "phase_1" });
  });

  test("explains the consequences first and starts nothing before the learner confirms", async () => {
    const db = await setupCourse();
    const view = await render(<ExamEntryScreen />);

    expect(
      view.getByText(
        "20 vragen in 7 minuten. Je hebt 15 goede antwoorden nodig, en minstens de helft per onderdeel."
      )
    ).toBeTruthy();
    expect(view.queryByText("EXAM SCREEN")).toBeNull();
    expect(db.select().from(examSessions).all()).toEqual([]);
    expect(examRepository.getResult("phase_1")).toBeNull();

    await fireEvent.press(view.getByText(START));
    expect(view.getByText("EXAM SCREEN")).toBeTruthy();
  });

  test("a double tap on the way back leaves only once", async () => {
    await setupCourse();
    const view = await render(<ExamEntryScreen />);
    const back = view.getByText("Terug naar leerpad");
    await fireEvent.press(back);
    await fireEvent.press(back);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test("the Android back button leaves the start screen like the button does", async () => {
    await setupCourse();
    const listen = jest.spyOn(BackHandler, "addEventListener");
    await render(<ExamEntryScreen />);
    expect(listen.mock.calls.at(-1)![1]({} as never)).toBe(true);
    expect(mockBack).toHaveBeenCalledTimes(1);
    listen.mockRestore();
  });

  test("another exam on the same route asks for its own confirmation", async () => {
    await setupCourse();
    const view = await render(<ExamEntryScreen />);
    await fireEvent.press(view.getByText(START));

    recordPhaseExam("phase_1", true);
    mockParams.mockReturnValue({ key: "phase_2" });
    await view.rerender(<ExamEntryScreen />);

    expect(view.queryByText("EXAM SCREEN")).toBeNull();
    await fireEvent.press(view.getByText(START));
    expect(view.getByText("EXAM SCREEN")).toBeTruthy();
  });

  test.each([
    ["a running session", () => saveSession()],
    ["an expired session", () => saveSession({ startedAt: Date.now() - 3_600_000 })],
    ["an open remediation", () => recordPhaseExam("phase_1", false)],
  ])("%s goes straight to the exam screen", async (_label, prepare) => {
    await setupCourse();
    prepare();
    const view = await render(<ExamEntryScreen />);
    expect(view.getByText("EXAM SCREEN")).toBeTruthy();
    expect(view.queryByText(START)).toBeNull();
  });

  test("a corrupt session falls back to the start screen", async () => {
    await setupCourse();
    saveSession({ questionsJson: "{broken" });
    const view = await render(<ExamEntryScreen />);
    expect(view.getByText(START)).toBeTruthy();
  });

  test.each([
    ["phase_1", START],
    ["chapter_lesson_1", "Start hoofdstuktoets"],
  ])("a repeat of %s waits for a confirmation without reading all progress", async (key, start) => {
    await setupCourse();
    recordPhaseExam(key, true);
    mockParams.mockReturnValue({ key });
    const readAll = jest.spyOn(lessonRepository, "getAllWithProgress");
    const view = await render(<ExamEntryScreen />);

    expect(view.getByText("Gehaald op normaal, beste score 90%")).toBeTruthy();
    expect(view.queryByText("EXAM SCREEN")).toBeNull();
    await fireEvent.press(view.getByText(start));
    expect(view.getByText("EXAM SCREEN")).toBeTruthy();
    expect(readAll).not.toHaveBeenCalled();
    readAll.mockRestore();
  });

  test("a first chapter exam and an open session never read all progress", async () => {
    await setupCourse();
    const readAll = jest.spyOn(lessonRepository, "getAllWithProgress");
    mockParams.mockReturnValue({ key: "chapter_lesson_1" });
    await (await render(<ExamEntryScreen />)).unmount();
    saveSession();
    mockParams.mockReturnValue({ key: "phase_1" });
    await render(<ExamEntryScreen />);
    expect(readAll).not.toHaveBeenCalled();
    readAll.mockRestore();
  });

  test.each(["phase_script", "chapter_lesson_1", "phase_2"])(
    "%s never shows the start screen",
    async (key) => {
      await setupCourse();
      mockParams.mockReturnValue({ key });
      const view = await render(<ExamEntryScreen />);
      expect(view.queryByText(START)).toBeNull();
    }
  );

  test("Part 1 still open: the exam screen shows its lock", async () => {
    await setupCourse();
    studyContentRepository.setScriptPhaseSkipped(false);
    const view = await render(<ExamEntryScreen />);
    expect(view.queryByText(START)).toBeNull();
  });
});

describe("the start screen on the path with mixed exams", () => {
  const CHAPTER = { key: "chapter_lesson_1" };

  async function setupBeside(key: string) {
    const db = await setupDb();
    seedCourseLessons(db, [1], 14);
    useBesidePath();
    mockParams.mockReturnValue({ key });
    return db;
  }

  beforeEach(() => mockExamScreen.mockClear());
  afterEach(() => jest.restoreAllMocks());

  test("a new chapter exam shows its real parts, and leaving stores nothing", async () => {
    const db = await setupBeside(CHAPTER.key);
    const view = await render(<ExamEntryScreen />);
    expect(
      view.getByText(/^12 vragen in 4 minuten\. Je hebt 9 goede antwoorden nodig/)
    ).toBeTruthy();
    expect(view.getByText("Zelf maken")).toBeTruthy();
    expect(view.getByText("Nog zonder Serto: je leert de letters nog.")).toBeTruthy();
    expect(view.queryByText("Serto lezen")).toBeNull();
    await fireEvent.press(view.getByText("Terug naar leerpad"));
    expect(mockExamScreen).not.toHaveBeenCalled();
    expect(db.select().from(examSessions).all()).toEqual([]);
  });

  test("the exam screen gets exactly the exam that was described", async () => {
    await setupBeside(CHAPTER.key);
    const view = await render(<ExamEntryScreen />);
    await fireEvent.press(view.getByText("Start hoofdstuktoets"));
    const { prepared } = mockExamScreen.mock.calls[0][0];
    expect(prepared).toMatchObject({ examKey: CHAPTER.key, timeLimitSec: 240 });
    expect(prepared.questions).toHaveLength(12);
  });
});
