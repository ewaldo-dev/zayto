import { eq, inArray } from "drizzle-orm";
import {
  appMeta,
  SpeakingItemKind,
  SpeakingMode,
  SpeakingOutcome,
  speakingProgress,
  SpeakingProgressRow,
  SpeakingStatus,
} from "../../../db/schema";
import { BaseRepository } from "./BaseRepository";

export type { SpeakingItemKind, SpeakingMode, SpeakingOutcome, SpeakingStatus };

export interface SpeakingItemRecord {
  status: SpeakingStatus;
  attempts: number;
  confidentCount: number;
  pinned: boolean;
  deferred: boolean;
  lastPracticedAt: number | null;
}

export interface SpeakingSummary {
  totalCount: number;
  spokenCount: number;
  confidentCount: number;
  needsPracticeCount: number;
  deferredIds: string[];
  pinnedIds: string[];
  unspokenIds: string[];
}

const LEGACY_SCRIPT_META_KEY = "script_speaking_state_v1";
const LEGACY_MIGRATED_META_KEY = "speaking_progress_migrated_v1";

function createDefaultRecord(): SpeakingItemRecord {
  return {
    status: "unspoken",
    attempts: 0,
    confidentCount: 0,
    pinned: false,
    deferred: false,
    lastPracticedAt: null,
  };
}

function mapRowToRecord(row: SpeakingProgressRow): SpeakingItemRecord {
  return {
    status: row.status === "confident" || row.status === "needs_practice" ? row.status : "unspoken",
    attempts: Math.max(0, row.attempts),
    confidentCount: Math.max(0, row.confidentCount),
    pinned: row.pinned === 1,
    deferred: row.deferred === 1,
    lastPracticedAt: row.lastPracticedAt ?? null,
  };
}

function inferLegacyKind(itemId: string): SpeakingItemKind {
  return itemId.startsWith("vowel_") ? "vowel" : "letter";
}

/**
 * Unified Drizzle ORM repository persisting speaking progress, pins, and deferred catch-up
 * queues for letters, vowels, words, and sentences in the normalized speaking_progress table.
 */
export class SpeakingProgressRepository extends BaseRepository {
  private legacyChecked = false;

  private ensureLegacyMigrated(): void {
    if (this.legacyChecked) return;

    const alreadyMigrated = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, LEGACY_MIGRATED_META_KEY))
      .get();
    if (alreadyMigrated) {
      this.legacyChecked = true;
      return;
    }

    const legacyRow = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, LEGACY_SCRIPT_META_KEY))
      .get();

    if (legacyRow) {
      try {
        const parsed = JSON.parse(legacyRow.value) as Record<string, Record<string, unknown>>;
        if (parsed && typeof parsed === "object") {
          for (const [itemId, raw] of Object.entries(parsed)) {
            if (!raw || typeof raw !== "object") continue;
            const status: SpeakingStatus =
              raw.status === "confident" || raw.status === "needs_practice"
                ? raw.status
                : "unspoken";
            const attempts =
              typeof raw.attempts === "number" && Number.isFinite(raw.attempts)
                ? Math.max(0, raw.attempts)
                : 0;
            const confidentCount =
              typeof raw.confidentCount === "number" && Number.isFinite(raw.confidentCount)
                ? Math.max(0, raw.confidentCount)
                : 0;
            const lastPracticedAt =
              typeof raw.lastPracticedAt === "number" && Number.isFinite(raw.lastPracticedAt)
                ? raw.lastPracticedAt
                : null;

            this.db
              .insert(speakingProgress)
              .values({
                itemId,
                itemKind: inferLegacyKind(itemId),
                status,
                attempts,
                confidentCount,
                pinned: raw.pinned ? 1 : 0,
                deferred: raw.deferred ? 1 : 0,
                lastPracticedAt,
              })
              .onConflictDoNothing()
              .run();
          }
        }
      } catch {
        // Ignore corrupt legacy JSON safely.
      }
    }

    this.db
      .insert(appMeta)
      .values({ key: LEGACY_MIGRATED_META_KEY, value: "1" })
      .onConflictDoUpdate({
        target: appMeta.key,
        set: { value: "1" },
      })
      .run();
    this.legacyChecked = true;
  }

  public getStatesByIds(itemIds: readonly string[]): Record<string, SpeakingItemRecord> {
    this.ensureLegacyMigrated();
    if (itemIds.length === 0) return {};
    const out: Record<string, SpeakingItemRecord> = {};
    const CHUNK_SIZE = 500;
    for (let i = 0; i < itemIds.length; i += CHUNK_SIZE) {
      const slice = itemIds.slice(i, i + CHUNK_SIZE);
      const rows = this.db
        .select()
        .from(speakingProgress)
        .where(inArray(speakingProgress.itemId, slice))
        .all();
      for (const row of rows) {
        out[row.itemId] = mapRowToRecord(row);
      }
    }
    return out;
  }

  public getStatesByKinds(kinds: readonly SpeakingItemKind[]): Record<string, SpeakingItemRecord> {
    this.ensureLegacyMigrated();
    if (kinds.length === 0) return {};
    const rows = this.db
      .select()
      .from(speakingProgress)
      .where(inArray(speakingProgress.itemKind, [...kinds]))
      .all();
    const out: Record<string, SpeakingItemRecord> = {};
    for (const row of rows) {
      out[row.itemId] = mapRowToRecord(row);
    }
    return out;
  }

  public getItemState(itemId: string): SpeakingItemRecord {
    this.ensureLegacyMigrated();
    const row = this.db
      .select()
      .from(speakingProgress)
      .where(eq(speakingProgress.itemId, itemId))
      .get();
    return row ? mapRowToRecord(row) : createDefaultRecord();
  }

  public recordOutcome(
    itemId: string,
    itemKind: SpeakingItemKind,
    outcome: SpeakingOutcome
  ): SpeakingItemRecord {
    const prev = this.getItemState(itemId);
    const next: SpeakingItemRecord = {
      status: outcome,
      attempts: prev.attempts + 1,
      confidentCount: prev.confidentCount + (outcome === "confident" ? 1 : 0),
      pinned: prev.pinned,
      deferred: false,
      lastPracticedAt: Date.now(),
    };
    this.upsertRow(itemId, itemKind, next);
    return next;
  }

  public markDeferred(itemId: string, itemKind: SpeakingItemKind): SpeakingItemRecord {
    const prev = this.getItemState(itemId);
    const next: SpeakingItemRecord = {
      ...prev,
      deferred: true,
    };
    this.upsertRow(itemId, itemKind, next);
    return next;
  }

  public togglePinned(itemId: string, itemKind: SpeakingItemKind): boolean {
    const prev = this.getItemState(itemId);
    const nextPinned = !prev.pinned;
    this.upsertRow(itemId, itemKind, { ...prev, pinned: nextPinned });
    return nextPinned;
  }

  private summarizeStates(
    allItemIds: readonly string[],
    states: Record<string, SpeakingItemRecord>
  ): SpeakingSummary {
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

  public getSummary(
    allItemIds: readonly string[],
    kinds?: readonly SpeakingItemKind[]
  ): SpeakingSummary {
    const states = kinds ? this.getStatesByKinds(kinds) : this.getStatesByIds(allItemIds);
    return this.summarizeStates(allItemIds, states);
  }

  public getTrackedSummaryByKinds(kinds: readonly SpeakingItemKind[]): SpeakingSummary {
    const states = this.getStatesByKinds(kinds);
    return this.summarizeStates(Object.keys(states), states);
  }

  public getCatchUpIds(kinds: readonly SpeakingItemKind[], limit = 6): string[] {
    const states = this.getStatesByKinds(kinds);
    const entries = Object.entries(states)
      .map(([itemId, rec]) => {
        const tier = rec.deferred
          ? 0
          : rec.pinned
            ? 1
            : rec.status === "needs_practice"
              ? 2
              : rec.status === "unspoken"
                ? 3
                : 4;
        return { itemId, tier, lastAt: rec.lastPracticedAt ?? 0 };
      })
      .filter((e) => e.tier < 4)
      .sort((a, b) => {
        if (a.tier !== b.tier) return a.tier - b.tier;
        return a.lastAt - b.lastAt;
      });
    return entries.slice(0, Math.max(0, limit)).map((e) => e.itemId);
  }

  private upsertRow(itemId: string, itemKind: SpeakingItemKind, rec: SpeakingItemRecord): void {
    this.db
      .insert(speakingProgress)
      .values({
        itemId,
        itemKind,
        status: rec.status,
        attempts: rec.attempts,
        confidentCount: rec.confidentCount,
        pinned: rec.pinned ? 1 : 0,
        deferred: rec.deferred ? 1 : 0,
        lastPracticedAt: rec.lastPracticedAt,
      })
      .onConflictDoUpdate({
        target: speakingProgress.itemId,
        set: {
          status: rec.status,
          attempts: rec.attempts,
          confidentCount: rec.confidentCount,
          pinned: rec.pinned ? 1 : 0,
          deferred: rec.deferred ? 1 : 0,
          lastPracticedAt: rec.lastPracticedAt,
        },
      })
      .run();
  }
}
