import { eq } from "drizzle-orm";
import { appMeta } from "../../../db/schema";
import { BaseRepository } from "./BaseRepository";

export type ScriptSpeakingStatus = "unspoken" | "needs_practice" | "confident";
export type ScriptSpeakingOutcome = "confident" | "needs_practice";
export type ScriptSpeakingMode = "silent" | "focus" | "all";

export interface ScriptSpeakingItemRecord {
  status: ScriptSpeakingStatus;
  attempts: number;
  confidentCount: number;
  pinned: boolean;
  deferred: boolean;
  lastPracticedAt: number | null;
}

export interface ScriptSpeakingSummary {
  totalCount: number;
  spokenCount: number;
  confidentCount: number;
  needsPracticeCount: number;
  deferredIds: string[];
  pinnedIds: string[];
  unspokenIds: string[];
}

const SPEAKING_STATE_META_KEY = "script_speaking_state_v1";

function createDefaultRecord(): ScriptSpeakingItemRecord {
  return {
    status: "unspoken",
    attempts: 0,
    confidentCount: 0,
    pinned: false,
    deferred: false,
    lastPracticedAt: null,
  };
}

function normalizeRecord(raw: unknown): ScriptSpeakingItemRecord {
  if (!raw || typeof raw !== "object") return createDefaultRecord();
  const rec = raw as Partial<Record<keyof ScriptSpeakingItemRecord, unknown>>;
  const status: ScriptSpeakingStatus =
    rec.status === "confident" || rec.status === "needs_practice" ? rec.status : "unspoken";
  const attempts =
    typeof rec.attempts === "number" && Number.isFinite(rec.attempts)
      ? Math.max(0, Math.round(rec.attempts))
      : 0;
  const confidentCount =
    typeof rec.confidentCount === "number" && Number.isFinite(rec.confidentCount)
      ? Math.max(0, Math.round(rec.confidentCount))
      : 0;
  const lastPracticedAt =
    typeof rec.lastPracticedAt === "number" && Number.isFinite(rec.lastPracticedAt)
      ? rec.lastPracticedAt
      : null;

  return {
    status,
    attempts,
    confidentCount,
    pinned: Boolean(rec.pinned),
    deferred: Boolean(rec.deferred),
    lastPracticedAt,
  };
}

/**
 * Drizzle ORM repository persisting per-character speaking status, self-assessment outcomes,
 * user-pinned focus items, and deferred catch-up items in SQLite app_meta.
 */
export class ScriptSpeakingRepository extends BaseRepository {
  public getAllStates(): Record<string, ScriptSpeakingItemRecord> {
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, SPEAKING_STATE_META_KEY))
      .get();
    if (!row) return {};
    try {
      const parsed = JSON.parse(row.value) as Record<string, unknown>;
      if (!parsed || typeof parsed !== "object") return {};
      const normalized: Record<string, ScriptSpeakingItemRecord> = {};
      for (const [id, entry] of Object.entries(parsed)) {
        normalized[id] = normalizeRecord(entry);
      }
      return normalized;
    } catch {
      return {};
    }
  }

  public getItemState(itemId: string): ScriptSpeakingItemRecord {
    const states = this.getAllStates();
    return states[itemId] ?? createDefaultRecord();
  }

  public recordSpeakingOutcome(
    itemId: string,
    outcome: ScriptSpeakingOutcome
  ): ScriptSpeakingItemRecord {
    const states = this.getAllStates();
    const prev = states[itemId] ?? createDefaultRecord();
    const next: ScriptSpeakingItemRecord = {
      status: outcome,
      attempts: prev.attempts + 1,
      confidentCount: prev.confidentCount + (outcome === "confident" ? 1 : 0),
      pinned: prev.pinned,
      deferred: false,
      lastPracticedAt: Date.now(),
    };
    states[itemId] = next;
    this.saveAllStates(states);
    return next;
  }

  public markDeferred(itemId: string): ScriptSpeakingItemRecord {
    const states = this.getAllStates();
    const prev = states[itemId] ?? createDefaultRecord();
    const next: ScriptSpeakingItemRecord = {
      ...prev,
      deferred: true,
    };
    states[itemId] = next;
    this.saveAllStates(states);
    return next;
  }

  public togglePinned(itemId: string): boolean {
    const states = this.getAllStates();
    const prev = states[itemId] ?? createDefaultRecord();
    const nextPinned = !prev.pinned;
    states[itemId] = {
      ...prev,
      pinned: nextPinned,
    };
    this.saveAllStates(states);
    return nextPinned;
  }

  public getSpeakingSummary(allItemIds: readonly string[]): ScriptSpeakingSummary {
    const states = this.getAllStates();
    let spokenCount = 0;
    let confidentCount = 0;
    let needsPracticeCount = 0;
    const deferredIds: string[] = [];
    const pinnedIds: string[] = [];
    const unspokenIds: string[] = [];

    for (const id of allItemIds) {
      const rec = states[id] ?? createDefaultRecord();
      if (rec.status === "confident") {
        spokenCount += 1;
        confidentCount += 1;
      } else if (rec.status === "needs_practice") {
        spokenCount += 1;
        needsPracticeCount += 1;
      } else {
        unspokenIds.push(id);
      }
      if (rec.deferred) deferredIds.push(id);
      if (rec.pinned) pinnedIds.push(id);
    }

    return {
      totalCount: allItemIds.length,
      spokenCount,
      confidentCount,
      needsPracticeCount,
      deferredIds,
      pinnedIds,
      unspokenIds,
    };
  }

  private saveAllStates(states: Record<string, ScriptSpeakingItemRecord>): void {
    this.db
      .insert(appMeta)
      .values({ key: SPEAKING_STATE_META_KEY, value: JSON.stringify(states) })
      .onConflictDoUpdate({
        target: appMeta.key,
        set: { value: JSON.stringify(states) },
      })
      .run();
  }
}
