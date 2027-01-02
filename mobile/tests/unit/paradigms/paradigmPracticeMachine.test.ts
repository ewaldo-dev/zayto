import {
  createParadigmPracticeState,
  reduceParadigmPracticeState,
  type ParadigmLessonStep,
} from "../../../src/features/paradigms/model/paradigmPracticeMachine";

function makeQuestionStep(stepKey: string, skill: "recognition" | "production"): ParadigmLessonStep {
  return {
    kind: "question",
    stepKey,
    clusterIndex: 0,
    questionType: skill === "recognition" ? "surayt_to_nl" : "latin_type",
    skill,
    isMixedCheck: false,
    allowCheatSheet: true,
    targetForm: {
      paradigmId: "par_test",
      person: stepKey,
      suraytLat: "obac",
      suraytSerto: "ܐܳܒܰܥ",
      translationNl: "hij wil",
      origin: "source",
      wordId: null,
      orderIndex: 1,
      audioUrl: null,
      audioAltUrl: null,
    },
    options: [],
  };
}

describe("paradigmPracticeMachine", () => {
  const steps: ParadigmLessonStep[] = [
    {
      kind: "overview",
      stepKey: "ov_0",
      clusterIndex: 0,
      clusterCount: 1,
      clusterLabelNl: "Alle vormen",
      forms: [],
      audioAnchor: null,
      sentenceAnchor: null,
      hasAudio: false,
    },
    makeQuestionStep("q1", "recognition"),
    makeQuestionStep("q2", "production"),
    makeQuestionStep("q3", "production"),
    makeQuestionStep("q4", "production"),
  ];

  test("queues at most 1 retry per missed form and caps total retries at 3", () => {
    let state = createParadigmPracticeState(steps);
    expect(state.phase).toBe("overview");

    // Advance from overview to q1
    state = reduceParadigmPracticeState(state, { type: "NEXT" });
    expect(state.phase).toBe("question");

    // Miss all 4 questions -> only 3 retries should be queued (cap = 3)
    for (let i = 0; i < 4; i++) {
      state = reduceParadigmPracticeState(state, {
        type: "SUBMIT_ANSWER",
        isCorrect: false,
        verdict: "wrong_spelling",
        matchedOtherForm: null,
        matchedOtherTense: null,
      });
      expect(state.phase).toBe("feedback");
      state = reduceParadigmPracticeState(state, { type: "NEXT" });
    }

    expect(state.retriesQueued).toBe(3);
    expect(state.steps.filter((s) => s.kind === "question" && s.isRetry)).toHaveLength(3);

    // Missing a retry must NOT queue another retry (max 1 per form)
    state = reduceParadigmPracticeState(state, {
      type: "SUBMIT_ANSWER",
      isCorrect: false,
      verdict: "wrong_spelling",
      matchedOtherForm: null,
      matchedOtherTense: null,
    });
    state = reduceParadigmPracticeState(state, { type: "NEXT" });
    expect(state.retriesQueued).toBe(3);
  });

  test("marks recognition cheat-sheet use as firstTryCorrect=false and queues 1 unassisted retry", () => {
    let state = createParadigmPracticeState(steps.slice(0, 2)); // ov_0 + q1 (recognition)
    state = reduceParadigmPracticeState(state, { type: "NEXT" });
    state = reduceParadigmPracticeState(state, { type: "OPEN_CHEAT_SHEET" });
    state = reduceParadigmPracticeState(state, {
      type: "SUBMIT_ANSWER",
      isCorrect: true,
      verdict: "exact",
      matchedOtherForm: null,
      matchedOtherTense: null,
    });

    // No free first-try credit for recognition with cheat sheet
    expect(state.firstTryByKey["q1"]?.firstTryCorrect).toBe(false);
    expect(state.firstTryByKey["q1"]?.wasAssisted).toBe(true);
    expect(state.retriesQueued).toBe(1);
    const retryStep = state.steps.find((s) => s.kind === "question" && s.isRetry);
    expect(retryStep?.kind === "question" && retryStep.allowCheatSheet).toBe(false);
  });

  test("transitions to completed idempotently", () => {
    let state = createParadigmPracticeState(steps.slice(0, 2));
    state = reduceParadigmPracticeState(state, { type: "NEXT" });
    state = reduceParadigmPracticeState(state, {
      type: "SUBMIT_ANSWER",
      isCorrect: true,
      verdict: "exact",
      matchedOtherForm: null,
      matchedOtherTense: null,
    });
    state = reduceParadigmPracticeState(state, { type: "NEXT" });
    expect(state.phase).toBe("completed");
    expect(state.completionCommitted).toBe(false);

    const committed = reduceParadigmPracticeState(state, { type: "MARK_COMMITTED" });
    expect(committed.completionCommitted).toBe(true);
    // Repeated NEXT or MARK_COMMITTED keeps state completed & committed
    expect(reduceParadigmPracticeState(committed, { type: "NEXT" }).phase).toBe("completed");
  });
});

describe("speaking outcome", () => {
  const speak = (key: string) =>
    ({ kind: "speak", stepKey: key }) as unknown as ParadigmLessonStep;
  const overview = { kind: "overview", stepKey: "ov_1" } as unknown as ParadigmLessonStep;
  const start = () => createParadigmPracticeState([speak("a"), overview, speak("b")]);

  test("drops later speaking steps once the learner cannot speak", () => {
    const state = reduceParadigmPracticeState(start(), {
      type: "COMPLETE_SPEAK",
      outcome: "deferred",
    });
    expect(state.steps.map((s) => s.stepKey)).toEqual(["a", "ov_1"]);
    expect(state.phase).toBe("overview");
  });

  test("keeps them after speaking", () => {
    const state = reduceParadigmPracticeState(start(), {
      type: "COMPLETE_SPEAK",
      outcome: "confident",
    });
    expect(state.steps).toHaveLength(3);
  });
});
