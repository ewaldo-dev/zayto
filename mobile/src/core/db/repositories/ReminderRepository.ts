import { and, eq, gte } from "drizzle-orm";
import {
  appMeta,
  dailyActivity,
  speakingProgress,
  srsReviewLogs,
  studyMilestones,
} from "../../../db/schema";
import { toLocalIsoDate } from "../../utils/localDate";
import { BaseRepository } from "./BaseRepository";
import { ACTIVE_DAY_WHERE } from "./activityStatsQueries";

/** Practice reminder choice and offer history of this device. Never backed up. */
export const REMINDER_META_KEY = "practice_reminder_state";

const REMINDER_PRESETS = ["off", "afternoon", "evening", "sunday"] as const;
export type ReminderPreset = (typeof REMINDER_PRESETS)[number];

export interface ReminderState {
  preset: ReminderPreset;
  offerCount: number;
  lastOfferedAtMs: number | null;
  /** The learner chose in settings or on the offer, or the OS prompt was refused. */
  isOfferClosed: boolean;
}

const DEFAULT_REMINDER_STATE: ReminderState = {
  preset: "off",
  offerCount: 0,
  lastOfferedAtMs: null,
  isOfferClosed: false,
};

function coerceReminderState(raw: string | undefined): ReminderState {
  try {
    const parsed = JSON.parse(raw ?? "{}") as Partial<ReminderState> | null;
    const count = parsed?.offerCount;
    const offeredAt = parsed?.lastOfferedAtMs;
    return {
      preset: REMINDER_PRESETS.find((preset) => preset === parsed?.preset) ?? "off",
      offerCount:
        typeof count === "number" && Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0,
      lastOfferedAtMs:
        typeof offeredAt === "number" && Number.isFinite(offeredAt) ? offeredAt : null,
      isOfferClosed: parsed?.isOfferClosed === true,
    };
  } catch {
    return DEFAULT_REMINDER_STATE;
  }
}

/**
 * Drizzle ORM repository for the practice reminder choice. The OS permission is a separate fact
 * that only the device knows, so it is never stored here.
 */
export class ReminderRepository extends BaseRepository {
  public getState(): ReminderState {
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, REMINDER_META_KEY))
      .get();
    return coerceReminderState(row?.value);
  }

  /** Counts an offer as it opens, so swiping the app away also counts as "Later". */
  public recordOffered(nowMs: number = Date.now()): ReminderState {
    const state = this.getState();
    return this.save({ ...state, offerCount: state.offerCount + 1, lastOfferedAtMs: nowMs });
  }

  /** Any explicit choice, including "off", makes a further offer pointless. */
  public savePreset(preset: ReminderPreset): ReminderState {
    return this.save({ ...this.getState(), preset, isOfferClosed: true });
  }

  public closeOffer(): ReminderState {
    return this.save({ ...this.getState(), isOfferClosed: true });
  }

  /**
   * True once the learner practiced anything on the local day of `now`. Follows the streak rule
   * and adds the practice that rule cannot see: repeated stories only move their milestone, exam
   * dialogues only leave a review log, and speaking from the dictionary only updates its item.
   */
  public hasPracticedOn(now: Date): boolean {
    const activeDay = this.db
      .select({ dateIso: dailyActivity.dateIso })
      .from(dailyActivity)
      .where(and(eq(dailyActivity.dateIso, toLocalIsoDate(now)), ACTIVE_DAY_WHERE))
      .get();
    if (activeDay) return true;
    const startMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const milestone = this.db
      .select({ key: studyMilestones.key })
      .from(studyMilestones)
      .where(gte(studyMilestones.completedAt, startMs))
      .limit(1)
      .get();
    if (milestone) return true;
    const reviewLog = this.db
      .select({ id: srsReviewLogs.id })
      .from(srsReviewLogs)
      .where(gte(srsReviewLogs.reviewedAt, startMs))
      .limit(1)
      .get();
    if (reviewLog) return true;
    const spokenItem = this.db
      .select({ itemId: speakingProgress.itemId })
      .from(speakingProgress)
      .where(gte(speakingProgress.lastPracticedAt, startMs))
      .limit(1)
      .get();
    return spokenItem !== undefined;
  }

  private save(state: ReminderState): ReminderState {
    const value = JSON.stringify(state);
    this.db
      .insert(appMeta)
      .values({ key: REMINDER_META_KEY, value })
      .onConflictDoUpdate({ target: appMeta.key, set: { value } })
      .run();
    return state;
  }
}
