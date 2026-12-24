import { render } from "@testing-library/react-native";
import {
  SCRIPT_LESSONS,
  ScriptPhaseSummary,
} from "../../../src/features/alphabet/engine/scriptCurriculum";
import { LearnPathScriptPhase } from "../../../src/features/learning-path/components/LearnPathScriptPhase";

jest.mock("lucide-react-native", () => ({
  Award: () => null,
  BookOpen: () => null,
  Check: () => null,
  ChevronDown: () => null,
  ChevronRight: () => null,
  ChevronUp: () => null,
  Lock: () => null,
}));

jest.mock("expo-haptics", () => ({
  selectionAsync: jest.fn(),
  notificationAsync: jest.fn(),
  NotificationFeedbackType: { Warning: "warning" },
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
});
