import { SrsItemType } from "../db/schema";
import { ScriptItemKind } from "./scriptItemKind";

export const MAX_INTERVAL_DAYS = 365;
export const MASTERY_STABILITY_DAYS = 21;
export const MASTERY_MIN_RETRIEVABILITY = 0.85;

export interface SrsItemPolicy {
  /** Recall chance at which the item comes back. */
  retention: number;
  /** Distinct skill pillars needed for mastery. */
  requiredPillars: number;
  /** Whether the item gets its own place in the review queue. */
  schedulable: boolean;
}

const POLICIES: Record<Exclude<SrsItemType, "letter"> | ScriptItemKind, SrsItemPolicy> = {
  word: { retention: 0.9, requiredPillars: 3, schedulable: true },
  base_letter: { retention: 0.95, requiredPillars: 2, schedulable: true },
  variant: { retention: 0.95, requiredPillars: 1, schedulable: true },
  vowel: { retention: 0.95, requiredPillars: 1, schedulable: true },
  // Turned on in Phase 4 once the review UI handles conjugation turns.
  conjugation: { retention: 0.9, requiredPillars: 2, schedulable: false },
  // A wrong sentence does not prove that each word in it was forgotten.
  sentence: { retention: 0.9, requiredPillars: 3, schedulable: false },
};

/** Single source of truth for how each item type is planned and mastered. */
export function getSrsItemPolicy(
  itemType: SrsItemType,
  scriptItemKind: ScriptItemKind = "base_letter"
): SrsItemPolicy {
  return POLICIES[itemType === "letter" ? scriptItemKind : itemType];
}
