import type {
  ParadigmEntry,
  ParadigmGroup,
} from "../../../core/db/repositories/ParadigmRepository";
import type { VerbConjugationRow, WordRow } from "../../../db/schema";

function normalizeLegacyTense(raw: string): "present" | "past" | null {
  const lower = raw.trim().toLowerCase();
  if (lower === "present" || lower === "presens" || lower === "tegenwoordig") return "present";
  if (lower === "past" || lower === "preteritum" || lower === "verleden") return "past";
  return null;
}

/**
 * Fallback adapter for legacy `verb_conjugations` rows when `paradigms` has no link
 * for a word or has not been populated yet.
 */
export function buildLegacyParadigmGroup(
  word: WordRow,
  conjugations: VerbConjugationRow[]
): ParadigmGroup {
  const byTense = new Map<string, VerbConjugationRow[]>();
  for (const row of conjugations) {
    const existing = byTense.get(row.tense) ?? [];
    existing.push(row);
    byTense.set(row.tense, existing);
  }

  const entries: ParadigmEntry[] = Array.from(byTense.entries()).map(([rawTense, rows], idx) => {
    const paradigmId = `legacy_${word.id}_${idx}`;
    return {
      paradigm: {
        id: paradigmId,
        kind: "verb",
        nameNl: word.translationNl,
        root: word.rootRadicals ?? null,
        stem: null,
        tense: normalizeLegacyTense(rawTense),
        noteNl: null,
        orderIndex: idx + 1,
      },
      forms: rows.map((row, rowIdx) => ({
        paradigmId,
        person: row.person,
        suraytLat: row.suraytLat,
        suraytSerto: row.suraytSerto,
        translationNl: row.person,
        origin: "source",
        wordId: rowIdx === 0 ? word.id : null,
        orderIndex: rowIdx + 1,
        audioUrl: rowIdx === 0 ? (word.audioUrl ?? null) : null,
        audioAltUrl: rowIdx === 0 ? (word.audioAltUrl ?? null) : null,
      })),
    };
  });

  if (entries.length === 0) {
    entries.push({
      paradigm: {
        id: `legacy_${word.id}_empty`,
        kind: "verb",
        nameNl: word.translationNl,
        root: word.rootRadicals ?? null,
        stem: null,
        tense: null,
        noteNl: null,
        orderIndex: 1,
      },
      forms: [
        {
          paradigmId: `legacy_${word.id}_empty`,
          person: "base",
          suraytLat: word.suraytLat,
          suraytSerto: word.suraytSerto,
          translationNl: word.translationNl,
          origin: "source",
          wordId: word.id,
          orderIndex: 1,
          audioUrl: word.audioUrl ?? null,
          audioAltUrl: word.audioAltUrl ?? null,
        },
      ],
    });
  }

  return {
    id: `legacy_${word.id}`,
    initialParadigmId: entries[0].paradigm.id,
    paradigms: entries,
  };
}
