import { BaseRepository, SuraytDrizzleDb } from "./BaseRepository";
import {
  SpeakingItemKind,
  SpeakingItemRecord,
  SpeakingMode,
  SpeakingOutcome,
  SpeakingProgressRepository,
  SpeakingStatus,
  SpeakingSummary,
} from "./SpeakingProgressRepository";

export type ScriptSpeakingStatus = SpeakingStatus;
export type ScriptSpeakingOutcome = SpeakingOutcome;
export type ScriptSpeakingMode = SpeakingMode;
export type ScriptSpeakingItemRecord = SpeakingItemRecord;
export type ScriptSpeakingSummary = SpeakingSummary;

const SCRIPT_KINDS: readonly SpeakingItemKind[] = ["letter", "vowel"];

function resolveScriptKind(itemId: string): SpeakingItemKind {
  return itemId.startsWith("vowel_") ? "vowel" : "letter";
}

/**
 * Thin backwards-compatible script-domain facade delegating all persistence to the
 * unified SpeakingProgressRepository backed by the speaking_progress SQLite table.
 */
export class ScriptSpeakingRepository extends BaseRepository {
  private readonly store: SpeakingProgressRepository;

  constructor(db?: SuraytDrizzleDb) {
    super(db);
    this.store = new SpeakingProgressRepository(db);
  }

  public getAllStates(): Record<string, ScriptSpeakingItemRecord> {
    return this.store.getStatesByKinds(SCRIPT_KINDS);
  }

  public getItemState(itemId: string): ScriptSpeakingItemRecord {
    return this.store.getItemState(itemId);
  }

  public recordSpeakingOutcome(
    itemId: string,
    outcome: ScriptSpeakingOutcome
  ): ScriptSpeakingItemRecord {
    return this.store.recordOutcome(itemId, resolveScriptKind(itemId), outcome);
  }

  public markDeferred(itemId: string): ScriptSpeakingItemRecord {
    return this.store.markDeferred(itemId, resolveScriptKind(itemId));
  }

  public togglePinned(itemId: string): boolean {
    return this.store.togglePinned(itemId, resolveScriptKind(itemId));
  }

  public getSpeakingSummary(allItemIds: readonly string[]): ScriptSpeakingSummary {
    return this.store.getSummary(allItemIds, SCRIPT_KINDS);
  }
}
