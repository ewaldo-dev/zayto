import { useEffect, useMemo, useRef, useState } from "react";
import { isEarnedResult } from "../../../core/progress/earnedResult";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { alphabetRepository, studyContentRepository } from "../../../core/db/repositories";
import { updateUserPreferences } from "../../../core/preferences/userPreferencesActions";
import { suraytAudio } from "../../../engine/audio";
import { endSession } from "../../../engine/sessionFeedback";
import { recordExerciseAttempt, recordLessonCompletion } from "../../../engine/tracker";
import { useAnswerFeedback } from "../../../hooks/useAnswerFeedback";
import { useAppStore } from "../../../store/useAppStore";
import { useAnswerAssistance } from "../../quiz/hooks/useAnswerAssistance";
import { WritingExerciseOutcome } from "../../writing/components/WritingExerciseStep";
import { buildLetterTarget } from "../../writing/engine/writingTargetBuilder";
import { AlphabetQuizFocus, AlphabetQuizQuestion, buildAlphabetQuiz } from "../engine/alphabetQuiz";
import { buildAlphabetPracticeAttempt } from "../model/practiceAttemptModel";

const ROUND_SIZE = 10;

function nowMs(): number {
  return Date.now();
}

export function useAlphabetPracticeController(focusParam?: string) {
  const quizFocus: AlphabetQuizFocus =
    focusParam === "letters" || focusParam === "vowels" || focusParam === "write"
      ? focusParam
      : "all";
  const silentMode = useAppStore((s) => s.reviewSilentMode);
  const [writingMuted, setWritingMuted] = useState(false);

  const letters = useMemo(() => alphabetRepository.getAllLetters("syriac"), []);
  const vowels = useMemo(() => alphabetRepository.getAllVowels(), []);

  const [questions, setQuestions] = useState<AlphabetQuizQuestion[]>(() =>
    buildAlphabetQuiz(letters, vowels, {
      count: quizFocus === "write" ? 8 : ROUND_SIZE,
      silentMode,
      focus: quizFocus,
      includeWriting: !writingMuted,
    })
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);
  const questionStartRef = useRef<number>(nowMs());
  const finishingRef = useRef<boolean>(false);
  const lastAdvancedIdRef = useRef<string | null>(null);
  const { resetAssistance, markAudioAutoplayed, markManualPlay, getWasAssisted } =
    useAnswerAssistance();
  const { answered, checked, reset: resetFeedback, hasRightAnswer } = useAnswerFeedback();
  const mountedFocusRef = useRef<AlphabetQuizFocus>(quizFocus);

  useEffect(() => {
    if (mountedFocusRef.current === quizFocus) return;
    mountedFocusRef.current = quizFocus;
    finishingRef.current = false;
    lastAdvancedIdRef.current = null;
    setQuestions(
      buildAlphabetQuiz(letters, vowels, {
        count: quizFocus === "write" ? 8 : ROUND_SIZE,
        silentMode,
        focus: quizFocus,
        includeWriting: !writingMuted,
      })
    );
    setCurrentIndex(0);
    setSelectedId(null);
    setCorrectCount(0);
    setSessionXp(0);
    setIsFinished(false);
    resetFeedback();
  }, [letters, quizFocus, silentMode, vowels, writingMuted, resetFeedback]);

  const current = questions[currentIndex] ?? null;
  const activeWriteTarget = useMemo(() => {
    if (current?.type !== "write_letter" || !current.writeGlyph) return null;
    return buildLetterTarget(current.writeGlyph, {
      form: current.writeForm ?? "isolated",
    });
  }, [current]);

  // Also runs before the next step autoplays, so a clip never plays on into another question.
  useEffect(() => {
    return () => {
      suraytAudio.stop();
    };
  }, [currentIndex, isFinished]);

  useEffect(() => {
    resetAssistance();
  }, [current, resetAssistance]);

  useEffect(() => {
    if (!current || isFinished || silentMode) return;
    if (current.type === "audio_to_serto" && (current.audioUrl || current.audioAltUrl)) {
      markAudioAutoplayed();
      suraytAudio.playPronunciation(current.id, current.audioUrl, 1.0, current.audioAltUrl, {
        haptic: false,
      });
    }
  }, [current, isFinished, silentMode, markAudioAutoplayed]);

  useEffect(() => {
    questionStartRef.current = nowMs();
  }, [current?.id]);

  const logPracticeAttempt = (
    question: AlphabetQuizQuestion,
    isCorrect: boolean,
    responseTimeMs: number,
    wasAssisted: boolean
  ) => {
    const attempt = buildAlphabetPracticeAttempt(question, isCorrect, responseTimeMs, vowels);
    if (!attempt) return;
    recordExerciseAttempt({ ...attempt, wasAssisted })
      .then((res) => {
        if (res.xpEarned > 0) {
          setSessionXp((prev) => prev + res.xpEarned);
        }
      })
      .catch(() => {});
  };

  const handleSelect = (optionId: string) => {
    if (!current || selectedId !== null) return;
    setSelectedId(optionId);
    const isRight = optionId === current.correctOptionId;
    logPracticeAttempt(current, isRight, nowMs() - questionStartRef.current, getWasAssisted());
    answered(isRight);
    if (isRight) {
      setCorrectCount((prev) => prev + 1);
    }
  };

  const handleNext = async (overrideCorrectCount?: number) => {
    const effectiveCorrect = overrideCorrectCount ?? correctCount;
    if (currentIndex + 1 >= questions.length) {
      if (finishingRef.current) return;
      finishingRef.current = true;
      const accuracyPct = Math.round((effectiveCorrect / questions.length) * 100);
      const bonusXp = effectiveCorrect * 2;
      try {
        try {
          studyContentRepository.recordAlphabetQuizScore(accuracyPct);
        } catch (err) {
          console.warn("Failed to record alphabet quiz milestone:", err);
        }
        try {
          await recordLessonCompletion(bonusXp);
          setSessionXp((prev) => prev + bonusXp);
        } catch (err) {
          console.warn("Failed to record alphabet practice XP:", err);
        }
        endSession(isEarnedResult(effectiveCorrect, questions.length));
        setIsFinished(true);
      } finally {
        finishingRef.current = false;
      }
      return;
    }
    const stepKey = `${currentIndex}_${current?.id ?? ""}`;
    if (lastAdvancedIdRef.current === stepKey) return;
    lastAdvancedIdRef.current = stepKey;
    setCurrentIndex((prev) => prev + 1);
    setSelectedId(null);
  };

  const handleWriteComplete = (outcome: WritingExerciseOutcome) => {
    if (current) {
      logPracticeAttempt(
        current,
        outcome.passed,
        nowMs() - questionStartRef.current,
        outcome.wasAssisted
      );
      // The writing check already gave the haptic, and the sound of each failed drawing.
      const sound = outcome.passed && currentIndex + 1 < questions.length;
      answered(outcome.passed, { haptic: false, sound });
    }
    const nextCorrect = outcome.passed ? correctCount + 1 : correctCount;
    if (outcome.passed) {
      setCorrectCount(nextCorrect);
    }
    void handleNext(nextCorrect);
  };

  const replaceRemainingQuestions = (
    predicate: (q: AlphabetQuizQuestion) => boolean,
    fromIndex: number,
    nextSilent: boolean,
    nextWritingMuted: boolean
  ) => {
    setQuestions((prev) => {
      const toReplaceCount = prev.slice(fromIndex).filter(predicate).length;
      if (toReplaceCount === 0) return prev;
      const fallbackFocus = quizFocus === "write" && nextWritingMuted ? "letters" : quizFocus;
      const replacements = buildAlphabetQuiz(letters, vowels, {
        count: Math.max(toReplaceCount * 2, ROUND_SIZE),
        silentMode: nextSilent,
        focus: fallbackFocus,
        includeWriting: !nextWritingMuted,
      }).filter((q) => !predicate(q));
      let repIdx = 0;
      return prev.map((q, idx) => {
        if (idx < fromIndex || !predicate(q)) return q;
        const replacement = replacements[repIdx];
        if (!replacement) return q;
        repIdx += 1;
        return { ...replacement, id: `${replacement.id}_sub_${idx}` };
      });
    });
  };

  const handleSkipWriting = () => {
    setWritingMuted(true);
    setSelectedId(null);
    replaceRemainingQuestions((q) => q.type === "write_letter", currentIndex, silentMode, true);
  };

  const handleUnmuteWriting = () => {
    setWritingMuted(false);
  };

  const handleRestart = () => {
    triggerSelectionHaptic();
    finishingRef.current = false;
    lastAdvancedIdRef.current = null;
    setQuestions(
      buildAlphabetQuiz(letters, vowels, {
        count: quizFocus === "write" ? 8 : ROUND_SIZE,
        silentMode,
        focus: quizFocus,
        includeWriting: !writingMuted,
      })
    );
    setCurrentIndex(0);
    setSelectedId(null);
    setCorrectCount(0);
    setSessionXp(0);
    setIsFinished(false);
    resetFeedback();
  };

  const toggleSilent = () => {
    const nextSilent = !useAppStore.getState().reviewSilentMode;
    if (!updateUserPreferences({ reviewSilentMode: nextSilent })) return;
    triggerSelectionHaptic();
    if (nextSilent) {
      suraytAudio.stop();
      const fromIndex = selectedId === null ? currentIndex : currentIndex + 1;
      replaceRemainingQuestions((q) => q.type === "audio_to_serto", fromIndex, true, writingMuted);
    }
  };

  const answeredCount = currentIndex + (selectedId !== null ? 1 : 0);
  const sessionSoFar = {
    firstTryCorrect: correctCount,
    firstTryTotal: answeredCount,
    spokenCount: 0,
    hasRightAnswer,
  };

  return {
    hasSessionProgress: questions.length > 0 && !isFinished && answeredCount > 0,
    sessionSoFar,
    quizFocus,
    silentMode,
    writingMuted,
    questions,
    currentIndex,
    current,
    activeWriteTarget,
    selectedId,
    correctCount,
    sessionXp,
    isFinished,
    isDrawing,
    setIsDrawing,
    markManualPlay,
    handleSelect,
    handleNext,
    handleCheckAnswered: checked,
    handleWriteComplete,
    handleSkipWriting,
    handleUnmuteWriting,
    handleRestart,
    toggleSilent,
  };
}
