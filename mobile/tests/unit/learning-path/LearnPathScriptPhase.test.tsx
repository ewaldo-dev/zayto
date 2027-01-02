import { fireEvent, render } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import { Alert, StyleProp, StyleSheet, ViewStyle } from "react-native";
import {
  resolveScriptPhaseSummary,
  SCRIPT_LESSONS,
  ScriptPhaseSummary,
} from "../../../src/features/alphabet/engine/scriptCurriculum";
import { LearnPathScriptPhase } from "../../../src/features/learning-path/components/LearnPathScriptPhase";
import { useAppStore } from "../../../src/store/useAppStore";
import { SURYOYE_PALETTE } from "../../../src/theme/colors";

// The active card draws lava, which pauses when its screen is out of view.
jest.mock("expo-router", () => ({ useIsFocused: () => true }));

jest.mock("lucide-react-native", () => ({
  ArrowRight: () => null,
  Award: () => null,
  BookOpen: () => null,
  Check: () => null,
  ChevronDown: () => null,
  ChevronRight: () => null,
  ChevronUp: () => null,
  Lock: () => null,
}));

describe("LearnPathScriptPhase", () => {
  test("renders long script lesson titles and metadata without numberOfLines clipping", async () => {
    const longTitle = "Je eerste 7 letters met een uitgebreide uitleg voor smalle schermen";
    const longMeta = "7 basisletters in 3 rondes met extra herhaling en oefening";
    const lesson = {
      ...SCRIPT_LESSONS[0],
      dashboardTitleNl: longTitle,
      roundMetaNl: longMeta,
    };
    const summary: ScriptPhaseSummary = {
      lessons: [
        { lesson, state: "upcoming", bestScore: null, isLocked: false, passedRoundNumbers: [] },
      ],
      completedCount: 0,
      totalCount: 1,
      isCompleted: false,
      isSkipped: false,
      activeLesson: null,
      nextRound: null,
      phaseExamKey: "phase_script",
      phaseExamPassed: false,
      phaseExamBestScore: null,
      phaseExamPassedLevel: null,
      phaseExamNeedsRemediation: false,
      isPhaseExamReady: false,
      isPhaseFullyPassed: false,
      isPhaseExamEarly: false,
    };

    const { getByText } = await render(
      <LearnPathScriptPhase
        summary={summary}
        showActiveHighlight={false}
        isPhaseExamActive={false}
        scriptLearnedCount={0}
        scriptTotalCount={31}
        onOpenScriptLesson={jest.fn()}
        onOpenCompletedLesson={jest.fn()}
        onOpenPhaseExam={jest.fn()}
        onOpenRemediation={jest.fn()}
        onOpenAlphabetReference={jest.fn()}
      />
    );

    expect(getByText(longTitle).props.numberOfLines).toBeUndefined();
    expect(getByText(longMeta).props.numberOfLines).toBeUndefined();
  });

  test("names the exam score without a script counter after an early pass", async () => {
    const summary: ScriptPhaseSummary = {
      lessons: [],
      completedCount: 0,
      totalCount: 6,
      isCompleted: false,
      isSkipped: true,
      activeLesson: null,
      nextRound: null,
      phaseExamKey: "phase_script",
      phaseExamPassed: true,
      phaseExamBestScore: 92,
      phaseExamPassedLevel: null,
      phaseExamNeedsRemediation: false,
      isPhaseExamReady: false,
      isPhaseFullyPassed: true,
      isPhaseExamEarly: false,
    };

    const { getByText, queryByText } = await render(
      <LearnPathScriptPhase
        summary={summary}
        showActiveHighlight={false}
        isPhaseExamActive={false}
        scriptLearnedCount={22}
        scriptTotalCount={38}
        onOpenScriptLesson={jest.fn()}
        onOpenCompletedLesson={jest.fn()}
        onOpenPhaseExam={jest.fn()}
        onOpenRemediation={jest.fn()}
        onOpenAlphabetReference={jest.fn()}
      />
    );

    expect(getByText("Overgeslagen via Fasetoets 1 (92%)")).toBeTruthy();
    expect(queryByText(/0\/38/)).toBeNull();
    expect(queryByText(/22\/38/)).toBeNull();
    expect(queryByText(/tekens beheerst/)).toBeNull();
  });

  test("shows learned count for a completed regular script phase", async () => {
    const summary: ScriptPhaseSummary = {
      lessons: [],
      completedCount: 6,
      totalCount: 6,
      isCompleted: true,
      isSkipped: false,
      activeLesson: null,
      nextRound: null,
      phaseExamKey: "phase_script",
      phaseExamPassed: true,
      phaseExamBestScore: 95,
      phaseExamPassedLevel: null,
      phaseExamNeedsRemediation: false,
      isPhaseExamReady: false,
      isPhaseFullyPassed: true,
      isPhaseExamEarly: false,
    };

    const { getByText, queryByText } = await render(
      <LearnPathScriptPhase
        summary={summary}
        showActiveHighlight={false}
        isPhaseExamActive={false}
        scriptLearnedCount={38}
        scriptTotalCount={38}
        onOpenScriptLesson={jest.fn()}
        onOpenCompletedLesson={jest.fn()}
        onOpenPhaseExam={jest.fn()}
        onOpenRemediation={jest.fn()}
        onOpenAlphabetReference={jest.fn()}
      />
    );

    expect(getByText("Fasetoets 1: 95%, 38/38 tekens geleerd")).toBeTruthy();
    expect(queryByText(/tekens beheerst/)).toBeNull();
  });

  test("wraps Fasetoets 1 row, exposes button role, and uses theme.olive connector in dark mode", async () => {
    useAppStore.setState({ themeMode: "dark" });

    const summary: ScriptPhaseSummary = {
      lessons: [
        {
          lesson: SCRIPT_LESSONS[0],
          state: "completed",
          bestScore: 100,
          isLocked: false,
          passedRoundNumbers: [],
        },
        {
          lesson: SCRIPT_LESSONS[1],
          state: "completed",
          bestScore: 90,
          isLocked: false,
          passedRoundNumbers: [],
        },
      ],
      completedCount: 2,
      totalCount: 2,
      isCompleted: true,
      isSkipped: false,
      activeLesson: null,
      nextRound: null,
      phaseExamKey: "phase_script",
      phaseExamPassed: false,
      phaseExamBestScore: null,
      phaseExamPassedLevel: null,
      phaseExamNeedsRemediation: false,
      isPhaseExamReady: false,
      isPhaseFullyPassed: false,
      isPhaseExamEarly: false,
    };

    const { getByText, getAllByRole, toJSON, unmount } = await render(
      <LearnPathScriptPhase
        summary={summary}
        showActiveHighlight={false}
        isPhaseExamActive={false}
        scriptLearnedCount={14}
        scriptTotalCount={38}
        onOpenScriptLesson={jest.fn()}
        onOpenCompletedLesson={jest.fn()}
        onOpenPhaseExam={jest.fn()}
        onOpenRemediation={jest.fn()}
        onOpenAlphabetReference={jest.fn()}
      />
    );

    const examTitle = getByText("Fasetoets 1: Het schrift");
    expect(examTitle.props.numberOfLines).toBeUndefined();
    expect(StyleSheet.flatten(examTitle.props.style)).toMatchObject({
      flexShrink: 1,
      minWidth: 0,
    });
    expect(getAllByRole("button")).toHaveLength(3);

    const jsonString = JSON.stringify(toJSON());
    expect(jsonString).toContain(SURYOYE_PALETTE.dark.olive);
    expect(jsonString).toContain(SURYOYE_PALETTE.dark.railCompleted);
    expect(jsonString).not.toContain(`"backgroundColor":"${SURYOYE_PALETTE.dark.oliveText}"`);

    await unmount();
    useAppStore.setState({ themeMode: "light" });
  });

  test("keeps olive topConnector on active script lesson following a completed lesson", async () => {
    const summary: ScriptPhaseSummary = {
      lessons: [
        {
          lesson: SCRIPT_LESSONS[0],
          state: "completed",
          bestScore: 100,
          isLocked: false,
          passedRoundNumbers: [],
        },
        {
          lesson: SCRIPT_LESSONS[1],
          state: "active",
          bestScore: null,
          isLocked: false,
          passedRoundNumbers: [],
        },
      ],
      completedCount: 1,
      totalCount: 2,
      isCompleted: false,
      isSkipped: false,
      activeLesson: SCRIPT_LESSONS[1],
      nextRound: null,
      phaseExamKey: "phase_script",
      phaseExamPassed: false,
      phaseExamBestScore: null,
      phaseExamPassedLevel: null,
      phaseExamNeedsRemediation: false,
      isPhaseExamReady: false,
      isPhaseFullyPassed: false,
      isPhaseExamEarly: false,
    };

    const { toJSON } = await render(
      <LearnPathScriptPhase
        summary={summary}
        showActiveHighlight
        isPhaseExamActive={false}
        scriptLearnedCount={7}
        scriptTotalCount={38}
        onOpenScriptLesson={jest.fn()}
        onOpenCompletedLesson={jest.fn()}
        onOpenPhaseExam={jest.fn()}
        onOpenRemediation={jest.fn()}
        onOpenAlphabetReference={jest.fn()}
      />
    );

    const tree = toJSON() as unknown as {
      children: {
        children?: {
          children?: { props?: { style?: StyleProp<ViewStyle> } }[];
        }[];
      }[];
    };
    const completedStopRow = tree.children[1];
    const completedBottomConnector = completedStopRow.children?.[0]?.children?.[2];
    const activeStopRow = tree.children[2];
    const activeRailCol = activeStopRow.children?.[0];
    const activeTopConnector = activeRailCol?.children?.[0];
    const completedBottomStyle = StyleSheet.flatten(completedBottomConnector?.props?.style);
    const activeTopStyle = StyleSheet.flatten(activeTopConnector?.props?.style);
    expect(completedBottomStyle).toMatchObject({
      backgroundColor: SURYOYE_PALETTE.light.railCompleted,
    });
    expect(activeTopStyle).toMatchObject({
      backgroundColor: SURYOYE_PALETTE.light.railCompleted,
    });
    expect(completedBottomStyle?.opacity).toBeUndefined();
    expect(activeTopStyle?.opacity).toBeUndefined();
  });

  const OPEN_EXAM_LINK = "Doe Fasetoets 1";

  function makeEarlySummary(overrides: Partial<ScriptPhaseSummary> = {}): ScriptPhaseSummary {
    return { ...resolveScriptPhaseSummary({}, false), ...overrides };
  }

  function renderScreen(summary: ScriptPhaseSummary, onOpenPhaseExam = jest.fn()) {
    return render(
      <LearnPathScriptPhase
        summary={summary}
        showActiveHighlight
        isPhaseExamActive={false}
        scriptLearnedCount={0}
        scriptTotalCount={38}
        onOpenScriptLesson={jest.fn()}
        onOpenCompletedLesson={jest.fn()}
        onOpenPhaseExam={onOpenPhaseExam}
        onOpenRemediation={jest.fn()}
        onOpenAlphabetReference={jest.fn()}
      />
    );
  }

  test("Fasetoets 1 is open before the lessons are done, from the strip and from its row", async () => {
    const onOpenPhaseExam = jest.fn();
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const selectionSpy = jest.mocked(Haptics.selectionAsync);
    const { getByText } = await renderScreen(makeEarlySummary(), onOpenPhaseExam);

    expect(getByText("Eerder doen")).toBeTruthy();
    selectionSpy.mockClear();
    await fireEvent.press(getByText(OPEN_EXAM_LINK));
    expect(selectionSpy).not.toHaveBeenCalled();
    await fireEvent.press(getByText("Fasetoets 1: Het schrift"));
    expect(onOpenPhaseExam).toHaveBeenCalledTimes(2);
    expect(alertSpy).not.toHaveBeenCalled();
    alertSpy.mockRestore();
  });

  test("a locked lesson offers Fasetoets 1 as the way out", async () => {
    const onOpenPhaseExam = jest.fn();
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const { getByText } = await renderScreen(makeEarlySummary(), onOpenPhaseExam);
    await fireEvent.press(getByText(SCRIPT_LESSONS[2].dashboardTitleNl));

    const buttons = alertSpy.mock.calls[0][2]!;
    expect(buttons.map((button) => button.text)).toEqual(["Annuleren", "Naar Fasetoets 1"]);
    buttons[1].onPress?.();
    expect(onOpenPhaseExam).toHaveBeenCalledTimes(1);
    alertSpy.mockRestore();
  });

  test("the strip disappears once the exam is the next step or needs remediation", async () => {
    const ready = await renderScreen(
      makeEarlySummary({ isPhaseExamEarly: false, isPhaseExamReady: true, isCompleted: true })
    );
    expect(ready.queryByText(OPEN_EXAM_LINK)).toBeNull();
    expect(ready.getByText("Start")).toBeTruthy();

    const failed = await renderScreen(makeEarlySummary({ phaseExamNeedsRemediation: true }));
    expect(failed.queryByText(OPEN_EXAM_LINK)).toBeNull();
    expect(failed.queryByText("Eerder doen")).toBeNull();
    expect(failed.getByText("Fouten")).toBeTruthy();
  });

  test("old skipped progress without a passed exam shows no score", async () => {
    const summary = resolveScriptPhaseSummary({}, true);
    const { getByText } = await renderScreen({ ...summary, phaseExamBestScore: 30 });
    expect(getByText("Overgeslagen")).toBeTruthy();
  });

  test.each([
    [0, 92, "Overgeslagen via Fasetoets 1 (92%)"],
    [3, 92, "3 gehaald, 3 overgeslagen, toets 92%"],
    [2, null, "2 gehaald, 4 overgeslagen"],
    [0, null, "Overgeslagen"],
  ])("skipped with %i lessons done and score %s", async (done, score, status) => {
    const progress = Object.fromEntries(
      SCRIPT_LESSONS.slice(0, done).map((lesson) => [
        lesson.id,
        { status: "completed" as const, bestScore: 90 },
      ])
    );
    const { getByText, getByRole } = await renderScreen({
      ...resolveScriptPhaseSummary(progress, true),
      phaseExamPassed: score !== null,
      phaseExamBestScore: score,
      phaseExamPassedLevel: null,
    });
    expect(getByText("Het schrift (Deel 1)")).toBeTruthy();
    expect(getByText(status)).toBeTruthy();
    const card = getByRole("button", { expanded: false });
    expect(card.props.accessibilityLabel).toBe(
      `Deel 1: Het schrift, ${status}. Tik om uit te klappen`
    );
    await fireEvent.press(card);
    expect(getByRole("button", { expanded: true })).toBeTruthy();
  });

  test("opens the reference card with one haptic", async () => {
    const onOpenAlphabetReference = jest.fn();
    const { getByRole, getByText } = await render(
      <LearnPathScriptPhase
        summary={resolveScriptPhaseSummary({}, true)}
        showActiveHighlight={false}
        isPhaseExamActive={false}
        scriptLearnedCount={31}
        scriptTotalCount={31}
        onOpenScriptLesson={jest.fn()}
        onOpenCompletedLesson={jest.fn()}
        onOpenPhaseExam={jest.fn()}
        onOpenRemediation={jest.fn()}
        onOpenAlphabetReference={onOpenAlphabetReference}
      />
    );
    await fireEvent.press(getByRole("button", { name: /Tik om uit te klappen/ }));
    const selectionSpy = jest.mocked(Haptics.selectionAsync);
    selectionSpy.mockClear();
    await fireEvent.press(getByText("Open alfabet en klinkers naslagwerk"));
    expect(onOpenAlphabetReference).toHaveBeenCalledTimes(1);
    expect(selectionSpy).toHaveBeenCalledTimes(1);
  });
});
