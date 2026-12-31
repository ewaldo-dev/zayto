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
        examLevel="normal"
        canChangeExamLevel={false}
        isOutcomeSaved
        abortReason={null}
        noteNl={noteNl}
        onStartRemediation={jest.fn()}
        onBack={jest.fn()}
      />
    );
    expect(view.queryAllByText(NOTE)).toHaveLength(noteNl ? 1 : 0);
    expect(view.getByText("Oefen mijn fouten (5 vragen)")).toBeTruthy();
  });

  test("a failed repeat asks for no remediation", async () => {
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
        examLevel="normal"
        canChangeExamLevel={false}
        isOutcomeSaved
        abortReason={null}
        onBack={jest.fn()}
      />
    );
    expect(view.getByText("Deze keer niet gehaald")).toBeTruthy();
    expect(view.queryByText("Oefen mijn fouten (5 vragen)")).toBeNull();
  });

  test("the main button comes before the list of missed words", async () => {
    const word = { translationNl: "huis", suraytLat: "bayto", suraytSerto: "" };
    const view = await render(
      <ExamReportView
        examTitle="Fasetoets 2"
        evaluation={{
          totalCorrect: 5,
          totalQuestions: 20,
          totalPct: 25,
          passed: false,
          pillarScores: [],
          missedWordIds: ["w"],
          missedQuestions: [{ id: "q", type: "audio_only", word }] as never,
        }}
        examLevel="normal"
        canChangeExamLevel={false}
        isOutcomeSaved
        abortReason={null}
        onStartRemediation={jest.fn()}
        onBack={jest.fn()}
      />
    );
    const text = JSON.stringify(view.toJSON());
    expect(text.indexOf("Oefen mijn fouten")).toBeLessThan(text.indexOf("bayto"));
  });

  test("score and pass mark are two lines, and the title does not repeat the score", async () => {
    const view = await render(
      <ExamReportView
        examTitle="Fasetoets 2"
        evaluation={{
          totalCorrect: 13,
          totalQuestions: 20,
          totalPct: 65,
          passed: false,
          pillarScores: [],
          missedWordIds: [],
          missedQuestions: [],
        }}
        examLevel="lenient"
        canChangeExamLevel={false}
        isOutcomeSaved
        abortReason={null}
        onStartRemediation={jest.fn()}
        onBack={jest.fn()}
      />
    );
    expect(view.getByText("Fasetoets 2")).toBeTruthy();
    expect(view.getByText("65% (13/20)")).toBeTruthy();
    expect(view.getByText("Nodig op soepel: 13 van de 20")).toBeTruthy();
    expect(view.getByText(/minstens 50% per onderdeel/)).toBeTruthy();
    expect(view.queryByText("Toetsnorm aanpassen")).toBeNull();
  });
});
