import { Target } from "lucide-react-native";
import { type StatusLineProps, StreakTwigIcon } from "@suryoye-ui";
import type { DailyGoalProgressNl } from "../../core/progress/goalGradientModel";

/** Lines under a session summary. Pass `daily` when the card above shows another goal. */
export function buildSummaryStatusLines(
  activeToday: string | undefined,
  daily?: DailyGoalProgressNl
): StatusLineProps[] {
  const lines: StatusLineProps[] = [];
  if (activeToday) lines.push({ icon: StreakTwigIcon, text: activeToday, reached: true });
  if (daily && daily.todayXp > 0) {
    lines.push({ icon: Target, text: daily.compactInlineNl, reached: daily.reached });
  }
  return lines;
}
