import { PRACTICE_DAYS_PER_REST_DAY } from "../../engine/streakModel";

interface StreakToday {
  practicedToday: boolean;
  currentStreak: number;
}

export function formatDayCountNl(days: number): string {
  return days === 1 ? "1 dag" : `${days} dagen`;
}

/** Summary line that today counts for the streak, whether or not the daily goal is reached. */
export function formatActiveTodayNl({
  practicedToday,
  currentStreak,
}: StreakToday): string | undefined {
  return practicedToday
    ? `Vandaag actief, reeks van ${formatDayCountNl(currentStreak)}`
    : undefined;
}

export function formatStreakAccessibilityNl({
  practicedToday,
  currentStreak,
}: StreakToday): string {
  const today = practicedToday ? "vandaag actief" : "vandaag nog niet geoefend";
  return `Reeks van ${formatDayCountNl(currentStreak)}, ${today}`;
}

/** Invitation before the first correct answer of the day. */
export function formatStartTodayNl(currentStreak: number): string {
  return currentStreak > 0
    ? "Eén goed antwoord en je reeks telt door"
    : "Eén goed antwoord start je reeks";
}

/** Saved rest days, or how many practice days are left until the next one. */
export function formatRestDaysNl({
  restDays,
  currentStreak,
}: {
  restDays: number;
  currentStreak: number;
}): string | null {
  if (currentStreak === 0) return null;
  if (restDays === 1) return "1 rustdag gespaard. Die vangt een gemiste dag vanzelf op.";
  if (restDays > 1) {
    return `${restDays} rustdagen gespaard, meer kan niet. Ze vangen gemiste dagen vanzelf op.`;
  }
  const daysLeft = PRACTICE_DAYS_PER_REST_DAY - (currentStreak % PRACTICE_DAYS_PER_REST_DAY);
  return `Nog ${daysLeft} ${daysLeft === 1 ? "oefendag" : "oefendagen"} en je spaart een rustdag`;
}

/** Describes a day that did not count for the streak. */
export function formatInactiveDayNl({
  isCovered,
  isToday,
  studySeconds,
}: {
  isCovered: boolean;
  isToday: boolean;
  studySeconds: number;
}): string {
  if (isCovered) return "Rustdag, je reeks loopt door";
  if (studySeconds > 0) return "Kort geoefend";
  return isToday ? "Nog niet geoefend" : "Niet geoefend";
}
