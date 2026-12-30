import type { DailyGoal } from "../preferences/userPreferencesModel";

/** XP per day for each goal. One correct answer gives 5 or 8 XP. */
export const DAILY_GOAL_XP: Readonly<Record<DailyGoal, number>> = {
  calm: 30,
  regular: 60,
  intensive: 100,
};

export const DAILY_GOAL_HINT_NL =
  "Je reeks telt al door vanaf één goed antwoord, ook zonder je dagdoel.";

export interface DailyGoalOptionItem {
  goal: DailyGoal;
  titleNl: string;
  subtitleNl: string;
}

const DAILY_GOAL_OPTIONS: readonly DailyGoalOptionItem[] = [
  { goal: "calm", titleNl: "Rustig", subtitleNl: "Ongeveer 5 goede antwoorden (30 XP)" },
  { goal: "regular", titleNl: "Regelmatig", subtitleNl: "Ongeveer 10 goede antwoorden (60 XP)" },
  { goal: "intensive", titleNl: "Intensief", subtitleNl: "Ongeveer 15 goede antwoorden (100 XP)" },
];

/** Dutch radio options for onboarding and Settings, lightest goal first. */
export function buildDailyGoalOptions(): readonly DailyGoalOptionItem[] {
  return DAILY_GOAL_OPTIONS;
}

/** Summary for the Settings row, such as "Rustig, 30 XP per dag". */
export function getDailyGoalSummaryNl(goal: DailyGoal): string {
  const option = DAILY_GOAL_OPTIONS.find((item) => item.goal === goal);
  return `${option?.titleNl ?? ""}, ${DAILY_GOAL_XP[goal]} XP per dag`;
}
