import type {
  ParadigmEntry,
  ParadigmFormEntry,
  ParadigmGroup,
} from "../../../core/db/repositories/ParadigmRepository";
import type { ParadigmKind, VerbConjugationRow, WordRow } from "../../../db/schema";

export type ParadigmCategory = "verbs" | "adjectives" | "other";

export interface ParadigmCatalogGroups {
  verbs: ParadigmGroup[];
  adjectives: ParadigmGroup[];
  other: ParadigmGroup[];
}

export interface ParadigmCategorySummary {
  key: ParadigmCategory;
  titleNl: string;
  subtitleNl: string;
  count: number;
}

export interface MissingParadigmSlot {
  person: string;
  labelNl: string;
  orderSlot: number;
}

export const PARADIGM_LEARNER_DISCLAIMER_NL =
  "Deze vormen kunnen fouten bevatten. Ze zijn nagekeken door een leerling Surayt, niet door een malfono.";

export const PARADIGM_KIND_TO_CATEGORY: Record<ParadigmKind, ParadigmCategory> = {
  verb: "verbs",
  adjective: "adjectives",
  color: "other",
  animal: "other",
  person: "other",
  fixed: "other",
};

const KIND_LABELS_NL: Record<ParadigmKind, string> = {
  verb: "Werkwoord",
  adjective: "Bijvoeglijk naamwoord",
  color: "Kleur",
  animal: "Dier",
  person: "Persoon",
  fixed: "Vaste vorm",
};

const MISSING_PERSON_LABELS_NL: Record<string, string> = {
  "1sg": "ik",
  "1sg_m": "ik (m.)",
  "1sg_f": "ik (v.)",
  "2sg": "jij",
  "2sg_m": "jij (m.)",
  "2sg_f": "jij (v.)",
  "3sg": "hij/zij",
  "3sg_m": "hij",
  "3sg_f": "zij (ev.)",
  "1pl": "wij",
  "2pl": "jullie",
  "3pl": "zij (mv.)",
  m: "mannelijk",
  f: "vrouwelijk",
  sg: "enkelvoud",
  pl: "meervoud",
};

const PERSON_PILL_LABELS_NL: Record<string, string> = {
  "1sg": "Ik-vorm",
  "1sg_m": "Ik-vorm (m.)",
  "1sg_f": "Ik-vorm (v.)",
  "2sg": "Jij-vorm",
  "2sg_m": "Jij-vorm (m.)",
  "2sg_f": "Jij-vorm (v.)",
  "3sg": "Hij/zij-vorm",
  "3sg_m": "Hij-vorm",
  "3sg_f": "Zij-vorm (ev.)",
  "1pl": "Wij-vorm",
  "2pl": "Jullie-vorm",
  "3pl": "Zij-vorm (mv.)",
  m: "Mannelijk",
  f: "Vrouwelijk",
  sg: "Enkelvoud",
  pl: "Meervoud",
};

export function formatParadigmPersonPillNl(person: string): string {
  return PERSON_PILL_LABELS_NL[person] ?? person;
}

export function formatParadigmPersonShortNl(person: string): string {
  return MISSING_PERSON_LABELS_NL[person] ?? person;
}

export function isParadigmCategory(value: string | undefined): value is ParadigmCategory {
  return value === "verbs" || value === "adjectives" || value === "other";
}

export function formatParadigmKindNl(kind: ParadigmKind): string {
  return KIND_LABELS_NL[kind];
}

export function formatParadigmTenseNl(tense?: string | null): string | null {
  if (!tense) return null;
  const normalized = tense.trim().toLowerCase();
  if (normalized === "present" || normalized === "presens" || normalized === "tegenwoordig") {
    return "Tegenwoordige tijd";
  }
  if (normalized === "past" || normalized === "preteritum" || normalized === "verleden") {
    return "Verleden tijd";
  }
  return tense;
}

export function formatParadigmHeaderSubtitleNl(entry: ParadigmEntry): string {
  const { kind, root, stem } = entry.paradigm;
  const kindLabel = formatParadigmKindNl(kind);
  if (kind !== "verb") return kindLabel;
  const parts = [kindLabel];
  if (root) parts.push(`wortel ${root}`);
  if (stem) parts.push(`stam ${stem}`);
  return parts.join(", ");
}

/**
 * Groups all paradigms into the 3 Regels -> Rijtjes categories and merges
 * verb present/past pairs by `(root, stem)` into one navigable group.
 */
export function groupParadigmsForCatalog(entries: ParadigmEntry[]): ParadigmCatalogGroups {
  const verbMap = new Map<string, ParadigmEntry[]>();
  const verbs: ParadigmGroup[] = [];
  const adjectives: ParadigmGroup[] = [];
  const other: ParadigmGroup[] = [];

  for (const entry of entries) {
    const { paradigm } = entry;
    const category = PARADIGM_KIND_TO_CATEGORY[paradigm.kind];

    if (category === "verbs") {
      const key =
        paradigm.root && paradigm.stem
          ? `verb_${paradigm.root}_${paradigm.stem}`
          : paradigm.id;
      const existing = verbMap.get(key);
      if (existing) {
        existing.push(entry);
      } else {
        verbMap.set(key, [entry]);
      }
      continue;
    }

    const group: ParadigmGroup = {
      id: paradigm.id,
      initialParadigmId: paradigm.id,
      paradigms: [entry],
    };
    if (category === "adjectives") {
      adjectives.push(group);
    } else {
      other.push(group);
    }
  }

  for (const [groupId, verbEntries] of verbMap.entries()) {
    const sorted = verbEntries.slice().sort((a, b) => {
      if (a.paradigm.tense === "present" && b.paradigm.tense === "past") return -1;
      if (a.paradigm.tense === "past" && b.paradigm.tense === "present") return 1;
      return a.paradigm.orderIndex - b.paradigm.orderIndex;
    });
    verbs.push({
      id: groupId,
      initialParadigmId: sorted[0].paradigm.id,
      paradigms: sorted,
    });
  }

  return { verbs, adjectives, other };
}

export function buildParadigmCategorySummaries(
  groups: ParadigmCatalogGroups
): ParadigmCategorySummary[] {
  const verbCount = groups.verbs.length;
  const adjCount = groups.adjectives.length;
  const otherCount = groups.other.length;

  return [
    {
      key: "verbs",
      titleNl: "Werkwoorden",
      subtitleNl: `${verbCount} ${verbCount === 1 ? "werkwoord" : "werkwoorden"}, tegenwoordige en verleden tijd`,
      count: verbCount,
    },
    {
      key: "adjectives",
      titleNl: "Bijvoeglijke naamwoorden",
      subtitleNl: `${adjCount} ${adjCount === 1 ? "woord" : "woorden"}, mannelijk, vrouwelijk en meervoud`,
      count: adjCount,
    },
    {
      key: "other",
      titleNl: "Overige woorden",
      subtitleNl: `${otherCount} ${otherCount === 1 ? "rijtje" : "rijtjes"}: kleuren, dieren, personen en vaste vormen`,
      count: otherCount,
    },
  ];
}

export function getParadigmCategoryTitleNl(category: ParadigmCategory): string {
  if (category === "verbs") return "Werkwoorden";
  if (category === "adjectives") return "Bijvoeglijke naamwoorden";
  return "Overige woorden";
}

function makeMissingSlot(person: string, orderSlot: number): MissingParadigmSlot {
  return {
    person,
    labelNl: MISSING_PERSON_LABELS_NL[person] ?? person,
    orderSlot,
  };
}

/**
 * Returns genuinely missing grammatical slots for an incomplete paradigm so
 * the sheet can render "Volgt nog" without false positives on complete 8- or 9-form verbs.
 */
export function resolveMissingPersons(entry: ParadigmEntry): MissingParadigmSlot[] {
  const { kind } = entry.paradigm;
  const present = new Set(entry.forms.map((f) => f.person));

  if (kind === "fixed") {
    return [];
  }

  if (kind === "adjective" || kind === "color" || kind === "person") {
    const expected = ["m", "f", "pl"];
    return expected
      .map((p, idx) => (present.has(p) ? null : makeMissingSlot(p, idx + 1)))
      .filter((slot): slot is MissingParadigmSlot => slot !== null);
  }

  if (kind === "animal") {
    const expected = ["sg", "pl"];
    return expected
      .map((p, idx) => (present.has(p) ? null : makeMissingSlot(p, idx + 1)))
      .filter((slot): slot is MissingParadigmSlot => slot !== null);
  }

  // Verb: each singular slot is complete if it has the unified form or both gendered forms
  const missing: MissingParadigmSlot[] = [];
  const checkGendered = (base: string, male: string, female: string, baseOrder: number) => {
    if (present.has(base)) return;
    const hasM = present.has(male);
    const hasF = present.has(female);
    if (hasM && hasF) return;
    if (!hasM && !hasF) {
      missing.push(makeMissingSlot(base, baseOrder));
      return;
    }
    if (!hasM) missing.push(makeMissingSlot(male, baseOrder));
    if (!hasF) missing.push(makeMissingSlot(female, baseOrder + 0.5));
  };

  checkGendered("1sg", "1sg_m", "1sg_f", 1);
  checkGendered("2sg", "2sg_m", "2sg_f", 3);
  checkGendered("3sg", "3sg_m", "3sg_f", 5);
  if (!present.has("1pl")) missing.push(makeMissingSlot("1pl", 7));
  if (!present.has("2pl")) missing.push(makeMissingSlot("2pl", 8));
  if (!present.has("3pl")) missing.push(makeMissingSlot("3pl", 9));

  return missing;
}

export function selectAnchorForm(entry: ParadigmEntry): ParadigmFormEntry | null {
  for (const form of entry.forms) {
    if (Boolean(form.audioUrl || form.audioAltUrl)) {
      return form;
    }
  }
  return null;
}

/**
 * Picks the initial selected form for an active paradigm tab:
 * 1) preferredPerson (when opened from a specific word card or form search),
 * 2) first form with at least one matched example sentence,
 * 3) first form with playable audio,
 * 4) first form in the table.
 */
export function resolveInitialSelectedPerson(
  entry: ParadigmEntry,
  preferredPerson: string | null | undefined,
  sentenceIdsByPerson: ReadonlyMap<string, string[]>
): string | null {
  if (entry.forms.length === 0) return null;
  if (preferredPerson && entry.forms.some((f) => f.person === preferredPerson)) {
    return preferredPerson;
  }
  const withSentence = entry.forms.find((f) => (sentenceIdsByPerson.get(f.person)?.length ?? 0) > 0);
  if (withSentence) return withSentence.person;
  const withAudio = selectAnchorForm(entry);
  if (withAudio) return withAudio.person;
  return entry.forms[0].person;
}

export function hasLearnerReviewedForms(entries: ParadigmEntry[]): boolean {
  for (const entry of entries) {
    for (const form of entry.forms) {
      if (form.origin === "learner") return true;
    }
  }
  return false;
}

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
