import { describeRound } from "../../alphabet/engine/scriptRoundTexts";
import { useRef, useState } from "react";
import { useRouter } from "expo-router";
import { formatBackupTimestampRelative } from "../../../core/backup/backupTimestampFormatter";
import { releaseUnlinkedFile } from "../../../core/backup/linkedProgressFile";
import { resetProgressAndDeleteBackup } from "../../../core/backup/progressBackupService";
import {
  applyProgressImport,
  getSafetyCopyCandidate,
} from "../../../core/backup/progressBackupTransfer";
import {
  analyticsRepository,
  lessonRepository,
  progressBackupRepository,
} from "../../../core/db/repositories";
import { triggerImpactHaptic, triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import {
  getDisplayPhaseNumber,
  getLearningPath,
  getShortLessonTitle,
} from "../../../engine/learningPathMeta";
import { isPathNoticePending } from "../../../engine/learningPathTransition";
import { readLearningProgress } from "../../../engine/learningProgressReader";
import { getLevelProgress, LevelProgress } from "../../../engine/levels";
import { useAppStore } from "../../../store/useAppStore";
import { hydrateStoreFromReplacedProgress } from "../../backup/engine/hydrateStoreFlags";
import { describeProgressSummary, RESTORE_ERROR_MESSAGES_NL } from "../../backup/model/backupCopy";
import { countLearnedWords } from "../../../engine/srsMastery";
import { getScriptWording } from "../../../engine/scriptWording";

export interface WelcomeBackSummary {
  levelProgress: LevelProgress;
  totalXp: number;
  currentStreak: number;
  learnedCount: number;
  learnedLabel: string;
  completedLessonsCount: number | null;
  completedLessonsLabel: string | null;
  resumeLabel: string;
  /** The learning path has an active card to go on with; a finished course has none. */
  canResumeOnPath: boolean;
}

function buildFallbackSummary(totalXp: number, currentStreak: number): WelcomeBackSummary {
  return {
    levelProgress: getLevelProgress(totalXp),
    totalXp,
    currentStreak,
    learnedCount: 0,
    learnedLabel: "Letters",
    completedLessonsCount: 0,
    completedLessonsLabel: "Schriftlessen",
    resumeLabel: "Klaar om verder te leren.",
    canResumeOnPath: false,
  };
}

function buildWelcomeBackSummary(totalXp: number, currentStreak: number): WelcomeBackSummary {
  try {
    const nowMs = Date.now();
    const lessons = lessonRepository.getAllWithProgress();
    const progress = readLearningProgress(lessons, nowMs);
    const { scriptPhase } = progress;
    const breakdown = analyticsRepository.getVocabularyBreakdown(nowMs);
    const scriptLearnedCount = scriptPhase.isSkipped
      ? 0
      : analyticsRepository.getScriptLearnedCount();

    const wordLearned = countLearnedWords(breakdown);
    const useWordMetric = wordLearned > 0 || scriptPhase.isSkipped;
    const learnedCount = useWordMetric ? wordLearned : scriptLearnedCount;
    const learnedLabel = useWordMetric
      ? learnedCount === 1
        ? "Woord"
        : "Woorden"
      : learnedCount === 1
        ? "Letter"
        : "Letters";

    const passedChapters = lessons.filter((l) => l.chapterState === "passed").length;
    // Chapters of the old path no longer count, so a zero here would read as lost progress.
    const isRenewedWithZeroChapters =
      getLearningPath().previousPath !== null && passedChapters === 0;
    const hidesCompletedTile = isRenewedWithZeroChapters && scriptPhase.completedCount === 0;
    const useChapterMetric =
      passedChapters > 0 ||
      (!isRenewedWithZeroChapters && (scriptPhase.isSkipped || wordLearned > 0));
    const completedLessonsCount = hidesCompletedTile
      ? null
      : useChapterMetric
        ? passedChapters
        : scriptPhase.completedCount;
    const completedLessonsLabel =
      completedLessonsCount === null
        ? null
        : useChapterMetric
          ? completedLessonsCount === 1
            ? "Hoofdstuk"
            : "Hoofdstukken"
          : completedLessonsCount === 1
            ? "Schriftles"
            : "Schriftlessen";

    const primary = progress.primaryAction;
    const wording = getScriptWording();
    let resumeLabel = "Alle hoofdstukken afgerond. Klaar om te herhalen.";
    if (primary) {
      if (primary.kind === "script_lesson" && primary.round) {
        resumeLabel = `Verder bij: ${describeRound(primary.round).titleNl}`;
      } else if (primary.kind === "script_lesson") {
        const lessonNum =
          primary.lesson.order ?? Math.min(scriptPhase.completedCount + 1, scriptPhase.totalCount);
        resumeLabel = `Verder bij: ${wording.phaseLabelNl ? "Deel 1, " : ""}schriftles ${lessonNum} van ${scriptPhase.totalCount}`;
      } else if (primary.kind === "script_phase_exam") {
        resumeLabel = primary.needsRemediation
          ? `Verder bij: Fouten oefenen voor ${wording.examAfterStartNl}`
          : wording.phaseLabelNl
            ? `Verder bij: Deel 1 (${wording.examTitleNl})`
            : `Verder bij: ${wording.examInSentenceNl}`;
      } else if (primary.kind === "lesson") {
        const shortTitle = getShortLessonTitle(primary.lesson.titleNl);
        resumeLabel = `Verder bij: Les ${primary.lesson.orderIndex}: ${shortTitle}`;
      } else if (primary.kind === "chapter_exam") {
        const shortTitle = getShortLessonTitle(primary.lesson.titleNl);
        resumeLabel = `Verder bij: Hoofdstuktoets ${shortTitle}`;
      } else if (primary.kind === "phase_exam") {
        const phaseNum = getDisplayPhaseNumber(primary.phase.id);
        resumeLabel = primary.needsRemediation
          ? `Verder bij: Fouten oefenen voor Fasetoets ${phaseNum}: ${primary.phase.title}`
          : `Verder bij: Fasetoets ${phaseNum}: ${primary.phase.title}`;
      } else if (primary.kind === "remediate_exam") {
        const shortTitle = getShortLessonTitle(primary.lesson.titleNl);
        resumeLabel = `Verder bij: Fouten oefenen voor ${shortTitle}`;
      } else if (primary.kind === "resume_exam" || primary.kind === "expired_exam") {
        resumeLabel = "Verder bij: Openstaande toets";
      } else if (
        primary.kind === "completed" &&
        (primary.skippedChapters || primary.resumedChapters || primary.beforeStartChapters)
      ) {
        resumeLabel = "Cursus voltooid. Klaar om te herhalen.";
      }
    }

    // The notice about the renewed path comes first, and only then does a chapter number make sense.
    const waitsForNotice = isPathNoticePending();

    return {
      levelProgress: getLevelProgress(totalXp),
      totalXp,
      currentStreak,
      learnedCount,
      learnedLabel,
      completedLessonsCount,
      completedLessonsLabel,
      resumeLabel: waitsForNotice ? "Klaar om verder te leren." : resumeLabel,
      canResumeOnPath: !waitsForNotice && primary !== null && primary.kind !== "completed",
    };
  } catch (err) {
    console.warn("Failed to build welcome-back summary:", err);
    return buildFallbackSummary(totalXp, currentStreak);
  }
}

function readCurrentSummary(): WelcomeBackSummary {
  const state = useAppStore.getState();
  return buildWelcomeBackSummary(state.totalXp, state.currentStreak);
}

function readRestoredUntilLabel(): string | null {
  const restoredAtMs = progressBackupRepository.getRestoredSnapshotAtMs();
  return restoredAtMs === null
    ? null
    : `Hersteld tot en met ${formatBackupTimestampRelative(restoredAtMs)}`;
}

/** Progress that a manual restore replaced, so a wrong file can still be undone. */
function readPreviousProgress() {
  const candidate = getSafetyCopyCandidate();
  return candidate.status === "ready"
    ? { payload: candidate.payload, description: describeProgressSummary(candidate.summary) }
    : null;
}

/**
 * Coordinates restored progress summary, continue action, and confirmed reset
 * for `WelcomeBackScreen`. Captures the summary once on mount so resetting
 * progress does not re-query SQLite or flash zeroes during transition.
 */
export function useWelcomeBackController() {
  const router = useRouter();
  const [summary, setSummary] = useState(readCurrentSummary);
  const [restoredUntilLabel, setRestoredUntilLabel] = useState(readRestoredUntilLabel);
  const [previousProgress, setPreviousProgress] = useState(readPreviousProgress);
  const [resetSheetOpen, setResetSheetOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const handleContinue = () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setErrorMessage(null);
    triggerImpactHaptic("light");
    try {
      progressBackupRepository.setWelcomeBackPending(false);
    } catch (err) {
      console.warn("Failed to clear welcome-back flag:", err);
      submittingRef.current = false;
      setErrorMessage("Kon niet verdergaan. Probeer het opnieuw.");
      return;
    }
    // Only Start asks for missing consent, and the learning path would skip it.
    if (!useAppStore.getState().legalAccepted) {
      router.replace("/onboarding");
      return;
    }
    // A reinstall drops the file link, so offer it again once the learner reaches the tabs.
    useAppStore.getState().setSaveOfferArmed(true);
    if (isPathNoticePending()) {
      router.replace("/path-renewed");
      return;
    }
    router.replace(summary.canResumeOnPath ? "/(tabs)/learn" : "/(tabs)");
  };

  const openResetSheet = () => {
    if (submittingRef.current) return;
    triggerSelectionHaptic();
    setErrorMessage(null);
    setResetSheetOpen(true);
  };

  const closeResetSheet = () => {
    setResetSheetOpen(false);
  };

  const handleRestorePrevious = () => {
    if (submittingRef.current || !previousProgress) return;
    submittingRef.current = true;
    setErrorMessage(null);
    setResetSheetOpen(false);
    try {
      const result = applyProgressImport(previousProgress.payload);
      if (result === "restored") {
        hydrateStoreFromReplacedProgress();
        setSummary(readCurrentSummary());
        setRestoredUntilLabel(readRestoredUntilLabel());
        setPreviousProgress(readPreviousProgress());
      } else {
        setErrorMessage(RESTORE_ERROR_MESSAGES_NL[result]);
      }
    } finally {
      submittingRef.current = false;
    }
  };

  const handleConfirmReset = () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setErrorMessage(null);
    triggerImpactHaptic("medium");
    setResetSheetOpen(false);
    try {
      const linkedUri = progressBackupRepository.getLinkedProgressFile()?.uri;
      resetProgressAndDeleteBackup();
      // The reset also removed the link, so the learner's own file keeps the old progress. A
      // write that is still running holds that same old progress and finishes first.
      if (linkedUri) void releaseUnlinkedFile(linkedUri);
      hydrateStoreFromReplacedProgress();
    } catch (err) {
      console.warn("Failed to reset restored learner progress:", err);
      submittingRef.current = false;
      setErrorMessage("Je voortgang kon niet worden gewist. Probeer het opnieuw.");
      return;
    }
    router.replace("/onboarding");
  };

  return {
    summary,
    restoredUntilLabel,
    previousDescription: previousProgress?.description ?? null,
    resetSheetOpen,
    errorMessage,
    handleContinue,
    openResetSheet,
    closeResetSheet,
    handleRestorePrevious,
    handleConfirmReset,
  };
}
