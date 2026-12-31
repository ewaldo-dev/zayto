import { fireEvent, render } from "@testing-library/react-native";
import { LessonSummaryView } from "../../../src/features/lesson/components/LessonSummaryView";
import { resolveLessonCompletionState } from "../../../src/features/lesson/model/lessonCompletionModel";

jest.mock("lucide-react-native", () => ({
  ArrowRight: () => null,
  Award: () => null,
  ChevronRight: () => null,
  CircleCheck: () => null,
  ClipboardCheck: () => null,
  Flame: () => null,
  RotateCcw: () => null,
  Sparkles: () => null,
  Target: () => null,
}));

const baseSnapshot = {
  lessonId: "lesson_03_slomo",
  lessonTitleNl: "Hallo & bedankt",
  roundNumber: 5,
  totalRounds: 5,
  totalWords: 20,
  learnedWords: 20,
  examPassed: false,
  needsRemediation: false,
  isLocked: false,
  lockMessageNl: null,
  activeExamSession: null,
};

describe("LessonSummaryView", () => {
  test("renders Start hoofdstuktoets and stats after final learning round", async () => {
    const onPrimary = jest.fn();
    const onSecondary = jest.fn();
    const resolution = resolveLessonCompletionState({ mode: "normal", snapshot: baseSnapshot });

    const { getByText } = await render(
      <LessonSummaryView
        resolution={resolution}
        wordCount={4}
        correctCount={92}
        totalCount={100}
        isEarned
        sessionXp={55}
        onPrimaryAction={onPrimary}
        onSecondaryAction={onSecondary}
      />
    );

    expect(getByText("Alle woorden geleerd!")).toBeTruthy();
    expect(getByText("Start hoofdstuktoets")).toBeTruthy();
    expect(getByText("Terug naar leerpad")).toBeTruthy();
    expect(getByText("4")).toBeTruthy();
    expect(getByText("92%")).toBeTruthy();
    expect(getByText("+55")).toBeTruthy();
    expect(getByText("Dagdoel")).toBeTruthy();

    await fireEvent.press(getByText("Start hoofdstuktoets"));
    expect(onPrimary).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByText("Terug naar leerpad"));
    expect(onSecondary).toHaveBeenCalledTimes(1);
  });

  describe("mistakes of this lesson", () => {
    const renderWith = (missedWords?: { openCount: number; practicedCount: number }) => {
      const openPractice = jest.fn();
      const snapshot = { ...baseSnapshot, roundNumber: 1, learnedWords: 4 };
      const view = render(
        <LessonSummaryView
          resolution={resolveLessonCompletionState({ mode: "normal", snapshot })}
          completionSnapshot={snapshot}
          wordCount={4}
          correctCount={3}
          totalCount={4}
          isEarned
          sessionXp={40}
          missedWords={missedWords && { ...missedWords, openPractice }}
          onPrimaryAction={jest.fn()}
          onSecondaryAction={jest.fn()}
        />
      );
      return { view, openPractice };
    };

    test.each([
      [1, "Oefen 1 gemist woord"],
      [3, "Oefen 3 gemiste woorden"],
    ])("%i open: one button between the main action and the way out", async (openCount, label) => {
      const { view, openPractice } = renderWith({ openCount, practicedCount: 0 });
      const { getAllByRole, getByText } = await view;
      expect(getAllByRole("button").map((button) => button.props.accessibilityLabel)).toEqual([
        "Volgende ronde",
        label,
        "Terug naar leerpad",
      ]);
      await fireEvent.press(getByText(label));
      expect(openPractice).toHaveBeenCalledTimes(1);
    });

    test.each([
      [1, "1 gemist woord geoefend"],
      [3, "3 gemiste woorden geoefend"],
    ])("%i practised: a line confirms it and the button is gone", async (practicedCount, text) => {
      const { getByText, queryByText } = await renderWith({ openCount: 0, practicedCount }).view;
      expect(getByText(text)).toBeTruthy();
      expect(queryByText(/^Oefen/)).toBeNull();
    });

    test("a lesson without mistakes looks as before", async () => {
      const { queryByText } = await renderWith({ openCount: 0, practicedCount: 0 }).view;
      expect(queryByText(/gemist/)).toBeNull();
    });
  });

  test("hides duplicate exit button when chapter exam is already passed", async () => {
    const resolution = resolveLessonCompletionState({
      mode: "normal",
      snapshot: { ...baseSnapshot, examPassed: true },
    });

    const { getByText, queryByText } = await render(
      <LessonSummaryView
        resolution={resolution}
        wordCount={4}
        correctCount={100}
        totalCount={100}
        isEarned
        sessionXp={30}
        onPrimaryAction={jest.fn()}
        onSecondaryAction={jest.fn()}
      />
    );

    expect(getByText("Hoofdstuk al behaald!")).toBeTruthy();
    expect(getByText("Terug naar leerpad")).toBeTruthy();
    expect(queryByText("Terug")).toBeNull();
  });

  test("hides stats row and offers Snel opfrissen on entry shortcut", async () => {
    const onSecondary = jest.fn();
    const resolution = resolveLessonCompletionState({
      mode: "normal",
      snapshot: baseSnapshot,
      isEntryShortcut: true,
    });

    const { getByText, queryByText } = await render(
      <LessonSummaryView
        resolution={resolution}
        wordCount={4}
        correctCount={100}
        totalCount={100}
        isEarned
        sessionXp={0}
        onPrimaryAction={jest.fn()}
        onSecondaryAction={onSecondary}
      />
    );

    expect(getByText("Alle woorden al geleerd")).toBeTruthy();
    expect(queryByText("Woorden")).toBeNull();
    expect(queryByText("Goed")).toBeNull();
    expect(queryByText("XP")).toBeNull();
    expect(getByText("Snel opfrissen")).toBeTruthy();

    await fireEvent.press(getByText("Snel opfrissen"));
    expect(onSecondary).toHaveBeenCalledTimes(1);
  });

  test("disables action buttons while transitioning", async () => {
    const onPrimary = jest.fn();
    const onSecondary = jest.fn();
    const resolution = resolveLessonCompletionState({ mode: "normal", snapshot: baseSnapshot });

    const { getByLabelText } = await render(
      <LessonSummaryView
        resolution={resolution}
        wordCount={4}
        correctCount={80}
        totalCount={100}
        isEarned
        sessionXp={40}
        isTransitioning
        onPrimaryAction={onPrimary}
        onSecondaryAction={onSecondary}
      />
    );

    await fireEvent.press(getByLabelText("Start hoofdstuktoets"));
    await fireEvent.press(getByLabelText("Terug naar leerpad"));

    expect(onPrimary).not.toHaveBeenCalled();
    expect(onSecondary).not.toHaveBeenCalled();
  });

  test("renders chapter GoalProgressCard when completionSnapshot is provided", async () => {
    const midSnapshot = {
      ...baseSnapshot,
      roundNumber: 4,
      totalRounds: 5,
      learnedWords: 16,
    };
    const resolution = resolveLessonCompletionState({ mode: "normal", snapshot: midSnapshot });

    const { getByText } = await render(
      <LessonSummaryView
        resolution={resolution}
        completionSnapshot={midSnapshot}
        wordCount={4}
        correctCount={100}
        totalCount={100}
        isEarned
        sessionXp={45}
        onPrimaryAction={jest.fn()}
        onSecondaryAction={jest.fn()}
      />
    );

    expect(getByText("Hoofdstukvoortgang")).toBeTruthy();
    expect(getByText("16 / 20 woorden")).toBeTruthy();
    expect(getByText("Nog 1 ronde tot de hoofdstuktoets")).toBeTruthy();
  });
});
