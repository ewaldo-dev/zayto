import { examRepository, lessonRepository, LessonRoundData } from "../../../core/db/repositories";
import {
  markProgressBackupDirty,
  scheduleDeferredProgressBackupSync,
} from "../../../core/backup/progressBackupService";
import { resolveRoundBonusXp } from "../../../engine/levels";
import { recordLessonCompletion } from "../../../engine/tracker";
import { useAppStore } from "../../../store/useAppStore";
import { doesLessonMatchExamKey } from "../../exam/examAccessGuard";
import {
  LessonCompletionResolution,
  LessonCompletionSnapshot,
  LessonSessionMode,
  resolveLessonCompletionState,
} from "./lessonCompletionModel";
import { readLiveCompletionSnapshot } from "./lessonRoundLoader";

interface CompleteLessonRoundParams {
  id: string | undefined;
  sessionMode: LessonSessionMode;
  examKey: string | undefined;
  roundData: LessonRoundData | null;
  correctQuizAttempts: number;
  totalQuizAttempts: number;
  onXpEarned: (xp: number) => void;
}

function clearFinishedRemediation(
  id: string,
  examKey: string,
  roundData: LessonRoundData | null
): void {
  try {
    const lessonList = roundData?.lesson
      ? [roundData.lesson]
      : lessonRepository.getAllWithProgress({ includeNonPath: true });
    if (doesLessonMatchExamKey(id, examKey, lessonList)) {
      examRepository.clearRemediation(examKey);
    }
  } catch {}
}

/** Stores the result of a finished round and decides what the summary shows next. */
export async function completeLessonRound({
  id,
  sessionMode,
  examKey,
  roundData,
  correctQuizAttempts,
  totalQuizAttempts,
  onXpEarned,
}: CompleteLessonRoundParams): Promise<{
  snapshot: LessonCompletionSnapshot | null;
  resolution: LessonCompletionResolution;
}> {
  if (sessionMode === "remediation" && examKey && id) {
    clearFinishedRemediation(id, examKey, roundData);
  }

  if (sessionMode !== "speaking") {
    try {
      const bonusXp = resolveRoundBonusXp(correctQuizAttempts, totalQuizAttempts);
      await recordLessonCompletion(bonusXp);
      onXpEarned(bonusXp);
    } catch (err) {
      console.warn("Failed to record lesson completion XP:", err);
    }
  } else {
    markProgressBackupDirty();
    scheduleDeferredProgressBackupSync((syncedAtMs) => {
      useAppStore.getState().setCloudBackupLastSyncedAtMs(syncedAtMs);
    });
  }

  const isPureRefresherRound =
    sessionMode === "normal" &&
    roundData !== null &&
    roundData.batchWords.length > 0 &&
    roundData.refresherWordIds.length === roundData.batchWords.length;

  const snapshot =
    sessionMode === "normal" && id
      ? readLiveCompletionSnapshot(id, roundData?.lesson.titleNl ?? "", 4)
      : null;

  const resolution = resolveLessonCompletionState({
    mode: sessionMode,
    snapshot,
    fallbackTitleNl: roundData?.lesson.titleNl,
    examKey,
    isPureRefresherRound,
    isEntryShortcut: false,
  });
  return { snapshot, resolution };
}
