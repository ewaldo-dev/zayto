import { fireEvent, render } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import { StyleProp, StyleSheet, ViewStyle } from "react-native";
import {
  SCRIPT_LESSONS,
  ScriptPhaseSummary,
} from "../../../src/features/alphabet/engine/scriptCurriculum";
import { LearnPathScriptPhase } from "../../../src/features/learning-path/components/LearnPathScriptPhase";
import { useAppStore } from "../../../src/store/useAppStore";
import { SURYOYE_PALETTE } from "../../../src/theme/colors";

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
      lessons: [{ lesson, state: "upcoming", bestScore: null, isLocked: false }],
      completedCount: 0,
      totalCount: 1,
      isCompleted: false,
      isSkipped: false,
      activeLesson: null,
      phaseExamKey: "phase_script",
      phaseExamPassed: false,
      phaseExamBestScore: null,
      phaseExamNeedsRemediation: false,
      isPhaseExamUnlocked: false,
      isPhaseExamReady: false,
      isPhaseFullyPassed: false,
      isPlacementRelevant: false,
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
        onOpenPlacement={jest.fn()}
        onOpenAlphabetReference={jest.fn()}
      />
    );

    expect(getByText(longTitle).props.numberOfLines).toBeUndefined();
    expect(getByText(longMeta).props.numberOfLines).toBeUndefined();
  });

  test("shows Schrift aangetoond without a script counter for placement shortcuts", async () => {
    const summary: ScriptPhaseSummary = {
      lessons: [],
      completedCount: 0,
      totalCount: 6,
      isCompleted: false,
      isSkipped: true,
      activeLesson: null,
      phaseExamKey: "phase_script",
      phaseExamPassed: true,
      phaseExamBestScore: 92,
      phaseExamNeedsRemediation: false,
      isPhaseExamUnlocked: true,
      isPhaseExamReady: false,
      isPhaseFullyPassed: true,
      isPlacementRelevant: false,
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
        onOpenPlacement={jest.fn()}
        onOpenAlphabetReference={jest.fn()}
      />
    );

    expect(getByText("Schrift aangetoond (92%)")).toBeTruthy();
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
      phaseExamKey: "phase_script",
      phaseExamPassed: true,
      phaseExamBestScore: 95,
      phaseExamNeedsRemediation: false,
      isPhaseExamUnlocked: true,
      isPhaseExamReady: false,
      isPhaseFullyPassed: true,
      isPlacementRelevant: false,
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
        onOpenPlacement={jest.fn()}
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
        { lesson: SCRIPT_LESSONS[0], state: "completed", bestScore: 100, isLocked: false },
        { lesson: SCRIPT_LESSONS[1], state: "completed", bestScore: 90, isLocked: false },
      ],
      completedCount: 2,
      totalCount: 2,
      isCompleted: true,
      isSkipped: false,
      activeLesson: null,
      phaseExamKey: "phase_script",
      phaseExamPassed: false,
      phaseExamBestScore: null,
      phaseExamNeedsRemediation: false,
      isPhaseExamUnlocked: false,
      isPhaseExamReady: false,
      isPhaseFullyPassed: false,
      isPlacementRelevant: false,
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
        onOpenPlacement={jest.fn()}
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
        { lesson: SCRIPT_LESSONS[0], state: "completed", bestScore: 100, isLocked: false },
        { lesson: SCRIPT_LESSONS[1], state: "active", bestScore: null, isLocked: false },
      ],
      completedCount: 1,
      totalCount: 2,
      isCompleted: false,
      isSkipped: false,
      activeLesson: SCRIPT_LESSONS[1],
      phaseExamKey: "phase_script",
      phaseExamPassed: false,
      phaseExamBestScore: null,
      phaseExamNeedsRemediation: false,
      isPhaseExamUnlocked: false,
      isPhaseExamReady: false,
      isPhaseFullyPassed: false,
      isPlacementRelevant: false,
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
        onOpenPlacement={jest.fn()}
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

  test("opens the reference and placement cards with one haptic each", async () => {
    const summary: ScriptPhaseSummary = {
      lessons: [{ lesson: SCRIPT_LESSONS[0], state: "completed", bestScore: 90, isLocked: false }],
      completedCount: 1,
      totalCount: 1,
      isCompleted: true,
      isSkipped: false,
      activeLesson: null,
      phaseExamKey: "phase_script",
      phaseExamPassed: true,
      phaseExamBestScore: 90,
      phaseExamNeedsRemediation: false,
      isPhaseExamUnlocked: true,
      isPhaseExamReady: false,
      isPhaseFullyPassed: true,
      isPlacementRelevant: true,
    };
    const onOpenPlacement = jest.fn();
    const onOpenAlphabetReference = jest.fn();
    const screen = (value: ScriptPhaseSummary) => (
      <LearnPathScriptPhase
        summary={value}
        showActiveHighlight={false}
        isPhaseExamActive={false}
        scriptLearnedCount={31}
        scriptTotalCount={31}
        onOpenScriptLesson={jest.fn()}
        onOpenCompletedLesson={jest.fn()}
        onOpenPhaseExam={jest.fn()}
        onOpenRemediation={jest.fn()}
        onOpenPlacement={onOpenPlacement}
        onOpenAlphabetReference={onOpenAlphabetReference}
      />
    );
    const selectionSpy = jest.mocked(Haptics.selectionAsync);

    const { getByRole, getByText, queryByText, rerender } = await render(screen(summary));
    await fireEvent.press(getByRole("button", { name: /Tik om uit te klappen/ }));

    selectionSpy.mockClear();
    await fireEvent.press(getByText("Open alfabet en klinkers naslagwerk"));
    expect(onOpenAlphabetReference).toHaveBeenCalledTimes(1);
    expect(selectionSpy).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByText("Doe de plaatsingstoets (24 vragen)"));
    expect(onOpenPlacement).toHaveBeenCalledTimes(1);
    expect(selectionSpy).toHaveBeenCalledTimes(2);

    await rerender(screen({ ...summary, isPlacementRelevant: false }));
    expect(queryByText("Doe de plaatsingstoets (24 vragen)")).toBeNull();
    expect(getByText("Open alfabet en klinkers naslagwerk")).toBeTruthy();
  });
});
