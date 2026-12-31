import type { ReminderPreset } from "../../../core/db/repositories/ReminderRepository";
import { formatDailyGoalProgressNl } from "../../../core/progress/goalGradientModel";
import { toLocalIsoDate } from "../../../core/utils/localDate";
import {
  GOAL_REMINDER_BODIES_NL,
  SCRIPT_REMINDERS_NL,
  WORD_REMINDERS_NL,
} from "./reminderMessages";
import { REMINDER_PRESETS } from "./reminderPresets";

/** Reminders stop by themselves when the app is not opened for this long. */
export const REMINDER_HORIZON_DAYS = 14;
export const REMINDER_ID_PREFIX = "practice-reminder-";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface ReminderPlanInput {
  preset: ReminderPreset;
  now: Date;
  todayXp: number;
  dailyGoalXp: number;
  hasLearnedWords: boolean;
  isSpeakingEnabled: boolean;
  /** Local day that gets no other reminder, because an earlier choice already had its time. */
  quietDateIso?: string;
}

export interface PlannedReminder {
  /** Holds the exact time, so another time or time zone is a new reminder. */
  id: string;
  date: Date;
  title: string;
  body: string;
}

/** Local calendar day as a running number, so rotation ignores daylight saving time. */
function toDayNumber(date: Date): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
}

/** True when today's time of `preset` passed while it was the learner's choice. */
export function hasReminderTimePassedToday(
  preset: ReminderPreset,
  presetSinceMs: number,
  now: Date
): boolean {
  if (preset === "off") return false;
  const { hour, minute, sundayOnly } = REMINDER_PRESETS[preset];
  if (sundayOnly && now.getDay() !== 0) return false;
  const time = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute).getTime();
  return presetSinceMs < time && time <= now.getTime();
}

/** True when `pending` names an amount of XP that is no longer what `planned` says. */
export function isOutdatedGoalReminder(
  pending: { title: string | null; body: string | null },
  planned: PlannedReminder
): boolean {
  const isGoalText = pending.body !== null && GOAL_REMINDER_BODIES_NL.includes(pending.body);
  return isGoalText && pending.title !== planned.title;
}

/**
 * Lists the separate reminders for the coming two weeks in local time. Separate dates let the
 * text rotate and let today drop out once the daily goal is reached. Until then today stays in the
 * plan, also after its time: Android may still have to deliver it.
 */
export function buildReminderPlan(input: ReminderPlanInput): PlannedReminder[] {
  const { preset, now } = input;
  if (preset === "off") return [];
  const { hour, minute, sundayOnly } = REMINDER_PRESETS[preset];
  const messages = (input.hasLearnedWords ? WORD_REMINDERS_NL : SCRIPT_REMINDERS_NL).filter(
    (message) => input.isSpeakingEnabled || !message.needsSpeaking
  );
  const horizon = new Date(now);
  horizon.setDate(horizon.getDate() + REMINDER_HORIZON_DAYS);

  const goal = formatDailyGoalProgressNl(input.todayXp, input.dailyGoalXp);

  const isTodayQuiet = goal.reached || input.quietDateIso === toLocalIsoDate(now);

  const plan: PlannedReminder[] = [];
  for (let offset = isTodayQuiet ? 1 : 0; offset <= REMINDER_HORIZON_DAYS; offset++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, hour, minute);
    if (date > horizon || (sundayOnly && date.getDay() !== 0)) continue;
    const dayNumber = toDayNumber(date);
    // Seven texts would repeat the same one every Sunday when counting days.
    const turn = sundayOnly ? Math.floor(dayNumber / 7) : dayNumber;
    const { title, body } =
      offset === 0 && goal.hintNl
        ? {
            title: `${goal.hintNl}.`,
            body: GOAL_REMINDER_BODIES_NL[turn % GOAL_REMINDER_BODIES_NL.length],
          }
        : messages[turn % messages.length];
    plan.push({ id: `${REMINDER_ID_PREFIX}${date.getTime()}`, date, title, body });
  }
  return plan;
}
