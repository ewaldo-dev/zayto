import { useState } from "react";
import { formatActiveTodayNl } from "../../../core/progress/dayStatusModel";
import { useAppStore } from "../../../store/useAppStore";
import { isStreakMomentNext } from "../engine/streakMomentEngine";

/**
 * Streak line of a practice result. It stays away when the streak screen follows, so the number
 * is still news there. Decided once, so the line never appears under that screen.
 */
export function useResultDayLine(): string | undefined {
  const activeToday = useAppStore(formatActiveTodayNl);
  const [isStreakNext] = useState(() => isStreakMomentNext());
  return isStreakNext ? undefined : activeToday;
}
