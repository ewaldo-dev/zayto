import type { ParadigmPatternKey } from "./paradigmGrammarCards";

const INTRO_VERB = "In het Surayt zit de persoon al in het werkwoord. Kijk naar het einde.";
const INTRO_DESCRIBES = "Dit woord verandert mee met wat het beschrijft.";
const INTRO_PER_PERSON = "Ook dit woord verandert per persoon.";
const INTRO_ATTACHED = "De persoon zit vast aan het woord.";

export const INTRO_BY_PATTERN: Record<ParadigmPatternKey, string> = {
  verb_present_i: INTRO_VERB,
  verb_present_ii: INTRO_VERB,
  verb_present_iii: INTRO_VERB,
  verb_present_other: INTRO_VERB,
  verb_present_gaan: INTRO_VERB,
  verb_past_l_suffix: "Eerst komt het vaste deel, daarna de persoon.",
  verb_past_intransitive: INTRO_VERB,
  verb_past_gaan: INTRO_VERB,
  adjective: INTRO_DESCRIBES,
  color: INTRO_DESCRIBES,
  person: "Het einde laat zien: man, vrouw of meer mensen.",
  animal: "Bij meer dan één dier verandert het woord.",
  fixed_copula: INTRO_PER_PERSON,
  fixed_pseudo_verb: INTRO_PER_PERSON,
  fixed_pronouns: "Deze woorden gebruik je los of voor nadruk.",
  fixed_possessive_van_mij: INTRO_ATTACHED,
  fixed_preposition_suffix: INTRO_ATTACHED,
};

const PRESENT_PERSONS = ["3sg_m", "1sg_m", "3sg_f", "1pl"];
const SUFFIX_PERSONS = ["1sg", "2sg_m", "3sg_m", "2pl"];
const GENDER_PERSONS = ["m", "f", "pl"];

export const PERSONS_BY_PATTERN: Record<ParadigmPatternKey, readonly string[]> = {
  verb_present_i: PRESENT_PERSONS,
  verb_present_ii: PRESENT_PERSONS,
  verb_present_iii: PRESENT_PERSONS,
  verb_present_other: PRESENT_PERSONS,
  verb_present_gaan: ["1sg", "2sg_m", "3sg_m", "1pl"],
  verb_past_l_suffix: ["1sg", "3sg_m", "3pl"],
  verb_past_intransitive: ["3sg_m", "1sg_m", "3sg_f", "3pl"],
  verb_past_gaan: ["1sg", "2sg_m", "3sg_m", "1pl"],
  adjective: GENDER_PERSONS,
  color: GENDER_PERSONS,
  person: GENDER_PERSONS,
  animal: ["sg", "pl"],
  fixed_copula: ["1sg", "2sg", "1pl", "2pl"],
  fixed_pseudo_verb: SUFFIX_PERSONS,
  fixed_pronouns: ["3sg_m", "3sg_f", "2sg", "2pl"],
  fixed_possessive_van_mij: SUFFIX_PERSONS,
  fixed_preposition_suffix: SUFFIX_PERSONS,
};

export const PERSON_LABELS_NL: Record<string, string> = {
  "1sg": "ik",
  "1sg_m": "ik (man)",
  "2sg": "jij",
  "2sg_m": "jij (man)",
  "3sg_m": "hij",
  "3sg_f": "zij",
  "1pl": "wij",
  "2pl": "jullie",
  "3pl": "zij (meer)",
  sg: "één",
  pl: "meer",
  m: "mannelijk",
  f: "vrouwelijk",
};

export const M_PREFIX_PATTERNS = new Set<ParadigmPatternKey>([
  "verb_present_ii",
  "verb_present_iii",
  "verb_present_other",
]);

interface FixedPrefix {
  latin: string;
  sertoLetters: number;
  captionNl: string;
}

export const COPULA_PREFIXES: Record<string, FixedPrefix> = {
  par_fixed_niet_zijn: {
    latin: "lat",
    sertoLetters: 2,
    captionNl: "Het begin lat- betekent: niet.",
  },
  par_fixed_was: {
    latin: "way",
    sertoLetters: 2,
    captionNl: "Het begin way- betekent: vroeger.",
  },
  par_fixed_was_niet: {
    latin: "latway",
    sertoLetters: 4,
    captionNl: "lat- betekent niet, way- betekent vroeger.",
  },
};

/** Number of Serto letters that spell each Latin ending (vowel signs sit on a letter). */
export const SERTO_ENDING_LENGTH: Record<string, number> = {
  no: 2,
  ono: 2,
  at: 1,
  o: 1,
  ina: 3,
  na: 2,
  itu: 3,
  tu: 2,
  i: 1,
  ën: 1,
  li: 2,
  lux: 3,
  lax: 2,
  le: 2,
  la: 2,
  lan: 2,
  xu: 2,
  ux: 2,
  ax: 1,
  e: 1,
  a: 1,
  an: 1,
  ayxu: 3,
  oxu: 2,
  ayye: 3,
  iṯo: 3,
  ṯo: 2,
  to: 2,
};
