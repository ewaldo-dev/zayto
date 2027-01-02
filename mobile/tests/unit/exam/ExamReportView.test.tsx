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

  describe("a chapter exam", () => {
    const score = (label: string, correct: number, total: number) => ({
      pillar: label,
      label,
      correct,
      total,
      pct: Math.round((correct / total) * 100),
      passed: correct * 2 >= total,
    });

    const renderChapter = (
      correct: [number, number, number],
      overrides: { passed?: boolean; abortReason?: string } = {}
    ) => {
      const totalCorrect = correct[0] + correct[1] + correct[2];
      return render(
        <ExamReportView
          examTitle="Hoofdstuktoets: les 3"
          evaluation={{
            totalCorrect,
            totalQuestions: 12,
            totalPct: Math.round((totalCorrect / 12) * 100),
            passed: overrides.passed ?? false,
            pillarScores: [
              score("Serto lezen", correct[0], 3),
              score("Luisteren", correct[1], 3),
              score("Productie", correct[2], 6),
            ] as never,
            missedWordIds: [],
            missedQuestions: [],
          }}
          examLevel="normal"
          canChangeExamLevel={false}
          isOutcomeSaved
          abortReason={overrides.abortReason ?? null}
          onStartRemediation={jest.fn()}
          onBack={jest.fn()}
        />
      );
    };

    const REASON =
      "Je totaal is goed, maar bij luisteren had je 1 van de 3 goed. Je hebt er 2 nodig.";

    test("failed: the name comes first, then the result, then the reason", async () => {
      const view = await renderChapter([3, 1, 5]);
      const text = JSON.stringify(view.toJSON());
      const order = ["Hoofdstuktoets: les 3", "Nog niet gehaald", REASON, "Totaal"];
      const positions = order.map((part) => text.indexOf(part));
      expect(positions).not.toContain(-1);
      expect([...positions].sort((a, b) => a - b)).toEqual(positions);
      expect(view.getByText("75% goed, nodig op normaal: 9")).toBeTruthy();
      expect(view.queryByText("Toetsnorm aanpassen")).toBeNull();
    });

    test("passed: the name keeps its place and nothing is asked anymore", async () => {
      const view = await renderChapter([3, 3, 3], { passed: true });
      const text = JSON.stringify(view.toJSON());
      expect(text.indexOf("Hoofdstuktoets: les 3")).toBeLessThan(text.indexOf("Toets gehaald!"));
      expect(view.getAllByText("Hoofdstuktoets: les 3")).toHaveLength(1);
      expect(view.getByText("75% goed, gehaald op normaal")).toBeTruthy();
      expect(view.queryByText(/nodig/i)).toBeNull();
    });

    test("stopped early: the banner explains it, not the score", async () => {
      const view = await renderChapter([1, 0, 0], { abortReason: "De tijd is om." });
      expect(view.getByText("De tijd is om.")).toBeTruthy();
      expect(view.queryByText(/^Je had|^Je totaal/)).toBeNull();
    });
  });
});

describe("the report beside the script", () => {
  const score = (pillar: string, label: string, correct: number, total: number) => ({
    pillar,
    label,
    correct,
    total,
    pct: 0,
    passed: true,
  });
  const show = (examScriptMode: "latin" | "serto_build" | undefined) =>
    render(
      <ExamReportView
        examTitle="Hoofdstuktoets"
        evaluation={
          {
            totalCorrect: 5,
            totalQuestions: 12,
            totalPct: 42,
            passed: false,
            pillarScores: [
              score("serto_reading", "Serto lezen", 0, 0),
              score("listening", "Luisteren", 0, 0),
              score("production", "Productie", 5, 12),
            ],
            missedWordIds: ["w"],
            missedQuestions: [
              {
                id: "q",
                type: "nl_to_surayt_type",
                pillar: "production",
                options: [],
                word: { translationNl: "vrede", suraytLat: "šlomo", suraytSerto: "ܫܠܳܡܐ" },
              },
            ],
            examScriptMode,
          } as never
        }
        examLevel="normal"
        canChangeExamLevel={false}
        isOutcomeSaved
        abortReason={null}
        onBack={jest.fn()}
      />
    );

  test("leaves out every part without questions, and Serto in a Latin exam", async () => {
    const latin = await show("latin");
    expect(latin.queryByText("Serto lezen")).toBeNull();
    expect(latin.queryByText("Luisteren")).toBeNull();
    expect(latin.getByText("Productie")).toBeTruthy();
    expect(JSON.stringify(latin.toJSON())).not.toMatch(/[\u0710-\u072f]/);
    await latin.unmount();

    const built = await show("serto_build");
    expect(built.queryByText("Luisteren")).toBeNull();
    expect(JSON.stringify(built.toJSON())).toMatch(/[\u0710-\u072f]/);
  });

  test("keeps the untested parts on the current path", async () => {
    const view = await show(undefined);
    expect(view.getByText("Serto lezen")).toBeTruthy();
    expect(view.getByText("Luisteren")).toBeTruthy();
  });
});
