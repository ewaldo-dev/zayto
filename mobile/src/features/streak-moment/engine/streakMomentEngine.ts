import {
  storeReviewRepository,
  streakMomentRepository,
  trackerRepository,
} from "../../../core/db/repositories";
import { toLocalIsoDate } from "../../../core/utils/localDate";
import { useAppStore } from "../../../store/useAppStore";
import { isPostSessionOfferDue } from "../../post-session/engine/postSessionOfferEngine";
import {
  isStreakMomentDue,
  resolveMomentKind,
  type StreakMoment,
} from "../model/streakMomentModel";

/** Where the learner was heading when the streak screen came in between. */
let heldAction: (() => void) | null = null;

function isLevelUpWaiting(): boolean {
  const { showLevelUpModal, pendingLevelUp } = useAppStore.getState();
  return showLevelUpModal || pendingLevelUp !== null;
}

/**
 * The streak screen that comes next, without storing anything. A level-up or an offer takes its
 * place, except on the very first day of practice: there it follows once the level-up is closed.
 * Reads SQLite, as the store may be behind.
 */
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
    const { currentStreak, restDays, coveredDates, lastActiveDateIso } = stats;
    const kind = resolveMomentKind({
      currentStreak,
      activeLearningDays: trackerRepository.countActiveLearningDays(),
    });
    if (kind !== "first") {
      const hasLevelUp = streakMoment.hadLevelUp || isLevelUpWaiting();
      if (hasLevelUp || isPostSessionOfferDue(nowMs)) return null;
    }
    return {
      kind,
      currentStreak,
      restDays,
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

/** True when leaving the result opens the streak screen, also below an open level-up. Only looks. */
export function isStreakMomentNext(nowMs: number = Date.now()): boolean {
  return readNextMoment(nowMs) !== null;
}

/**
 * Opens the streak screen and holds `action` until it closes, or runs `action` right away. This
 * is the only moment to decide: a refused screen lapses until the next practice session. Only an
 * open level-up leaves the decision to the next exit. While the screen is open, another tap on the
 * result underneath does nothing.
 */
export function leaveThroughStreakMoment(action: () => void, nowMs: number = Date.now()): void {
  const store = useAppStore.getState();
  if (store.activeStreakMoment) return;
  if (!store.streakMoment.armed || isLevelUpWaiting()) {
    action();
    return;
  }
  const moment = claimNextMoment(nowMs);
  store.setStreakMoment({ armed: false, earned: false });
  if (!moment) {
    action();
    return;
  }
  // The offers of the first day wait for the next passed session, so no screens pile up.
  if (moment.kind === "first") store.setPostSessionOffersArmed(false);
  heldAction = action;
  store.setActiveStreakMoment(moment);
}

/** Closes the streak screen and continues to where the learner was heading, once. */
export function finishStreakMoment(): void {
  const action = heldAction;
  dropStreakMoment();
  action?.();
}

/** Closes the streak screen without the old action, for when another route took over. */
export function dropStreakMoment(): void {
  heldAction = null;
  useAppStore.getState().setActiveStreakMoment(null);
}
