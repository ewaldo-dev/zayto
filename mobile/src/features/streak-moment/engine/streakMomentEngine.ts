import {
  storeReviewRepository,
  streakMomentRepository,
  trackerRepository,
} from "../../../core/db/repositories";
import { toLocalIsoDate } from "../../../core/utils/localDate";
import { useAppStore } from "../../../store/useAppStore";
import {
  isStreakMomentDue,
  resolveMomentKind,
  type StreakMoment,
} from "../model/streakMomentModel";

function isLevelUpWaiting(): boolean {
  const { showLevelUpModal, pendingLevelUp } = useAppStore.getState();
  return showLevelUpModal || pendingLevelUp !== null;
}

/** The streak screen of today, if it is due. Reads SQLite, as the store may be behind. */
function readNextMoment(nowMs: number): StreakMoment | null {
  const { streakMoment } = useAppStore.getState();
  if (!streakMoment.armed) return null;
  try {
    const todayIso = toLocalIsoDate(new Date(nowMs));
    const stats = trackerRepository.getStatsSnapshot(todayIso);
    const isDue = isStreakMomentDue({
      ...streakMoment,
      practicedToday: stats.practicedToday,
      todayXp: stats.todayXp,
      todayReviews: stats.todayReviews,
      lastShownIso: streakMomentRepository.getLastShownIso(),
      todayIso,
      lastReviewPromptAtMs: storeReviewRepository.getState().lastPromptedAtMs,
      nowMs,
    });
    if (!isDue) return null;
    const { currentStreak, restDays, restDayEarnedToday, coveredDates, lastActiveDateIso } = stats;
    const kind = resolveMomentKind({
      currentStreak,
      activeLearningDays: trackerRepository.countActiveLearningDays(),
    });
    return {
      kind,
      currentStreak,
      restDays,
      restDayEarnedToday,
      coveredDates,
      lastActiveDateIso,
      todayIso,
      isEarned: streakMoment.earned,
    };
  } catch (err) {
    console.warn("Failed to evaluate the streak screen:", err);
    return null;
  }
}

/** The day is stored before the screen opens, so closing the app never causes a repeat. */
function claimNextMoment(nowMs: number): StreakMoment | null {
  const moment = readNextMoment(nowMs);
  if (!moment) return null;
  try {
    streakMomentRepository.markShown(moment.todayIso);
    return moment;
  } catch (err) {
    console.warn("Failed to store the streak screen:", err);
    return null;
  }
}

/**
 * Opens the streak screen over the result of the session that just ended. An open level-up keeps
 * it waiting; otherwise this is the only moment to decide, so a refused screen lapses until the
 * next practice session.
 */
export function openStreakMoment(nowMs: number = Date.now()): void {
  const store = useAppStore.getState();
  if (!store.streakMoment.armed || isLevelUpWaiting()) return;
  const moment = claimNextMoment(nowMs);
  store.setStreakMoment({ armed: false, earned: false });
  if (!moment) return;
  if (moment.kind === "first") {
    // After the first day of practice only the reminder is offered; the rest waits its turn.
    store.setExamLevelOfferArmed(false);
    store.setSaveOfferArmed(false);
  }
  store.setActiveStreakMoment(moment);
}

export function closeStreakMoment(): void {
  useAppStore.getState().setActiveStreakMoment(null);
}

/** Closes the level-up and opens a waiting streak screen in the same update. */
export function closeLevelUp(): void {
  useAppStore.getState().dismissLevelUp();
  openStreakMoment();
}

/** The learner left a session halfway and the exercise is gone: a level-up first, then the streak. */
export function arriveFromSession(): void {
  const store = useAppStore.getState();
  store.triggerPendingLevelUp();
  openStreakMoment();
  store.setIsLeavingSession(false);
}

/** Another exercise may be open already, so what waited lapses until the next practice session. */
export function cancelLeavingSession(): void {
  const store = useAppStore.getState();
  store.setStreakMoment({ armed: false, earned: false });
  store.setIsLeavingSession(false);
}
