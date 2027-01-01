import { useState } from "react";
import { useWindowDimensions } from "react-native";
import type { OlivePlayback } from "@suryoye-ui";
import { localDayNumber, resolveSessionCelebration } from "../../../core/progress/celebrationModel";
import { useAppStore } from "../../../store/useAppStore";
import { resolveOliveSize } from "../../../theme/layout";

interface SessionCelebrationParams {
  sessionXp: number;
  finishedChapterWords?: boolean;
}

/**
 * The celebration of an earned session on its summary, fixed at the first render. A level-up or the
 * streak screen on top of the summary already celebrates that session, so the olive below it only
 * shows its end pose.
 */
export function useSessionCelebration({
  sessionXp,
  finishedChapterWords = false,
}: SessionCelebrationParams) {
  const { height, fontScale } = useWindowDimensions();
  const isCovered = useAppStore((s) => s.showLevelUpModal || s.activeStreakMoment !== null);
  const [isStill, setIsStill] = useState(isCovered);
  if (isCovered && !isStill) setIsStill(true);

  const [{ timeline, fromPct }] = useState(() => {
    const { todayXp, dailyGoalXp, sessionEndSeq } = useAppStore.getState();
    return resolveSessionCelebration({
      finishedChapterWords,
      todayXp,
      sessionXp,
      dailyGoalXp,
      dayNumber: localDayNumber(new Date()),
      sessionEndSeq,
    });
  });

  const playback: OlivePlayback = isStill ? "still" : "play";
  return { olive: { timeline, playback, size: resolveOliveSize(height, fontScale) }, fromPct };
}

/**
 * A passed exam is a celebration of its own: the olive waits until a level-up is closed.
 * `isReady` means passed and saved, because only after saving is it known if a level-up opens.
 */
export function useExamCelebration(isReady: boolean) {
  const { height, fontScale } = useWindowDimensions();
  const isLevelUpOpen = useAppStore((s) => s.showLevelUpModal);
  const playback: OlivePlayback = isReady && !isLevelUpOpen ? "play" : "parked";
  const size = resolveOliveSize(height, fontScale);
  return { timeline: "stamp" as const, playback, size };
}
