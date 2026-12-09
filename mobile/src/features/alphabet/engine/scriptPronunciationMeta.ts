import { AlphabetLetterItem, AlphabetVowelItem } from "../../../core/db/repositories";
import { WordRow } from "../../../db/schema";
import { formatVowelCarrierSerto } from "./alphabetQuiz";
import { getDutchLetterName, PHONETIC_MIRROR_BY_ORDER } from "./scriptLetterMeta";

export type SpeakAudioSourceKind = "letter_name" | "anchor_word";

export interface ScriptSpeakPrompt {
  id: string;
  targetItemId: string;
  itemKind: "letter" | "vowel";
  sertoMain: string;
  soundDisplay: string;
  letterNameNl: string;
  audioSourceKind: SpeakAudioSourceKind;
  audioSourceLabelNl: string;
  phoneticMirrorNl: string | null;
  kinestheticCheckNl: string;
  anchorWord?: {
    serto: string;
    latin: string;
    translationNl: string;
  };
  audioUrl: string | null;
  audioAltUrl: string | null;
}

export const MAX_SPEAK_STEPS_PER_LESSON = 2;

/**
 * High L1-interference target orders per script lesson (max 2 spoken items per lesson)
 * so speaking time focuses on sounds unfamiliar to Dutch learners without lengthening lessons.
 */
export const PRIORITY_SPEAK_ORDERS_BY_LESSON: Readonly<Record<string, readonly number[]>> = {
  script_01_letters_a: [1, 4],
  script_02_letters_b: [13, 14],
  script_03_letters_c: [22, 26],
  script_04_joining_forms: [],
  script_04_forms_begadkefat: [5, 8, 17, 31],
  script_05_vowels_zowe: [],
};

export const PRIORITY_SPEAK_VOWEL_IDS: readonly string[] = [
  "vowel_surayt_09",
  "vowel_surayt_10",
  "vowel_surayt_07",
  "vowel_surayt_06",
];

/**
 * Verified short dictionary words in surayt.db used as offline audio anchors for
 * Surayt vowels and letters without standalone letter-name recordings.
 */
export const VOWEL_ANCHOR_WORD_ID_BY_VOWEL_ID: Readonly<Record<string, string>> = {
  vowel_surayt_06: "w_u03_hat_46b5e5",
  vowel_surayt_07: "w_u03_ono_c722af",
  vowel_surayt_08: "w_u04_emo_1aa4d2",
  vowel_surayt_09: "w_u19_hka_1654e5",
  vowel_surayt_10: "w_u03_mn_ebafbe",
  vowel_letter_11: "w_u08_kit_ffa044",
  vowel_letter_12: "w_u04_kul_212747",
};

export const LETTER_ANCHOR_WORD_ID_BY_ORDER: Readonly<Record<number, string>> = {
  24: "w_u01_plan_5fc251",
};

export const ALL_SPEAK_ANCHOR_WORD_IDS: readonly string[] = [
  ...Object.values(VOWEL_ANCHOR_WORD_ID_BY_VOWEL_ID),
  ...Object.values(LETTER_ANCHOR_WORD_ID_BY_ORDER),
];

/**
 * Concrete Dutch kinesthetic self-checks (tongue, throat, airflow) to help beginners
 * evaluate unfamiliar Semitic phonemes without cloud ASR.
 */
export const ARTICULATION_CHECK_BY_ORDER: Partial<Record<number, string>> = {
  1: "Begon je klank open en ontspannen vanuit de keel, zonder harde medeklinker ervoor?",
  4: "Klonk de g hard zoals in 'goal' (achter in je mond), niet schrapend zoals in 'gaan'?",
  5: "Voelde je een zachte, rollende keelklank (zoals een zachte g of Franse r)?",
  8: "Raakte het puntje van je tong zacht je boventanden aan, met stem (zoals Engels 'this')?",
  13: "Voelde je een warme, stevige ademstroom diep uit je keel, zonder stembandtrilling?",
  14: "Lag je tong lager en dikker achter in je mond dan bij een gewone Nederlandse t?",
  17: "Hoorde je een duidelijke, stevige ch-klank achter in je keel (zoals in 'lach')?",
  22: "Voelde je korte spanning diep achter in je keel (ayn) met stemgeluid?",
  25: "Klonk de s zwaarder en doffer dan een gewone s, met je tong achterin omlaag?",
  26: "Kwam de k-klank merkbaar dieper uit je keel dan een gewone Nederlandse k?",
  31: "Blies je zacht lucht langs je tongpunt en boventanden (zoals Engels 'think')?",
};

export const VOWEL_ARTICULATION_CHECK_BY_ID: Readonly<Record<string, string>> = {
  vowel_surayt_06: "Klonk de a open en helder, niet te kort afgekapt?",
  vowel_surayt_07: "Waren je lippen licht gerond voor een volle o-klank?",
  vowel_surayt_08: "Klonk de e helder en ontspannen zonder naar een i te glijden?",
  vowel_surayt_09: "Hield je de a-klank kort en strak, zoals in het eerste deel van het woord?",
  vowel_surayt_10: "Klonk de korte e heel neutraal en ontspannen (zoals in 'de' of 'een')?",
  vowel_letter_11: "Klonk de i helder en hoog (zoals ie in 'niet')?",
  vowel_letter_12: "Waren je lippen goed getuit voor een duidelijke oe-klank?",
};

const DEFAULT_KINESTHETIC_CHECK_NL =
  "Klonk je opname in ritme en klankkleur dicht bij de native spreker?";

function buildLetterSpeakPrompt(
  letter: AlphabetLetterItem,
  anchorWordMap: ReadonlyMap<string, WordRow>
): ScriptSpeakPrompt | null {
  const letterNameNl = getDutchLetterName(letter.orderSyriac, letter.nameLat);
  const phoneticMirrorNl = PHONETIC_MIRROR_BY_ORDER[letter.orderSyriac] ?? null;
  const kinestheticCheckNl =
    ARTICULATION_CHECK_BY_ORDER[letter.orderSyriac] ?? DEFAULT_KINESTHETIC_CHECK_NL;

  const firstExampleWithAudio = letter.examples.find((ex) => Boolean(ex.audioUrl));
  const fallbackWordId = LETTER_ANCHOR_WORD_ID_BY_ORDER[letter.orderSyriac];
  const fallbackWord = fallbackWordId ? anchorWordMap.get(fallbackWordId) : undefined;

  if (letter.audioKind === "letter_name" && letter.audioUrl) {
    return {
      id: `speak_letter_${letter.id}`,
      targetItemId: letter.id,
      itemKind: "letter",
      sertoMain: letter.sertoIsolated,
      soundDisplay: letter.latinChar,
      letterNameNl,
      audioSourceKind: "letter_name",
      audioSourceLabelNl: `Spreek de letternaam "${letterNameNl}" na`,
      phoneticMirrorNl,
      kinestheticCheckNl,
      anchorWord: firstExampleWithAudio
        ? {
            serto: firstExampleWithAudio.suraytSerto,
            latin: firstExampleWithAudio.suraytLat,
            translationNl: firstExampleWithAudio.translationNl,
          }
        : undefined,
      audioUrl: letter.audioUrl,
      audioAltUrl: letter.audioAltUrl,
    };
  }

  if (firstExampleWithAudio && firstExampleWithAudio.audioUrl) {
    return {
      id: `speak_letter_${letter.id}`,
      targetItemId: letter.id,
      itemKind: "letter",
      sertoMain: letter.sertoIsolated,
      soundDisplay: letter.latinChar,
      letterNameNl,
      audioSourceKind: "anchor_word",
      audioSourceLabelNl: `Spreek het ankerwoord "${firstExampleWithAudio.suraytLat}" na`,
      phoneticMirrorNl,
      kinestheticCheckNl,
      anchorWord: {
        serto: firstExampleWithAudio.suraytSerto,
        latin: firstExampleWithAudio.suraytLat,
        translationNl: firstExampleWithAudio.translationNl,
      },
      audioUrl: firstExampleWithAudio.audioUrl,
      audioAltUrl: firstExampleWithAudio.audioAltUrl,
    };
  }

  if (fallbackWord && (fallbackWord.audioUrl || fallbackWord.audioAltUrl)) {
    return {
      id: `speak_letter_${letter.id}`,
      targetItemId: letter.id,
      itemKind: "letter",
      sertoMain: letter.sertoIsolated,
      soundDisplay: letter.latinChar,
      letterNameNl,
      audioSourceKind: "anchor_word",
      audioSourceLabelNl: `Spreek het ankerwoord "${fallbackWord.suraytLat}" na`,
      phoneticMirrorNl,
      kinestheticCheckNl,
      anchorWord: {
        serto: fallbackWord.suraytSerto,
        latin: fallbackWord.suraytLat,
        translationNl: fallbackWord.translationNl,
      },
      audioUrl: fallbackWord.audioUrl,
      audioAltUrl: fallbackWord.audioAltUrl,
    };
  }

  return null;
}

function buildVowelSpeakPrompt(
  vowel: AlphabetVowelItem,
  anchorWordMap: ReadonlyMap<string, WordRow>
): ScriptSpeakPrompt | null {
  const anchorWordId = VOWEL_ANCHOR_WORD_ID_BY_VOWEL_ID[vowel.id];
  const anchorWord = anchorWordId ? anchorWordMap.get(anchorWordId) : undefined;
  const firstExampleWithAudio = vowel.examples.find((ex) => Boolean(ex.audioUrl));

  const resolvedAudioUrl =
    vowel.audioUrl ?? firstExampleWithAudio?.audioUrl ?? anchorWord?.audioUrl ?? null;
  const resolvedAltUrl =
    vowel.audioAltUrl ?? firstExampleWithAudio?.audioAltUrl ?? anchorWord?.audioAltUrl ?? null;

  if (!resolvedAudioUrl && !resolvedAltUrl) return null;

  const anchor = firstExampleWithAudio
    ? {
        serto: firstExampleWithAudio.suraytSerto,
        latin: firstExampleWithAudio.suraytLat,
        translationNl: firstExampleWithAudio.translationNl,
      }
    : anchorWord
      ? {
          serto: anchorWord.suraytSerto,
          latin: anchorWord.suraytLat,
          translationNl: anchorWord.translationNl,
        }
      : undefined;

  return {
    id: `speak_vowel_${vowel.id}`,
    targetItemId: vowel.id,
    itemKind: "vowel",
    sertoMain: formatVowelCarrierSerto(vowel.symbolSerto),
    soundDisplay: vowel.latinValue,
    letterNameNl: vowel.nameLat,
    audioSourceKind: "anchor_word",
    audioSourceLabelNl: anchor
      ? `Spreek het ankerwoord "${anchor.latin}" na`
      : `Spreek de klinker "${vowel.nameLat}" na`,
    phoneticMirrorNl:
      vowel.position === "below"
        ? "Korte klinker onder de medeklinker"
        : vowel.position === "above"
          ? "Klinker boven de medeklinker"
          : "Klinker geschreven als letter",
    kinestheticCheckNl: VOWEL_ARTICULATION_CHECK_BY_ID[vowel.id] ?? DEFAULT_KINESTHETIC_CHECK_NL,
    anchorWord: anchor,
    audioUrl: resolvedAudioUrl,
    audioAltUrl: resolvedAltUrl,
  };
}

/**
 * Selects up to MAX_SPEAK_STEPS_PER_LESSON high-value pronunciation prompts for a
 * Phase 1 lesson, guaranteeing every returned prompt has valid offline audio.
 */
export function buildScriptSpeakPrompts(params: {
  lessonId: string;
  mode: "base_letters" | "joining_forms" | "variants" | "vowels";
  targetLetters: readonly AlphabetLetterItem[];
  vowels: readonly AlphabetVowelItem[];
  anchorWords?: readonly WordRow[];
}): ScriptSpeakPrompt[] {
  const { lessonId, mode, targetLetters, vowels, anchorWords = [] } = params;
  if (mode === "joining_forms") return [];

  const anchorWordMap = new Map<string, WordRow>();
  for (const w of anchorWords) {
    anchorWordMap.set(w.id, w);
  }

  const prompts: ScriptSpeakPrompt[] = [];

  if (mode === "vowels") {
    const vowelById = new Map(vowels.map((v) => [v.id, v]));
    const orderedIds = [
      ...PRIORITY_SPEAK_VOWEL_IDS,
      ...vowels.map((v) => v.id).filter((id) => !PRIORITY_SPEAK_VOWEL_IDS.includes(id)),
    ];
    for (const vowelId of orderedIds) {
      if (prompts.length >= MAX_SPEAK_STEPS_PER_LESSON) break;
      const vowel = vowelById.get(vowelId);
      if (!vowel) continue;
      const prompt = buildVowelSpeakPrompt(vowel, anchorWordMap);
      if (prompt) prompts.push(prompt);
    }
    return prompts;
  }

  const priorityOrders = PRIORITY_SPEAK_ORDERS_BY_LESSON[lessonId] ?? [];
  const letterByOrder = new Map(targetLetters.map((l) => [l.orderSyriac, l]));
  const orderedCandidates: AlphabetLetterItem[] = [];
  const seenIds = new Set<string>();

  for (const order of priorityOrders) {
    const letter = letterByOrder.get(order);
    if (letter && !seenIds.has(letter.id)) {
      orderedCandidates.push(letter);
      seenIds.add(letter.id);
    }
  }
  for (const letter of targetLetters) {
    if (!seenIds.has(letter.id)) {
      orderedCandidates.push(letter);
      seenIds.add(letter.id);
    }
  }

  for (const letter of orderedCandidates) {
    if (prompts.length >= MAX_SPEAK_STEPS_PER_LESSON) break;
    const prompt = buildLetterSpeakPrompt(letter, anchorWordMap);
    if (prompt) prompts.push(prompt);
  }

  return prompts;
}
