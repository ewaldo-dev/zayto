import React from "react";
import { render } from "@testing-library/react-native";
import { ExamReportView } from "../../../src/features/exam/components/ExamReportView";

jest.mock("../../../src/features/store-review/hooks/useStoreReviewPrompt", () => ({
  useStoreReviewPrompt: jest.fn(),
}));

jest.mock("lucide-react-native", () => ({
  AlertTriangle: () => null,
  ArrowRight: () => null,
  Award: () => null,
  CheckCircle2: () => null,
  ShieldAlert: () => null,
  XCircle: () => null,
}));

const NOTE = "Je lessen en woorden zijn niet veranderd.";

describe("ExamReportView", () => {
  test.each([NOTE, undefined])("shows the result note only when there is one", async (noteNl) => {
    const view = await render(
      <ExamReportView
        examTitle="Fasetoets 2"
        evaluation={{
          totalCorrect: 5,
          totalQuestions: 20,
          totalPct: 25,
          passed: false,
          pillarScores: [],
          missedWordIds: [],
          missedQuestions: [],
        }}
        abortReason={null}
        noteNl={noteNl}
        onStartRemediation={jest.fn()}
        onBack={jest.fn()}
      />
    );
    expect(view.queryAllByText(NOTE)).toHaveLength(noteNl ? 1 : 0);
  });
});
