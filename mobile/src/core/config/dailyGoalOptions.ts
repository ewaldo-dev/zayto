import type { DailyGoal } from "../preferences/userPreferencesModel";

/** XP per day for each goal. Most correct answers give 5, 8, or 10 XP. */
export const DAILY_GOAL_XP: Readonly<Record<DailyGoal, number>> = {
  calm: 30,
  regular: 60,
  intensive: 100,
};

export const DAILY_GOAL_HINT_NL =
  "Je reeks telt al door vanaf één goed antwoord, ook zonder je dagdoel.";

export const DAILY_GOAL_SAVE_FAILED_NL =
  "Je dagdoel kon niet worden opgeslagen. Probeer het opnieuw.";

export interface DailyGoalOptionItem {
  goal: DailyGoal;
  titleNl: string;
  subtitleNl: string;
}

/** Radio options for onboarding and Settings, lightest goal first. */
export const DAILY_GOAL_OPTIONS: readonly DailyGoalOptionItem[] = [
  {
    goal: "calm",
    titleNl: "Rustig",
    subtitleNl: "Zo'n 5 goede antwoorden (30\u00a0XP)",
  },
  {
    goal: "regular",
    titleNl: "Regelmatig",
    subtitleNl: "Zo'n 10 goede antwoorden (60\u00a0XP)",
  },
  {
    goal: "intensive",
    titleNl: "Intensief",
    subtitleNl: "Zo'n 15 goede antwoorden (100\u00a0XP)",
  },
];

/** Summary for the Settings row, such as "Rustig, 30 XP per dag". */
export function getDailyGoalSummaryNl(goal: DailyGoal): string {
  const option = DAILY_GOAL_OPTIONS.find((item) => item.goal === goal);
  return `${option?.titleNl ?? ""}, ${DAILY_GOAL_XP[goal]} XP per dag`;
}
