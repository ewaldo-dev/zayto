import { useState } from "react";
import { computeOnboardingProgressPct } from "../../../core/progress/goalGradientModel";
import { useAppStore } from "../../../store/useAppStore";
import { isReminderOfferDue } from "../../reminders/engine/reminderOfferEngine";
import { isStreakMomentNext } from "../../streak-moment/engine/streakMomentEngine";
import { isExamLevelOfferDue } from "../engine/examLevelOfferEngine";

/**
 * After the first lesson come the result, the exam level, and often the reminder. Read once per
 * screen, so the bar stays put while the next one opens; a permission that turns out to be
 * blocked only moves it forward.
 */
function useSeriesProgress(stepIndex: number): number {
  const isBlocked = useAppStore((s) => s.reminderDelivery === "blocked");
  const [hasReminder, setHasReminder] = useState(() => isReminderOfferDue(Date.now()));
  if (hasReminder && isBlocked) setHasReminder(false);
  return computeOnboardingProgressPct(stepIndex, hasReminder ? 3 : 2);
}

/** Undefined on every result without an exam level to choose right after it. */
export function useFirstLessonResultProgress(): number | undefined {
  const [isInSeries] = useState(() => isExamLevelOfferDue() && !isStreakMomentNext());
  const progressPct = useSeriesProgress(0);
  return isInSeries ? progressPct : undefined;
}

export function useExamLevelOfferProgress(): number {
  return useSeriesProgress(1);
}
