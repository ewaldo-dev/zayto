import { act, renderHook } from "@testing-library/react-native";
import {
  type InitialExamSessionState,
  useExamSession,
} from "../../../src/features/exam/hooks/useExamSession";
import { useExamCelebration } from "../../../src/features/post-session/hooks/useSessionCelebration";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("../../../src/core/db/repositories", () => ({
  examRepository: { saveActiveSession: jest.fn(), clearActiveSession: jest.fn() },
}));
jest.mock("../../../src/engine/audio", () => ({ suraytAudio: { stop: jest.fn() } }));
jest.mock("../../../src/engine/feedbackSounds", () => ({ playCue: jest.fn() }));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
  triggerSelectionHaptic: jest.fn(),
}));

type Question = { id: string };
type Answer = { isCorrect: boolean };
type Evaluation = { passed: boolean };
type Init = InitialExamSessionState<Question, Answer, Evaluation>;

const LEVEL_UP = { fromLevel: 1, toLevel: 2, tier: {}, totalXp: 500 } as never;

/** Runs a one-question exam and keeps what the olive did in every render of the report. */
async function finishExam({ passed = true, levelUp = false, saveFails = false }) {
  const renders: string[] = [];
  let finishSave!: () => void;
  const saving = new Promise<void>((resolve) => {
    finishSave = resolve;
  });
  const init: Init = {
    sessionId: "s1",
    needsRemediationGate: false,
    lockMessageNl: null,
    examTitle: "Toets",
    examLevel: "normal",
    questions: [{ id: "q1" }],
    answers: [],
    currentIndex: 0,
    leaveWarnings: 0,
    startedAt: Date.now(),
    timeLimitSec: 600,
    remainingSec: 600,
    shouldPersistInitial: false,
    shouldFinalizeInitial: false,
    evaluation: null,
    abortReason: null,
  };
  const { result } = await renderHook(() => {
    const session = useExamSession<Question, Answer, boolean, Evaluation, Init>({
      sessionKey: "exam",
      examKey: "exam",
      examType: "chapter",
      isPersisted: false,
      initSession: () => init,
      evaluate: (_questions, answers) => ({ passed: answers.every((a) => a.isCorrect) }),
      buildAnswer: (_question, isCorrect) => ({ isCorrect }),
      timeoutInput: false,
      buildReplacement: (question) => question,
      persistOutcome: async () => {
        await saving;
        if (levelUp) useAppStore.getState().queueLevelUp(LEVEL_UP, false);
        if (saveFails) throw new Error("disk full");
      },
      abortDialogMessageNl: "",
      abortReasonNl: "",
    });
    const olive = useExamCelebration(
      Boolean(session.evaluation?.passed) && session.outcomePersisted
    );
    if (session.evaluation) renders.push(olive.playback);
    return { session, olive };
  });
  await act(async () => result.current.session.submitAnswer(passed));
  expect(result.current.session.evaluation).toBeNull();
  expect(result.current.olive.playback).toBe("parked");
  await act(async () => finishSave());
  expect(result.current.session.evaluation).toEqual({ passed });
  return { result, renders };
}

describe("the exam olive and the level-up window", () => {
  beforeEach(() => {
    useAppStore.setState({ pendingLevelUp: null, showLevelUpModal: false });
  });

  test("the olive never starts before the level-up window, not even for one render", async () => {
    const { result, renders } = await finishExam({ levelUp: true });
    expect(useAppStore.getState().showLevelUpModal).toBe(true);
    expect(result.current.session.outcomePersisted).toBe(true);
    expect(renders).not.toContain("play");

    await act(async () => useAppStore.getState().dismissLevelUp());
    expect(result.current.olive.playback).toBe("play");
  });

  test.each([[false], [true]])(
    "without a level-up it starts (save fails: %s)",
    async (saveFails) => {
      jest.spyOn(console, "warn").mockImplementation(() => {});
      const { result } = await finishExam({ saveFails });
      expect(result.current.olive.playback).toBe("play");
    }
  );

  test("a failed exam never celebrates and keeps the level-up for later", async () => {
    const { renders } = await finishExam({ passed: false, levelUp: true });
    expect(renders).not.toContain("play");
    expect(useAppStore.getState().showLevelUpModal).toBe(false);
  });
});
