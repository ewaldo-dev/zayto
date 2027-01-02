import type { ParadigmFormEntry } from "../../../core/db/repositories/ParadigmRepository";
import type { SpeakingCompletionOutcome } from "../../../engine/speakingEngine";
import type { ParadigmQuestionOutcome } from "./paradigmGradingModel";
import type { ParadigmLessonStep, ParadigmQuestionStep } from "./paradigmLessonBuilder";
import type { ParadigmTypingVerdict } from "./paradigmTypingEvaluator";

export type { ParadigmLessonStep, ParadigmQuestionStep };

export type ParadigmPracticePhase = "overview" | "speak" | "question" | "feedback" | "completed";

export interface ParadigmStepFeedback {
  isCorrect: boolean;
  verdict: ParadigmTypingVerdict;
  matchedOtherForm: ParadigmFormEntry | null;
  matchedOtherTense: "present" | "past" | null;
  selectedOptionId?: string | null;
}

export interface ParadigmPracticeState {
  phase: ParadigmPracticePhase;
  steps: ParadigmLessonStep[];
  currentIndex: number;
  feedback: ParadigmStepFeedback | null;
  assistedCurrentStep: boolean;
  firstTryByKey: Record<string, ParadigmQuestionOutcome>;
  formFirstTryByPerson: Record<string, boolean>;
  retriedStepKeys: string[];
  retriesQueued: number;
  spokenConfidentCount: number;
  completionCommitted: boolean;
}

export type ParadigmPracticeAction =
  | { type: "OPEN_CHEAT_SHEET" }
  | { type: "COMPLETE_SPEAK"; outcome: SpeakingCompletionOutcome }
  | {
      type: "SUBMIT_ANSWER";
      isCorrect: boolean;
      verdict: ParadigmTypingVerdict;
      matchedOtherForm: ParadigmFormEntry | null;
      matchedOtherTense: "present" | "past" | null;
      selectedOptionId?: string | null;
    }
  | { type: "NEXT" }
  | { type: "MARK_COMMITTED" };

export const MAX_PARADIGM_LESSON_RETRIES = 3;

function phaseForStep(step: ParadigmLessonStep | undefined): ParadigmPracticePhase {
  if (!step) return "completed";
  if (step.kind === "overview") return "overview";
  if (step.kind === "speak") return "speak";
  return "question";
}

export function createParadigmPracticeState(
  initialSteps: readonly ParadigmLessonStep[]
): ParadigmPracticeState {
  const steps = [...initialSteps];
  return {
    phase: phaseForStep(steps[0]),
    steps,
    currentIndex: 0,
    feedback: null,
    assistedCurrentStep: false,
    firstTryByKey: {},
    formFirstTryByPerson: {},
    retriedStepKeys: [],
    retriesQueued: 0,
    spokenConfidentCount: 0,
    completionCommitted: false,
  };
}

/**
 * Finds the insertion index for a retry at the end of the current cluster (before the next
 * overview or mixed check, or at the end of the steps list).
 */
function findRetryInsertIndex(steps: readonly ParadigmLessonStep[], currentIndex: number): number {
  const current = steps[currentIndex];
  if (!current || current.kind !== "question") return steps.length;
  for (let i = currentIndex + 1; i < steps.length; i += 1) {
    const step = steps[i];
    if (step.kind === "overview") return i;
    if (step.kind === "question" && step.isMixedCheck && !current.isMixedCheck) return i;
  }
  return steps.length;
}

export function reduceParadigmPracticeState(
  state: ParadigmPracticeState,
  action: ParadigmPracticeAction
): ParadigmPracticeState {
  if (action.type === "MARK_COMMITTED") {
    return state.completionCommitted ? state : { ...state, completionCommitted: true };
  }

  if (state.phase === "completed") {
    return state;
  }

  const currentStep = state.steps[state.currentIndex];

  if (action.type === "OPEN_CHEAT_SHEET") {
    if (state.phase !== "question" || currentStep?.kind !== "question") return state;
    if (!currentStep.allowCheatSheet) return state;
    return { ...state, assistedCurrentStep: true };
  }

  if (action.type === "COMPLETE_SPEAK") {
    if (state.phase !== "speak" || currentStep?.kind !== "speak") return state;
    const nextIndex = state.currentIndex + 1;
    // "Can't speak now" holds for the rest of the lesson, so later series do not ask again.
    const steps =
      action.outcome === "deferred"
        ? state.steps.filter((step, i) => i < nextIndex || step.kind !== "speak")
        : state.steps;
    const nextStep = steps[nextIndex];
    return {
      ...state,
      steps,
      phase: phaseForStep(nextStep),
      currentIndex: nextIndex,
      feedback: null,
      assistedCurrentStep: false,
      spokenConfidentCount:
        action.outcome === "confident"
          ? state.spokenConfidentCount + 1
          : state.spokenConfidentCount,
    };
  }

  if (action.type === "SUBMIT_ANSWER") {
    if (state.phase !== "question" || currentStep?.kind !== "question") return state;

    const isRetry = Boolean(currentStep.isRetry);
    // Recognition with cheat sheet never earns free first-try credit (Aanscherping #10).
    const assistedRecognition = state.assistedCurrentStep && currentStep.skill === "recognition";
    const effectiveFirstTryCorrect = action.isCorrect && !assistedRecognition;

    const nextFirstTryByKey = { ...state.firstTryByKey };
    const nextFormFirstTry = { ...state.formFirstTryByPerson };
    if (!isRetry && !nextFirstTryByKey[currentStep.stepKey]) {
      nextFirstTryByKey[currentStep.stepKey] = {
        skill: currentStep.skill,
        firstTryCorrect: effectiveFirstTryCorrect,
        wasAssisted: state.assistedCurrentStep,
      };
      const person = currentStep.targetForm.person;
      const prevPersonOk = nextFormFirstTry[person];
      nextFormFirstTry[person] =
        prevPersonOk === undefined
          ? effectiveFirstTryCorrect
          : prevPersonOk && effectiveFirstTryCorrect;
    }

    let nextSteps = state.steps;
    let nextRetriedKeys = state.retriedStepKeys;
    let nextRetriesQueued = state.retriesQueued;

    const needsRetry = !action.isCorrect || assistedRecognition;
    if (
      needsRetry &&
      !isRetry &&
      !state.retriedStepKeys.includes(currentStep.stepKey) &&
      state.retriesQueued < MAX_PARADIGM_LESSON_RETRIES
    ) {
      const retryStep: ParadigmQuestionStep = {
        ...currentStep,
        stepKey: `${currentStep.stepKey}_retry`,
        isRetry: true,
        allowCheatSheet: false,
      };
      const insertAt = findRetryInsertIndex(state.steps, state.currentIndex);
      nextSteps = [
        ...state.steps.slice(0, insertAt),
        retryStep,
        ...state.steps.slice(insertAt),
      ];
      nextRetriedKeys = [...state.retriedStepKeys, currentStep.stepKey];
      nextRetriesQueued = state.retriesQueued + 1;
    }

    return {
      ...state,
      phase: "feedback",
      steps: nextSteps,
      feedback: {
        isCorrect: action.isCorrect,
        verdict: action.verdict,
        matchedOtherForm: action.matchedOtherForm,
        matchedOtherTense: action.matchedOtherTense,
        selectedOptionId: action.selectedOptionId ?? null,
      },
      firstTryByKey: nextFirstTryByKey,
      formFirstTryByPerson: nextFormFirstTry,
      retriedStepKeys: nextRetriedKeys,
      retriesQueued: nextRetriesQueued,
    };
  }

  if (action.type === "NEXT") {
    if (state.phase === "question") return state;
    const nextIndex = state.currentIndex + 1;
    const nextStep = state.steps[nextIndex];
    return {
      ...state,
      phase: phaseForStep(nextStep),
      currentIndex: nextIndex,
      feedback: null,
      assistedCurrentStep: false,
    };
  }

  return state;
}
