import { fireEvent, render } from "@testing-library/react-native";
import { ScriptLessonSummaryView } from "../../../src/features/alphabet/components/ScriptLessonSummaryView";
import { SCRIPT_LESSONS } from "../../../src/features/alphabet/engine/scriptCurriculum";

jest.mock("expo-router", () => ({
  useNavigation: () => ({
    isFocused: () => true,
    addListener: () => () => undefined,
  }),
}));

jest.mock("lucide-react-native", () => ({
  ArrowRight: () => null,
  Award: () => null,
  ChevronRight: () => null,
  Leaf: () => null,
  RotateCcw: () => null,
  Target: () => null,
}));

describe("ScriptLessonSummaryView", () => {
  test("renders holistic script progress and two balanced buttons on normal lesson pass", async () => {
    const onOpenNextLesson = jest.fn();
    const onBack = jest.fn();
    const nextLesson = SCRIPT_LESSONS[1];

    const { getByText, queryByText } = await render(
      <ScriptLessonSummaryView
        lessonTitleNl={SCRIPT_LESSONS[0].dashboardTitleNl}
        summaryMeta={{
          accuracyPct: 100,
          passed: true,
          isSaved: true,
          wasAlreadyPassed: false,
          isEarned: true,
          earnedXp: 72,
          scriptProgress: {
            completedLessons: 1,
            totalLessons: 6,
            nextLesson: null,
            isScriptExamPassed: false,
          },
        }}
        isRemediationMode={false}
        isWeakMode={false}
        nextScriptLesson={nextLesson}
        onStartPhaseExam={jest.fn()}
        onOpenNextLesson={onOpenNextLesson}
        onRestart={jest.fn()}
        onBack={onBack}
      />
    );

    expect(getByText("Schriftles behaald")).toBeTruthy();
    expect(getByText("100%")).toBeTruthy();
    expect(getByText("+72")).toBeTruthy();
    expect(getByText("Voortgang schrift")).toBeTruthy();
    expect(getByText("1 van 6 lessen")).toBeTruthy();
    expect(getByText(`Volgende: ${nextLesson.dashboardTitleNl}`)).toBeTruthy();
    expect(getByText("Terug naar leerpad")).toBeTruthy();

    expect(queryByText(/Uitspraak:/i)).toBeNull();
    expect(queryByText(/Spreek meer klanken hardop/i)).toBeNull();
    expect(queryByText(/Haal openstaande klanken nu in/i)).toBeNull();

    await fireEvent.press(getByText(`Volgende: ${nextLesson.dashboardTitleNl}`));
    expect(onOpenNextLesson).toHaveBeenCalledWith(nextLesson.id);

    await fireEvent.press(getByText("Terug naar leerpad"));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  test("renders phase exam CTA when final script lesson is passed", async () => {
    const onStartPhaseExam = jest.fn();
    const lastLesson = SCRIPT_LESSONS[SCRIPT_LESSONS.length - 1];

    const { getByText } = await render(
      <ScriptLessonSummaryView
        lessonTitleNl={lastLesson.dashboardTitleNl}
        summaryMeta={{
          accuracyPct: 92,
          passed: true,
          isSaved: true,
          wasAlreadyPassed: false,
          isEarned: true,
          earnedXp: 64,
          scriptProgress: {
            completedLessons: 6,
            totalLessons: 6,
            nextLesson: null,
            isScriptExamPassed: false,
          },
        }}
        isRemediationMode={false}
        isWeakMode={false}
        nextScriptLesson={null}
        onStartPhaseExam={onStartPhaseExam}
        onOpenNextLesson={jest.fn()}
        onRestart={jest.fn()}
        onBack={jest.fn()}
      />
    );

    expect(getByText("6 van 6 lessen")).toBeTruthy();
    expect(getByText("Start Fasetoets 1: Het schrift")).toBeTruthy();
    expect(getByText("Terug naar leerpad")).toBeTruthy();

    await fireEvent.press(getByText("Start Fasetoets 1: Het schrift"));
    expect(onStartPhaseExam).toHaveBeenCalledTimes(1);
  });

  test.each([1, 3, 5, 6])(
    "with Part 2 open, after lesson %i: no way back to the exam",
    async (n) => {
      const nextLesson = SCRIPT_LESSONS[n] ?? null;
      const view = await render(
        <ScriptLessonSummaryView
          lessonTitleNl={SCRIPT_LESSONS[n - 1].dashboardTitleNl}
          summaryMeta={{
            accuracyPct: 92,
            passed: true,
            isSaved: true,
            wasAlreadyPassed: false,
            isEarned: true,
            earnedXp: 64,
            scriptProgress: {
              completedLessons: n,
              totalLessons: 6,
              nextLesson,
              isScriptExamPassed: true,
            },
          }}
          isRemediationMode={false}
          isWeakMode={false}
          nextScriptLesson={nextLesson}
          onStartPhaseExam={jest.fn()}
          onOpenNextLesson={jest.fn()}
          onRestart={jest.fn()}
          onBack={jest.fn()}
        />
      );
      expect(view.getByText(`${n} van 6 lessen`)).toBeTruthy();
      expect(view.queryByText(/Fasetoets 1/)).toBeNull();
      expect(view.getAllByText("Terug naar leerpad")).toHaveLength(1);
      expect(view.queryAllByText(/^Volgende: /)).toHaveLength(nextLesson ? 1 : 0);
    }
  );

  test.each([
    [20, false, 0],
    [60, true, 1],
  ])("%i%% right (earned: %s) shows %i olives", async (accuracyPct, isEarned, olives) => {
    const { queryAllByTestId } = await render(
      <ScriptLessonSummaryView
        lessonTitleNl="Zwakke tekens"
        summaryMeta={{
          accuracyPct,
          passed: true,
          isSaved: true,
          wasAlreadyPassed: false,
          isEarned,
          earnedXp: 0,
        }}
        isRemediationMode={false}
        isWeakMode
        nextScriptLesson={null}
        onStartPhaseExam={jest.fn()}
        onOpenNextLesson={jest.fn()}
        onRestart={jest.fn()}
        onBack={jest.fn()}
      />
    );
    expect(queryAllByTestId("olive-celebration", { includeHiddenElements: true })).toHaveLength(
      olives
    );
  });

  test("renders retry CTA when script lesson score is below pass threshold", async () => {
    const onRestart = jest.fn();

    const { getByText } = await render(
      <ScriptLessonSummaryView
        lessonTitleNl={SCRIPT_LESSONS[0].dashboardTitleNl}
        summaryMeta={{
          accuracyPct: 60,
          passed: false,
          isSaved: true,
          wasAlreadyPassed: false,
          isEarned: false,
          earnedXp: 25,
          scriptProgress: {
            completedLessons: 0,
            totalLessons: 6,
            nextLesson: null,
            isScriptExamPassed: false,
          },
        }}
        isRemediationMode={false}
        isWeakMode={false}
        nextScriptLesson={SCRIPT_LESSONS[1]}
        onStartPhaseExam={jest.fn()}
        onOpenNextLesson={jest.fn()}
        onRestart={onRestart}
        onBack={jest.fn()}
      />
    );

    expect(getByText("Nog niet behaald")).toBeTruthy();
    expect(getByText("0 van 6 lessen")).toBeTruthy();
    expect(getByText("Opnieuw proberen")).toBeTruthy();

    await fireEvent.press(getByText("Opnieuw proberen"));
    expect(onRestart).toHaveBeenCalledTimes(1);
  });

  test("a failed lesson names the score, the chosen pass mark and what it takes", async () => {
    const view = await render(
      <ScriptLessonSummaryView
        lessonTitleNl={SCRIPT_LESSONS[0].dashboardTitleNl}
        summaryMeta={{
          accuracyPct: 67,
          passed: false,
          isSaved: true,
          wasAlreadyPassed: false,
          isEarned: false,
          earnedXp: 24,
          requirement: { level: "normal", correct: 8, total: 12 },
        }}
        isRemediationMode={false}
        isWeakMode={false}
        nextScriptLesson={null}
        onStartPhaseExam={jest.fn()}
        onOpenNextLesson={jest.fn()}
        onRestart={jest.fn()}
        onBack={jest.fn()}
      />
    );

    expect(
      view.getByText("Je had 8 van de 12 goed. Voor je toetsnorm Normaal (75%) heb je er 9 nodig.")
    ).toBeTruthy();
    expect(view.queryByText(/80%/)).toBeNull();
  });

  test("a repeated lesson with too few right says that the lesson stays passed", async () => {
    const view = await render(
      <ScriptLessonSummaryView
        lessonTitleNl={SCRIPT_LESSONS[0].dashboardTitleNl}
        summaryMeta={{
          accuracyPct: 58,
          passed: false,
          isSaved: true,
          wasAlreadyPassed: true,
          isEarned: false,
          earnedXp: 21,
          requirement: { level: "normal", correct: 7, total: 12 },
        }}
        isRemediationMode={false}
        isWeakMode={false}
        nextScriptLesson={null}
        onStartPhaseExam={jest.fn()}
        onOpenNextLesson={jest.fn()}
        onRestart={jest.fn()}
        onBack={jest.fn()}
      />
    );

    expect(view.getByText("Schriftles herhaald")).toBeTruthy();
    expect(view.getByText(/De les blijft behaald\./)).toBeTruthy();
    expect(view.queryByText("Schriftles behaald")).toBeNull();
  });

  test("renders dedicated speaking catch-up summary without script progress bar", async () => {
    const onBack = jest.fn();

    const { getByText, queryByText } = await render(
      <ScriptLessonSummaryView
        lessonTitleNl={SCRIPT_LESSONS[0].dashboardTitleNl}
        summaryMeta={{
          accuracyPct: 100,
          passed: true,
          isSaved: true,
          wasAlreadyPassed: false,
          isEarned: true,
          earnedXp: 20,
          spokenCoverage: { spoken: 14, total: 38 },
        }}
        isRemediationMode={false}
        isWeakMode={false}
        isSpeakingCatchUpMode
        nextScriptLesson={null}
        onStartPhaseExam={jest.fn()}
        onOpenNextLesson={jest.fn()}
        onRestart={jest.fn()}
        onBack={onBack}
      />
    );

    expect(getByText("Uitspraak bijgewerkt")).toBeTruthy();
    expect(getByText("Je hebt nu 14 van de 38 schriftklanken hardop geoefend.")).toBeTruthy();
    expect(getByText("Klaar")).toBeTruthy();
    expect(queryByText("Voortgang schrift")).toBeNull();
    expect(queryByText("Terug naar leerpad")).toBeNull();

    await fireEvent.press(getByText("Klaar"));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  test("shows no numbers when the speaking coverage could not be read", async () => {
    const { getByText, queryByText } = await render(
      <ScriptLessonSummaryView
        lessonTitleNl={SCRIPT_LESSONS[0].dashboardTitleNl}
        summaryMeta={{
          accuracyPct: 100,
          passed: true,
          isSaved: true,
          wasAlreadyPassed: false,
          isEarned: true,
          earnedXp: 5,
        }}
        isRemediationMode={false}
        isWeakMode={false}
        isSpeakingCatchUpMode
        nextScriptLesson={null}
        onStartPhaseExam={jest.fn()}
        onOpenNextLesson={jest.fn()}
        onRestart={jest.fn()}
        onBack={jest.fn()}
      />
    );

    expect(getByText("Je uitspraakronde is afgerond.")).toBeTruthy();
    expect(queryByText(/0 van de 0/)).toBeNull();
  });

  test("a catch-up round without a spoken sound is honest and stays calm", async () => {
    const view = await render(
      <ScriptLessonSummaryView
        lessonTitleNl={SCRIPT_LESSONS[0].dashboardTitleNl}
        summaryMeta={{
          accuracyPct: 100,
          passed: true,
          isSaved: true,
          wasAlreadyPassed: false,
          isEarned: false,
          earnedXp: 0,
          spokenCoverage: { spoken: 14, total: 38 },
        }}
        isRemediationMode={false}
        isWeakMode={false}
        isSpeakingCatchUpMode
        nextScriptLesson={null}
        onStartPhaseExam={jest.fn()}
        onOpenNextLesson={jest.fn()}
        onRestart={jest.fn()}
        onBack={jest.fn()}
      />
    );

    expect(view.getByText("Bewaard voor later")).toBeTruthy();
    expect(view.getByText("Je klanken staan klaar voor een volgende keer.")).toBeTruthy();
    expect(view.queryByText(/bijgewerkt/)).toBeNull();
    expect(view.queryByTestId("olive-celebration", { includeHiddenElements: true })).toBeNull();
  });
});
