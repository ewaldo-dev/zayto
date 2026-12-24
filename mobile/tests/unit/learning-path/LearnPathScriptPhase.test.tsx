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
        scriptMasteredCount={0}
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
});
