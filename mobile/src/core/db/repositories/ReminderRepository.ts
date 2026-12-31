import { eq } from "drizzle-orm";
import { appMeta } from "../../../db/schema";
import { toLocalIsoDate } from "../../utils/localDate";
import { BaseRepository } from "./BaseRepository";
import { readTodayXp } from "./activityStatsQueries";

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
  /** When the current preset was chosen; missing for a choice from before this field existed. */
  presetSinceMs?: number;
  /** Local day without another reminder, because an earlier choice already had its time. */
  quietDateIso?: string;
}

type ReminderChoiceTiming = Pick<ReminderState, "presetSinceMs" | "quietDateIso">;

function coerceChoiceTiming(parsed: Partial<ReminderState> | null): ReminderChoiceTiming {
  const since = parsed?.presetSinceMs;
  const quiet = parsed?.quietDateIso;
  return {
    ...(typeof since === "number" && Number.isFinite(since) ? { presetSinceMs: since } : {}),
    ...(typeof quiet === "string" && /^\d{4}-\d{2}-\d{2}$/.test(quiet)
      ? { quietDateIso: quiet }
      : {}),
  };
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
      ...coerceChoiceTiming(parsed),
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
  public savePreset(preset: ReminderPreset, timing: ReminderChoiceTiming = {}): ReminderState {
    return this.save({ ...this.getState(), ...timing, preset, isOfferClosed: true });
  }

  public closeOffer(): ReminderState {
    return this.save({ ...this.getState(), isOfferClosed: true });
  }

  /** XP earned on the local day of `now`; decides whether the daily goal keeps today quiet. */
  public getXpOn(now: Date): number {
    return readTodayXp(this.db, toLocalIsoDate(now));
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
