import { SkillPillar } from "../../../db/schema";

/**
 * Skill pillars that verify a learner connected the Surayt word to its Dutch meaning
 * or heard/read it receptively. Pure writing/production ("grammar_roots") alone does
 * not prove meaning recall (e.g. /dictionary/write or ?mode=write before a lesson).
 */
export const MEANING_QUALIFYING_PILLARS: readonly SkillPillar[] = [
  "vocabulary",
  "serto_reading",
  "listening",
] as const;

const MEANING_PILLAR_SET: ReadonlySet<SkillPillar> = new Set(MEANING_QUALIFYING_PILLARS);

/**
 * Returns true when passing the given pillar qualifies a word's Dutch meaning recall.
 */
export function isMeaningQualifyingPillar(pillar: SkillPillar): boolean {
  return MEANING_PILLAR_SET.has(pillar);
}

/**
 * Single source of truth for whether a word counts as learned in the curriculum,
 * dictionary status badges, dialogue comprehensibility gate, and SRS review queues.
 * Backed directly by `srs_cards.meaning_qualified` (no runtime scan of srs_review_logs).
 */
export function isWordLearnedForCurriculum(
  repetitions: number | null | undefined,
  meaningQualified: number | boolean | null | undefined
): boolean {
  return (repetitions ?? 0) >= 1 && Boolean(meaningQualified);
}
