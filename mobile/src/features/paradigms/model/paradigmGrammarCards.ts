import type {
  ParadigmEntry,
  ParadigmFormEntry,
} from "../../../core/db/repositories/ParadigmRepository";

export type ParadigmPatternKey =
  | "verb_present_i"
  | "verb_present_ii"
  | "verb_present_iii"
  | "verb_present_other"
  | "verb_present_gaan"
  | "verb_past_l_suffix"
  | "verb_past_intransitive"
  | "verb_past_gaan"
  | "adjective"
  | "color"
  | "person"
  | "animal"
  | "fixed_copula"
  | "fixed_pseudo_verb"
  | "fixed_pronouns"
  | "fixed_possessive_van_mij"
  | "fixed_preposition_suffix";

export interface ParadigmEndingChip {
  labelNl: string;
  ending: string;
}

export interface ParadigmGrammarCard {
  patternKey: ParadigmPatternKey;
  titleNl: string;
  ruleSummaryNl: string;
  endingChips: readonly ParadigmEndingChip[];
  surcofoRef: string;
  /** Optional prefix guaranteed to hold for 100% of forms in this bucket (verified by DB test). */
  requiredPrefix?: string;
}

const PRESENT_STANDARD_CHIPS: readonly ParadigmEndingChip[] = [
  { labelNl: "ik, m.", ending: "-no" },
  { labelNl: "ik, v.", ending: "-ono" },
  { labelNl: "jij", ending: "-at" },
  { labelNl: "hij", ending: "stam" },
  { labelNl: "zij, ev.", ending: "-o" },
  { labelNl: "wij", ending: "-ina" },
  { labelNl: "jullie", ending: "-itu" },
  { labelNl: "zij, mv.", ending: "-i / -ën" },
];

const GAAN_CHIPS: readonly ParadigmEndingChip[] = [
  { labelNl: "ik", ending: "-i" },
  { labelNl: "jij, m.", ending: "-ux" },
  { labelNl: "jij, v.", ending: "-ax" },
  { labelNl: "hij", ending: "-e" },
  { labelNl: "zij, ev.", ending: "-a" },
  { labelNl: "wij", ending: "-an" },
  { labelNl: "jullie", ending: "-oxu" },
  { labelNl: "zij, mv.", ending: "-ën" },
];

const PAST_L_CHIPS: readonly ParadigmEndingChip[] = [
  { labelNl: "ik", ending: "-li" },
  { labelNl: "jij, m.", ending: "-lux" },
  { labelNl: "jij, v.", ending: "-lax" },
  { labelNl: "hij", ending: "-le" },
  { labelNl: "zij, ev.", ending: "-la" },
  { labelNl: "wij", ending: "-lan" },
  { labelNl: "jullie", ending: "-xu" },
  { labelNl: "zij, mv.", ending: "-e" },
];

const COPULA_IDS = new Set([
  "par_fixed_zijn",
  "par_fixed_niet_zijn",
  "par_fixed_was",
  "par_fixed_was_niet",
]);

const PSEUDO_VERB_IDS = new Set([
  "par_fixed_hebben",
  "par_fixed_niet_hebben",
  "par_fixed_had",
  "par_fixed_had_niet",
  "par_fixed_kunnen",
  "par_fixed_niet_kunnen",
  "par_fixed_kon",
  "par_fixed_kon_niet",
  "par_fixed_kijk_daar",
]);

export function resolveParadigmPatternKey(entry: ParadigmEntry): ParadigmPatternKey {
  const { id, kind, stem, tense } = entry.paradigm;

  if (kind === "adjective") return "adjective";
  if (kind === "color") return "color";
  if (kind === "person") return "person";
  if (kind === "animal") return "animal";

  if (kind === "fixed") {
    if (COPULA_IDS.has(id)) return "fixed_copula";
    if (PSEUDO_VERB_IDS.has(id)) return "fixed_pseudo_verb";
    if (id === "par_fixed_ik_jij_hij") return "fixed_pronouns";
    if (id === "par_fixed_van_mij") return "fixed_possessive_van_mij";
    return "fixed_preposition_suffix";
  }

  // Verbs
  if (id === "par_a1zl_i_present") return "verb_present_gaan";
  if (id === "par_a1zl_i_past") return "verb_past_gaan";

  if (tense === "past") {
    const firstSg = entry.forms.find((f) => f.person === "1sg");
    if (firstSg && firstSg.suraytLat.toLowerCase().endsWith("li")) {
      return "verb_past_l_suffix";
    }
    return "verb_past_intransitive";
  }

  if (stem === "II") return "verb_present_ii";
  if (stem === "III") return "verb_present_iii";
  if (stem === "I") return "verb_present_i";
  return "verb_present_other";
}

const GRAMMAR_CARDS: Record<ParadigmPatternKey, ParadigmGrammarCard> = {
  verb_present_i: {
    patternKey: "verb_present_i",
    titleNl: "Tegenwoordige tijd (stam I)",
    ruleSummaryNl:
      "Het einde van het werkwoord verraadt de persoon. In het enkelvoud wisselt de stamklinker vaak tussen hij/ik (m.) en de andere vormen; zij (mv.) eindigt op -i of -ën.",
    endingChips: PRESENT_STANDARD_CHIPS,
    surcofoRef: "Regels 4.4 / 4.5",
  },
  verb_present_ii: {
    patternKey: "verb_present_ii",
    titleNl: "Tegenwoordige tijd (stam II)",
    ruleSummaryNl:
      "Werkwoorden in stam II beginnen met m-. De persoonsuitgangen zijn dezelfde als in stam I, met -i of -ën bij zij (meervoud).",
    endingChips: PRESENT_STANDARD_CHIPS,
    surcofoRef: "Regels 4.4",
    requiredPrefix: "m",
  },
  verb_present_iii: {
    patternKey: "verb_present_iii",
    titleNl: "Tegenwoordige tijd (stam III)",
    ruleSummaryNl:
      "Werkwoorden in stam III beginnen met m- (meestal ma-, soms mo- zoals bij molaf) en gebruiken dezelfde persoonsuitgangen als stam I.",
    endingChips: PRESENT_STANDARD_CHIPS,
    surcofoRef: "Regels 4.4",
    requiredPrefix: "m",
  },
  verb_present_other: {
    patternKey: "verb_present_other",
    titleNl: "Tegenwoordige tijd (m-werkwoorden)",
    ruleSummaryNl:
      "Deze werkwoorden beginnen met m- en gebruiken dezelfde persoonsuitgangen als regelmatige werkwoorden.",
    endingChips: PRESENT_STANDARD_CHIPS,
    surcofoRef: "Regels 4.4 / 4.7",
    requiredPrefix: "m",
  },
  verb_present_gaan: {
    patternKey: "verb_present_gaan",
    titleNl: "Onregelmatig: gaan (tegenwoordige tijd)",
    ruleSummaryNl:
      "Gaan gebruikt eigen persoonsuitgangen achter de stam ëzz-: -i, -ux, -ax, -e, -a in het enkelvoud en -an, -oxu, -ën in het meervoud.",
    endingChips: GAAN_CHIPS,
    surcofoRef: "Regels 4.5",
    requiredPrefix: "ëzz",
  },
  verb_past_l_suffix: {
    patternKey: "verb_past_l_suffix",
    titleNl: "Verleden tijd met L-uitgangen",
    ruleSummaryNl:
      "Overgankelijke werkwoorden plakken L-uitgangen achter de verleden stam (-li, -lux, -lax, -le, -la, -lan, -xu en -e bij zij mv.). Bij sommige werkwoorden wisselt de stamklinker licht.",
    endingChips: PAST_L_CHIPS,
    surcofoRef: "Regels 4.4 / 4.8",
  },
  verb_past_intransitive: {
    patternKey: "verb_past_intransitive",
    titleNl: "Verleden tijd (onovergankelijk)",
    ruleSummaryNl:
      "Onovergankelijke werkwoorden gebruiken in de verleden tijd geen -li, maar de bekende persoonsuitgangen achter de verleden stam (met -i of -ën bij zij meervoud).",
    endingChips: PRESENT_STANDARD_CHIPS,
    surcofoRef: "Regels 4.4 / 4.6",
  },
  verb_past_gaan: {
    patternKey: "verb_past_gaan",
    titleNl: "Onregelmatig: gaan (verleden tijd)",
    ruleSummaryNl:
      "De verleden tijd van gaan gebruikt dezelfde uitgangen als de tegenwoordige tijd, maar de stam wisselt van ëzz- naar azz-.",
    endingChips: GAAN_CHIPS,
    surcofoRef: "Regels 4.5",
    requiredPrefix: "azz",
  },
  adjective: {
    patternKey: "adjective",
    titleNl: "Bijvoeglijk naamwoord",
    ruleSummaryNl:
      "Bijvoeglijke naamwoorden passen zich aan het zelfstandig naamwoord aan: mannelijk eindigt vaak op -o, vrouwelijk op -to of -ṯo, meervoud op -e.",
    endingChips: [
      { labelNl: "mannelijk", ending: "-o" },
      { labelNl: "vrouwelijk", ending: "-to / -ṯo" },
      { labelNl: "meervoud", ending: "-e" },
    ],
    surcofoRef: "Regels 4.1",
  },
  color: {
    patternKey: "color",
    titleNl: "Kleuren",
    ruleSummaryNl:
      "Kleuren verbuigen net als bijvoeglijke naamwoorden: mannelijk op -o, vrouwelijk op -to (soms met kortere stamklinker) en meervoud op -e.",
    endingChips: [
      { labelNl: "mannelijk", ending: "-o" },
      { labelNl: "vrouwelijk", ending: "-to" },
      { labelNl: "meervoud", ending: "-e" },
    ],
    surcofoRef: "Regels 4.1",
  },
  person: {
    patternKey: "person",
    titleNl: "Persoonsaanduidingen",
    ruleSummaryNl:
      "Persoonsnamen tonen geslacht en getal aan het einde: mannelijk op -o, vrouwelijk op -to of -iṯo, meervoud op -e.",
    endingChips: [
      { labelNl: "mannelijk", ending: "-o" },
      { labelNl: "vrouwelijk", ending: "-iṯo / -to" },
      { labelNl: "meervoud", ending: "-e" },
    ],
    surcofoRef: "Regels 4.1",
  },
  animal: {
    patternKey: "animal",
    titleNl: "Diernamen (enkelvoud en meervoud)",
    ruleSummaryNl:
      "Veel diernamen wisselen in het meervoud van -o (enkelvoud) naar -e (meervoud).",
    endingChips: [
      { labelNl: "enkelvoud", ending: "-o" },
      { labelNl: "meervoud", ending: "-e" },
    ],
    surcofoRef: "Regels 4.1",
  },
  fixed_copula: {
    patternKey: "fixed_copula",
    titleNl: "Koppelvormen (zijn en was)",
    ruleSummaryNl:
      "Deze korte vormen staan achter het naamwoord. Met lat- maak je de ontkenning en met way- de verleden tijd.",
    endingChips: [
      { labelNl: "ik", ending: "-no" },
      { labelNl: "jij", ending: "hat / -t" },
      { labelNl: "hij/zij", ending: "yo / wa" },
      { labelNl: "mv.", ending: "-na / -tu / -ne" },
    ],
    surcofoRef: "Regels 4.3 / 4.10",
  },
  fixed_pseudo_verb: {
    patternKey: "fixed_pseudo_verb",
    titleNl: "Hulp- en pseudowerkwoorden",
    ruleSummaryNl:
      "Woorden als hebben en kunnen gebruiken vaste persoonsuitgangen achter de stam. Met lat- of lay- ontken je en met -way- zet je ze in het verleden.",
    endingChips: [
      { labelNl: "ik", ending: "-i / -li" },
      { labelNl: "jij, m./v.", ending: "-ux / -ax" },
      { labelNl: "hij/zij", ending: "-e / -a" },
      { labelNl: "mv.", ending: "-an / -xu / -e" },
    ],
    surcofoRef: "Regels 4.3",
  },
  fixed_pronouns: {
    patternKey: "fixed_pronouns",
    titleNl: "Persoonlijke voornaamwoorden",
    ruleSummaryNl:
      "Zelfstandige voornaamwoorden (ono, hat, hiye, hiya, aḥna, hatu, hënne) gebruik je voor nadruk of los in een zin.",
    endingChips: [
      { labelNl: "enkelvoud", ending: "ono / hat / hiye / hiya" },
      { labelNl: "meervoud", ending: "aḥna / hatu / hënne" },
    ],
    surcofoRef: "Regels 4.2",
  },
  fixed_possessive_van_mij: {
    patternKey: "fixed_possessive_van_mij",
    titleNl: "Bezittelijk voornaamwoord (van mij)",
    ruleSummaryNl:
      "Vormen met diḏ- in het enkelvoud en wij (-i, -ux, -ax, -e, -a, -an) en dëṯ- bij jullie en hen (-xu, -ṯe).",
    endingChips: [
      { labelNl: "ik / jij", ending: "-i / -ux / -ax" },
      { labelNl: "hij / zij", ending: "-e / -a" },
      { labelNl: "mv.", ending: "-an / -xu / -ṯe" },
    ],
    surcofoRef: "Regels 4.2",
  },
  fixed_preposition_suffix: {
    patternKey: "fixed_preposition_suffix",
    titleNl: "Voorzetsels en bezitsuitgangen",
    ruleSummaryNl:
      "Voorzetsels en bezitsvormen krijgen vaste persoonsuitgangen achter de stam: -i, -ux, -ax, -e, -a in het enkelvoud en -an, -ayxu, -ayye in het meervoud.",
    endingChips: [
      { labelNl: "ik / jij", ending: "-i / -ux / -ax" },
      { labelNl: "hij / zij", ending: "-e / -a" },
      { labelNl: "mv.", ending: "-an / -ayxu / -ayye" },
    ],
    surcofoRef: "Regels 4.2",
  },
};

export function resolveParadigmGrammarCard(entry: ParadigmEntry): ParadigmGrammarCard {
  const key = resolveParadigmPatternKey(entry);
  return GRAMMAR_CARDS[key];
}

const SUFFIXES_BY_PERSON_PRESENT: Record<string, readonly string[]> = {
  "1sg_m": ["no"],
  "1sg_f": ["ono", "no"],
  "1sg": ["no"],
  "2sg": ["at"],
  "2sg_m": ["at"],
  "2sg_f": ["at"],
  "3sg_m": [],
  "3sg_f": ["o"],
  "1pl": ["ina", "na"],
  "2pl": ["itu", "tu"],
  "3pl": ["ën", "i"],
};

const SUFFIXES_BY_PERSON_L: Record<string, readonly string[]> = {
  "1sg": ["li"],
  "2sg_m": ["lux"],
  "2sg_f": ["lax"],
  "3sg_m": ["le"],
  "3sg_f": ["la"],
  "1pl": ["lan"],
  "2pl": ["xu"],
  "3pl": ["e"],
};

const SUFFIXES_BY_PERSON_PREP: Record<string, readonly string[]> = {
  "1sg": ["li", "i"],
  "2sg_m": ["lux", "ux"],
  "2sg_f": ["lax", "ax"],
  "3sg_m": ["le", "e"],
  "3sg_f": ["la", "a"],
  "1pl": ["lan", "an"],
  "2pl": ["ayxu", "oxu", "xu"],
  "3pl": ["ayye", "ën", "e"],
};

/** Here the l belongs to the word itself (`acl-`, `el-`, `kal-`), not to the ending. */
const L_STEM_IDS = new Set(["par_fixed_op", "par_fixed_aan", "par_fixed_kijk_daar"]);

const SUFFIXES_BY_PERSON_NOMINAL: Record<string, readonly string[]> = {
  m: ["o"],
  f: ["iṯo", "ṯo", "to", "o"],
  sg: ["o"],
  pl: ["e"],
};

/**
 * Losslessly splits a Latin paradigm form into `{ stem, ending }` for subtle highlight
 * on overview tables and wrong-answer contrast cards (never used on retrieval prompts).
 */
export function splitStemAndEnding(
  form: ParadigmFormEntry,
  patternKey: ParadigmPatternKey
): { stem: string; ending: string } {
  const raw = form.suraytLat;
  if (patternKey === "fixed_pronouns" || patternKey === "fixed_copula") {
    return { stem: raw, ending: "" };
  }

  let map: Record<string, readonly string[]>;
  if (
    patternKey === "verb_present_i" ||
    patternKey === "verb_present_ii" ||
    patternKey === "verb_present_iii" ||
    patternKey === "verb_present_other" ||
    patternKey === "verb_past_intransitive"
  ) {
    map = SUFFIXES_BY_PERSON_PRESENT;
  } else if (patternKey === "verb_past_l_suffix") {
    map = SUFFIXES_BY_PERSON_L;
  } else if (
    patternKey === "adjective" ||
    patternKey === "color" ||
    patternKey === "person" ||
    patternKey === "animal"
  ) {
    map = SUFFIXES_BY_PERSON_NOMINAL;
  } else {
    map = SUFFIXES_BY_PERSON_PREP;
  }

  const candidates = (map[form.person] ?? []).filter(
    (suffix) => !(L_STEM_IDS.has(form.paradigmId) && suffix.startsWith("l"))
  );
  for (const suffix of candidates) {
    if (suffix.length > 0 && raw.length > suffix.length && raw.endsWith(suffix)) {
      return {
        stem: raw.slice(0, raw.length - suffix.length),
        ending: suffix,
      };
    }
  }
  return { stem: raw, ending: "" };
}

/**
 * Builds a concise 1-sentence Dutch rule hint for Type C error feedback.
 */
export function buildErrorContrastRuleNl(
  _chosen: ParadigmFormEntry | null,
  expected: ParadigmFormEntry,
  entry: ParadigmEntry,
  matchedOtherTense: "present" | "past" | null
): string {
  const targetTense = entry.paradigm.tense;
  if (matchedOtherTense && targetTense && matchedOtherTense !== targetTense) {
    const targetTenseNl = targetTense === "past" ? "verleden tijd" : "tegenwoordige tijd";
    return `Let op de tijd: hier is de ${targetTenseNl} gevraagd.`;
  }

  const card = resolveParadigmGrammarCard(entry);
  const split = splitStemAndEnding(expected, card.patternKey);
  if (split.ending.length > 0) {
    return `Let op het einde: deze vorm eindigt op -${split.ending}.`;
  }
  return card.ruleSummaryNl;
}
