import { useMemo, useState } from "react";
import { useRouter } from "expo-router";
import { resetProgressAndDeleteBackup } from "../../../core/backup/progressBackupService";
import {
  analyticsRepository,
  examRepository,
  feedbackRepository,
  lessonRepository,
  progressBackupRepository,
  studyContentRepository,
} from "../../../core/db/repositories";
import { hydrateUserPreferencesFromDb } from "../../../core/preferences/userPreferencesActions";
import { triggerImpactHaptic, triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { resolveLearningProgress } from "../../../engine/learningProgress";
import { getLevelProgress, LevelProgress } from "../../../engine/levels";
import { syncUserStatsFromDb } from "../../../engine/tracker";
import { useAppStore } from "../../../store/useAppStore";
import { resolveScriptPhaseSummary } from "../../alphabet/engine/scriptCurriculum";
import { SCRIPT_PHASE_EXAM_KEY } from "../../alphabet/engine/scriptExamEngine";
import { syncSentryActivation } from "../../feedback/engine/sentrySetup";

export interface WelcomeBackSummary {
  levelProgress: LevelProgress;
  totalXp: number;
  currentStreak: number;
  learnedCount: number;
  learnedLabel: string;
  completedLessonsCount: number;
  completedLessonsLabel: string;
  resumeLabel: string;
}

function buildWelcomeBackSummary(totalXp: number, currentStreak: number): WelcomeBackSummary {
  const nowMs = Date.now();
  const lessons = lessonRepository.getAllWithProgress();
  const examResults = examRepository.getAllResults();
  const activeSessions = examRepository.getActiveSessionSummaries();
  const scriptPhase = resolveScriptPhaseSummary(
    studyContentRepository.getScriptLessonProgress(),
    studyContentRepository.isScriptPhaseSkipped(),
    examResults[SCRIPT_PHASE_EXAM_KEY] ?? null
  );
  const breakdown = analyticsRepository.getVocabularyBreakdown(nowMs);
  const scriptLearnedCount = scriptPhase.isSkipped
    ? 0
    : analyticsRepository.getScriptLearnedCount();
  const progress = resolveLearningProgress(
    lessons,
    examResults,
    activeSessions,
    nowMs,
    scriptPhase
  );

  const wordLearned = breakdown.learningCount + breakdown.reviewCount + breakdown.masteredCount;
  const useWordMetric = wordLearned > 0 || scriptPhase.isSkipped || scriptPhase.isCompleted;
  const learnedCount = useWordMetric ? wordLearned : scriptLearnedCount;
  const learnedLabel = useWordMetric
    ? learnedCount === 1
      ? "Woord"
      : "Woorden"
    : learnedCount === 1
      ? "Letter"
      : "Letters";

  const passedChapters = lessons.filter((l) => l.chapterState === "passed").length;
  const completedLessonsCount = passedChapters > 0 ? passedChapters : scriptPhase.completedCount;
  const completedLessonsLabel =
    passedChapters > 0
      ? completedLessonsCount === 1
        ? "Hoofdstuk"
        : "Hoofdstukken"
      : completedLessonsCount === 1
        ? "Schriftles"
        : "Schriftlessen";

  const primary = progress.primaryAction;
  let resumeLabel = "Alle hoofdstukken afgerond. Klaar om te herhalen.";
  if (primary) {
    if (primary.kind === "script_lesson") {
      const nextLessonNumber = Math.min(scriptPhase.completedCount + 1, scriptPhase.totalCount);
      resumeLabel = `Verder bij: Deel 1, schriftles ${nextLessonNumber} van ${scriptPhase.totalCount}`;
    } else if (primary.kind === "script_phase_exam") {
      resumeLabel = "Verder bij: Deel 1 (Fasetoets 1: Het Schrift)";
    } else if (primary.kind === "lesson") {
      resumeLabel = `Verder bij: Les ${primary.lesson.orderIndex}: ${primary.lesson.titleNl}`;
    } else if (primary.kind === "chapter_exam") {
      resumeLabel = `Verder bij: Hoofdstuktoets ${primary.lesson.titleNl}`;
    } else if (primary.kind === "phase_exam") {
      resumeLabel = `Verder bij: Fasetoets ${primary.phase.title}`;
    } else if (primary.kind === "remediate_exam") {
      resumeLabel = "Verder bij: Herhaling voor toets";
    } else if (primary.kind === "resume_exam" || primary.kind === "expired_exam") {
      resumeLabel = "Verder bij: Openstaande toets";
    } else if (primary.kind === "completed") {
      resumeLabel = "Alle hoofdstukken afgerond. Klaar om te herhalen.";
    }
  }

  return {
    levelProgress: getLevelProgress(totalXp),
    totalXp,
    currentStreak,
    learnedCount,
    learnedLabel,
    completedLessonsCount,
    completedLessonsLabel,
    resumeLabel,
  };
}

/**
 * Coordinates restored progress summary, continue action, and confirmed reset
 * for `WelcomeBackScreen`.
 */
export function useWelcomeBackController() {
  const router = useRouter();
  const totalXp = useAppStore((s) => s.totalXp);
  const currentStreak = useAppStore((s) => s.currentStreak);
  const [resetSheetOpen, setResetSheetOpen] = useState(false);

  const summary = useMemo(
    () => buildWelcomeBackSummary(totalXp, currentStreak),
    [totalXp, currentStreak]
  );

  const handleContinue = () => {
    triggerImpactHaptic("light");
    try {
      progressBackupRepository.setWelcomeBackPending(false);
    } catch (err) {
      console.warn("Failed to clear welcome-back flag:", err);
    }
    router.replace("/(tabs)");
  };

  const openResetSheet = () => {
    triggerSelectionHaptic();
    setResetSheetOpen(true);
  };

  const closeResetSheet = () => {
    setResetSheetOpen(false);
  };

  const handleConfirmReset = () => {
    triggerImpactHaptic("medium");
    setResetSheetOpen(false);
    try {
      resetProgressAndDeleteBackup();
      hydrateUserPreferencesFromDb();
      syncUserStatsFromDb();
      const store = useAppStore.getState();
      const crashReportingEnabled = feedbackRepository.getCrashReportingEnabled();
      store.setLegalAccepted(false);
      store.setCloudBackupEnabled(true);
      store.setCloudBackupLastSyncedAtMs(null);
      store.setFeedbackShakeEnabled(feedbackRepository.getShakeEnabled());
      store.setCrashReportingEnabled(crashReportingEnabled);
      syncSentryActivation(false, crashReportingEnabled);
    } catch (err) {
      console.warn("Failed to reset restored learner progress:", err);
    }
    router.replace("/onboarding");
  };

  return {
    summary,
    resetSheetOpen,
    handleContinue,
    openResetSheet,
    closeResetSheet,
    handleConfirmReset,
  };
}
