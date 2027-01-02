import {
  examRepository,
  lessonRepository,
  LessonRoundData,
  skippedCheckRepository,
  studyContentRepository,
} from "../../../core/db/repositories";
import {
  markProgressBackupDirty,
  scheduleDeferredProgressBackupSync,
} from "../../../core/backup/progressBackupService";
import { isEarnedResult } from "../../../core/progress/earnedResult";
import { getLearningPath, getShortLessonTitle } from "../../../engine/learningPathMeta";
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
  firstTryCorrect: number;
  firstTryTotal: number;
  spokenCount: number;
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

/** Null when the end state cannot be read; the summary then leads back to the path. */
function readSnapshot(id: string, titleNl: string): LessonCompletionSnapshot | null {
  try {
    return readLiveCompletionSnapshot(id, titleNl);
  } catch (err) {
    console.warn("Failed to read the lesson end state:", err);
    return null;
  }
}

function takeRecommendedTitle(): string | undefined {
  try {
    const lessonId = skippedCheckRepository.takeRecommendation();
    const lesson = lessonId ? lessonRepository.getById(lessonId) : null;
    return lesson ? getShortLessonTitle(lesson.titleNl) : undefined;
  } catch (err) {
    console.warn("Failed to read the chapter recommendation:", err);
    return undefined;
  }
}

/** Stores the result of a finished round and decides what the summary shows next. */
export async function completeLessonRound({
  id,
  sessionMode,
  examKey,
  roundData,
  firstTryCorrect,
  firstTryTotal,
  spokenCount,
  onXpEarned,
}: CompleteLessonRoundParams): Promise<{
  snapshot: LessonCompletionSnapshot | null;
  resolution: LessonCompletionResolution;
  /** Decides both the sound and the figure on the summary (ADR-026). */
  isEarned: boolean;
}> {
  if (sessionMode === "remediation" && examKey && id) {
    clearFinishedRemediation(id, examKey, roundData);
  }

  if (sessionMode !== "speaking") {
    try {
      const bonusXp = resolveRoundBonusXp(firstTryCorrect, firstTryTotal);
      const practisesChapter =
        id &&
        getLearningPath().scriptTrack === "beside" &&
        (sessionMode === "normal" || sessionMode === "refresh");
      if (practisesChapter) {
        await recordLessonCompletion(bonusXp, true, (tx) => {
          studyContentRepository.markChapterPractised(id, tx);
          studyContentRepository.setLastCourseRound("words", tx);
        });
      } else {
        await recordLessonCompletion(bonusXp);
      }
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

  const liveSnapshot =
    sessionMode === "normal" && id ? readSnapshot(id, roundData?.lesson.titleNl ?? "") : null;
  const snapshot = liveSnapshot && {
    ...liveSnapshot,
    recommendedTitleNl: takeRecommendedTitle(),
  };

  const isNothingSpoken = sessionMode === "speaking" && spokenCount === 0;

  const resolution = resolveLessonCompletionState({
    mode: sessionMode,
    snapshot,
    fallbackTitleNl: roundData?.lesson.titleNl,
    examKey,
    isPureRefresherRound,
    isEntryShortcut: false,
    isNothingSpoken,
  });
  return {
    snapshot,
    resolution,
    isEarned: !isNothingSpoken && isEarnedResult(firstTryCorrect, firstTryTotal),
  };
}
