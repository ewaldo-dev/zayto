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
  articulationZoneNl: string;
  dutchContrastWarningNl: string | null;
  anchorWord?: {
    serto: string;
    latin: string;
    translationNl: string;
  };
  audioUrl: string | null;
  audioAltUrl: string | null;
}

export const DEFAULT_FOCUS_SPEAK_COUNT = 3;
export const MAX_SPEAK_STEPS_PER_LESSON = DEFAULT_FOCUS_SPEAK_COUNT;
export const VOWEL_ARTICULATION_ZONE_NL = "Klinker";

/**
 * High L1-interference target orders per script lesson used as tie-breakers when
 * choosing focus speaking items alongside pinned, weak, deferred, and unspoken items.
 */
export const PRIORITY_SPEAK_ORDERS_BY_LESSON: Readonly<Record<string, readonly number[]>> = {
  script_01_letters_a: [1, 4, 7],
  script_02_letters_b: [13, 14, 15],
  script_03_letters_c: [22, 26, 25],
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
 * Compact Dutch articulation zone labels for quick visual orientation (no jargon).
 */
export const ARTICULATION_ZONE_BY_ORDER: Partial<Record<number, string>> = {
  1: "Open klank",
  2: "Lippen",
  3: "Tanden en lip",
  4: "Achter in de mond",
  5: "Keelklank",
  6: "Gehemelte",
  7: "Tongpunt",
  8: "Tong tussen tanden",
  9: "Adem uit keel",
  10: "Lippen rond",
  11: "Tongpunt",
  12: "Gehemelte",
  13: "Keelklank",
  14: "Achter in de mond",
  15: "Gehemelte",
  16: "Achter in de mond",
  17: "Keelklank",
  18: "Tongpunt",
  19: "Lippen",
  20: "Neusklank",
  21: "Tongpunt",
  22: "Keelklank",
  23: "Tanden en lip",
  24: "Lippen",
  25: "Achter in de mond",
  26: "Keelklank",
  27: "Tongpunt",
  28: "Gehemelte",
  29: "Gehemelte",
  30: "Tongpunt",
  31: "Tong tussen tanden",
};

/**
 * Explicit Dutch contrast warnings for letters that look or sound deceptively close to Dutch
 * phonemes so beginners notice L1 differences early (Schmidt's Noticing Hypothesis).
 */
export const DUTCH_CONTRAST_WARNING_BY_ORDER: Partial<Record<number, string>> = {
  3: "Let op: klinkt zacht als v in 'vaas', niet als een harde f.",
  4: "Let op: klinkt hard als g in 'goal', niet schrapend zoals in 'gaan'.",
  5: "Let op: zachte keel-g zoals in 'gaan' of een lichte huig-r.",
  8: "Let op: stemhebbende 'th' zoals Engels 'this', niet als d of z.",
  13: "Let op: diepere wrijfklank uit de keel dan de Nederlandse h.",
  14: "Let op: dikkere, lagere t dan de Nederlandse t.",
  17: "Let op: stevige ch achter in de keel zoals in 'lach'.",
  22: "Let op: echte keelspanning (ayn), niet zomaar een stille klinker.",
  25: "Let op: zwaardere, doffere s dan de gewone Nederlandse s.",
  26: "Let op: dieper uit de keel dan een Nederlandse k.",
  27: "Let op: rollende tongpunt-r, geen huig-r.",
  31: "Let op: zachte blazende 'th' zoals Engels 'think', niet als t of s.",
};

/**
 * Short, everyday Dutch kinesthetic checks (single scannable line, <= 75 chars)
 * for all 31 base letters and extended variants without cloud ASR.
 */
export const ARTICULATION_CHECK_BY_ORDER: Partial<Record<number, string>> = {
  1: "Klonk 'Olaf' open en ontspannen, net als de native stem?",
  2: "Sloten je lippen kort en krachtig voor een zuivere b-klank?",
  3: "Raakten je boventanden zacht je onderlip voor een zachte v?",
  4: "Klonk de g hard zoals in 'goal', niet schrapend zoals in 'gaan'?",
  5: "Voelde je een zachte, rollende keelklank (zoals een Franse r)?",
  6: "Begon de klank met een zachte d gevolgd door zj (zoals 'jeans')?",
  7: "Tikte je tongpunt helder tegen de tandkas voor een korte d?",
  8: "Raakte je tongpunt zacht je boventanden (zoals Engels 'this')?",
  9: "Stroomde de h ontspannen en licht naar buiten?",
  10: "Waren je lippen licht getuit en vloeiend voor een w-klank?",
  11: "Trilde je stem duidelijk mee bij een scherpe z-klank?",
  12: "Klonk de zj zacht en gelijkmatig zoals in 'journalist'?",
  13: "Voelde je een warme ademstroom diep uit je keel?",
  14: "Lag je tong lager en dikker dan bij een gewone Nederlandse t?",
  15: "Klonk de j kort en helder zoals aan het begin van 'ja'?",
  16: "Klonk de k helder en droog zonder keelgeschraap?",
  17: "Hoorde je een stevige ch-klank achter in je keel (zoals 'lach')?",
  18: "Bleef je tongpunt ontspannen tegen de tandkas bij de l?",
  19: "Hield je beide lippen zacht gesloten voor een volle m-klank?",
  20: "Resoneerde de n rustig via de neus met je tongpunt voorin?",
  21: "Klonk de s scherp en licht zonder extra druk achterin?",
  22: "Voelde je korte spanning diep achter in je keel (ayn)?",
  23: "Blies je gelijkmatig lucht tussen lip en boventanden voor f?",
  24: "Kwam de p met een klein luchtplofje los van je lippen?",
  25: "Klonk de s zwaarder en doffer dan een gewone s?",
  26: "Kwam de k-klank merkbaar dieper uit je keel dan een gewone k?",
  27: "Rolt of tikt je tongpunt licht voorin, net als de native stem?",
  28: "Waren je lippen iets naar voren voor een brede sj-klank?",
  29: "Klonk de tsj scherp en kort zoals in 'chocola'?",
  30: "Klonk de t licht en voorin, in tegenstelling tot de zware Tet?",
  31: "Blies je zacht lucht langs je tongpunt (zoals Engels 'think')?",
};

export const VOWEL_ARTICULATION_CHECK_BY_ID: Readonly<Record<string, string>> = {
  vowel_surayt_06: "Klonk de a open en helder, niet te kort afgekapt?",
  vowel_surayt_07: "Waren je lippen licht gerond voor een volle o-klank?",
  vowel_surayt_08: "Klonk de e helder en ontspannen zonder naar een i te glijden?",
  vowel_surayt_09: "Hield je de a-klank kort en strak aan het begin?",
  vowel_surayt_10: "Klonk de korte e heel neutraal (zoals in 'de' of 'een')?",
  vowel_letter_11: "Klonk de i helder en hoog (zoals ie in 'niet')?",
  vowel_letter_12: "Waren je lippen goed getuit voor een duidelijke oe-klank?",
};

const DEFAULT_KINESTHETIC_CHECK_NL = "Klonk je opname in klank en ritme dicht bij de native stem?";

export function buildSingleLetterSpeakPrompt(
  letter: AlphabetLetterItem,
  anchorWordMap: ReadonlyMap<string, WordRow>
): ScriptSpeakPrompt | null {
  const letterNameNl = getDutchLetterName(letter.orderSyriac, letter.nameLat);
  const phoneticMirrorNl = PHONETIC_MIRROR_BY_ORDER[letter.orderSyriac] ?? null;
  const kinestheticCheckNl =
    ARTICULATION_CHECK_BY_ORDER[letter.orderSyriac] ?? DEFAULT_KINESTHETIC_CHECK_NL;
  const articulationZoneNl = ARTICULATION_ZONE_BY_ORDER[letter.orderSyriac] ?? "Medeklinker";
  const dutchContrastWarningNl = DUTCH_CONTRAST_WARNING_BY_ORDER[letter.orderSyriac] ?? null;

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
      audioSourceLabelNl: `Spreek "${letterNameNl}" na`,
      phoneticMirrorNl,
      kinestheticCheckNl,
      articulationZoneNl,
      dutchContrastWarningNl,
      anchorWord: undefined,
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
      audioSourceLabelNl: `Spreek "${firstExampleWithAudio.suraytLat}" na`,
      phoneticMirrorNl,
      kinestheticCheckNl,
      articulationZoneNl,
      dutchContrastWarningNl,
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
      audioSourceLabelNl: `Spreek "${fallbackWord.suraytLat}" na`,
      phoneticMirrorNl,
      kinestheticCheckNl,
      articulationZoneNl,
      dutchContrastWarningNl,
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

export function buildSingleVowelSpeakPrompt(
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
    audioSourceLabelNl: anchor ? `Spreek "${anchor.latin}" na` : `Spreek "${vowel.nameLat}" na`,
    phoneticMirrorNl:
      vowel.position === "below"
        ? "Korte klinker onder de medeklinker"
        : vowel.position === "above"
          ? "Klinker boven de medeklinker"
          : "Klinker geschreven als letter",
    kinestheticCheckNl: VOWEL_ARTICULATION_CHECK_BY_ID[vowel.id] ?? DEFAULT_KINESTHETIC_CHECK_NL,
    articulationZoneNl: VOWEL_ARTICULATION_ZONE_NL,
    dutchContrastWarningNl: null,
    anchorWord: anchor,
    audioUrl: resolvedAudioUrl,
    audioAltUrl: resolvedAltUrl,
  };
}

/**
 * Selects pronunciation prompts for a Phase 1 lesson, ordering high-priority L1 items first
 * and guaranteeing every returned prompt has valid offline audio.
 */
export function buildScriptSpeakPrompts(params: {
  lessonId: string;
  mode: "base_letters" | "joining_forms" | "variants" | "vowels";
  targetLetters: readonly AlphabetLetterItem[];
  vowels: readonly AlphabetVowelItem[];
  anchorWords?: readonly WordRow[];
  limit?: number;
}): ScriptSpeakPrompt[] {
  const {
    lessonId,
    mode,
    targetLetters,
    vowels,
    anchorWords = [],
    limit = DEFAULT_FOCUS_SPEAK_COUNT,
  } = params;
  if (mode === "joining_forms" || limit <= 0) return [];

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
      if (prompts.length >= limit) break;
      const vowel = vowelById.get(vowelId);
      if (!vowel) continue;
      const prompt = buildSingleVowelSpeakPrompt(vowel, anchorWordMap);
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
    if (prompts.length >= limit) break;
    const prompt = buildSingleLetterSpeakPrompt(letter, anchorWordMap);
    if (prompt) prompts.push(prompt);
  }

  return prompts;
}
