import { SentenceRow } from "../db/schema";

/**
 * Audio-size thresholds matching scraper/data/sentence_hygiene_data.py.
 * Guards against full-chapter title recordings even on legacy/unmigrated rows.
 */
export const SHORT_WORD_COUNT_LIMIT = 2;
export const SHORT_MAX_BYTES = 100_000;
export const TITLE_MAX_WORDS = 5;
export const TITLE_MIN_BYTES = 150_000;
export const TITLE_BYTES_PER_WORD_THRESHOLD = 35_000;

const INVISIBLE_CHARS_RE = /[\u00ad\u200b\ufeff]/g;
const NUMBERED_LIST_RE = /^\d+\.\s/;

const META_INSTRUCTION_PATTERNS: readonly RegExp[] = [
  /\bmuis\b/i,
  /\bafbeelding(?:en)?\b/i,
  /\bbeweeg\b/i,
  /\bklik\s+op\b/i,
  /\bluister\s+nu\b/i,
  /\bzeg\s+mij\s+na\b/i,
  /\bhieronder\s+ziet\s+u\b/i,
  /\bonderstaande\b/i,
  /\bvul\s+in\b/i,
  /\blees\s+de\b/i,
  /\bzoals\s*:/i,
];

export function cleanComparisonText(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw.replace(INVISIBLE_CHARS_RE, "").replace(/\s+/g, " ").trim();
}

export function normalizeAudioUrlKey(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw.trim().split(/[?#]/, 1)[0].toLowerCase();
}

/**
 * Produces a canonical punctuation-, diacritic-, and invisible-char-free key
 * for deduplicating identical Surayt sentences across lessons.
 */
export function normalizeLatinSentenceKey(raw: string | null | undefined): string {
  return cleanComparisonText(raw)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Detects numbered vocabulary-list items or short slash-separated paradigms
 * (for example "4. cayno / cayne, caynoṯe" -> "oog") mistakenly tagged as dialogue.
 */
export function isVocabListEntry(lat: string): boolean {
  const cleaned = cleanComparisonText(lat);
  if (!cleaned) return false;
  if (NUMBERED_LIST_RE.test(cleaned)) return true;
  if (cleaned.includes(" / ") && cleaned.split(" ").filter(Boolean).length <= 8) {
    return true;
  }
  return false;
}

/**
 * Returns true when a sentence row is safe to use in dialogue listening questions
 * (both lessons and phase exams). Combines the DB-level `sentenceKind` classification
 * with defensive runtime checks so unmigrated rows or synthetic fixtures stay safe.
 */
export function isDialogueSentenceEligible(sentence: SentenceRow): boolean {
  if (sentence.sentenceKind && sentence.sentenceKind !== "dialogue") {
    return false;
  }

  const audioUrl = normalizeAudioUrlKey(sentence.audioUrl);
  if (!audioUrl) {
    return false;
  }

  const lat = cleanComparisonText(sentence.suraytLat);
  const nl = cleanComparisonText(sentence.translationNl);
  if (!lat || !nl) {
    return false;
  }

  if (lat.endsWith(":") || nl.endsWith(":")) {
    return false;
  }

  if (isVocabListEntry(lat)) {
    return false;
  }

  if (META_INSTRUCTION_PATTERNS.some((re) => re.test(nl))) {
    return false;
  }

  const audioBytes = sentence.audioBytes;
  if (typeof audioBytes === "number" && Number.isFinite(audioBytes) && audioBytes > 0) {
    const wordCount = lat.split(" ").filter(Boolean).length;
    if (wordCount > 0) {
      if (wordCount <= SHORT_WORD_COUNT_LIMIT && audioBytes > SHORT_MAX_BYTES) {
        return false;
      }
      if (
        wordCount <= TITLE_MAX_WORDS &&
        (audioBytes >= TITLE_MIN_BYTES || audioBytes / wordCount > TITLE_BYTES_PER_WORD_THRESHOLD)
      ) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Removes duplicate sentences sharing the same audio file, Dutch translation,
 * or normalized Surayt Latin text, preserving the first eligible row encountered.
 */
export function deduplicateDialogueSentences(sentences: readonly SentenceRow[]): SentenceRow[] {
  const seenAudio = new Set<string>();
  const seenNl = new Set<string>();
  const seenLat = new Set<string>();
  const unique: SentenceRow[] = [];

  for (const sentence of sentences) {
    const audioKey = normalizeAudioUrlKey(sentence.audioUrl);
    const nlKey = cleanComparisonText(sentence.translationNl).toLowerCase();
    const latKey = normalizeLatinSentenceKey(sentence.suraytLat);
    if (!nlKey) continue;
    if (
      (audioKey && seenAudio.has(audioKey)) ||
      seenNl.has(nlKey) ||
      (latKey && seenLat.has(latKey))
    ) {
      continue;
    }
    if (audioKey) seenAudio.add(audioKey);
    seenNl.add(nlKey);
    if (latKey) seenLat.add(latKey);
    unique.push(sentence);
  }

  return unique;
}

/**
 * Filters out ineligible sentences (titles, web instructions, empty translations)
 * and deduplicates on audio URL and Dutch translation.
 */
export function filterEligibleDialogueSentences(sentences: readonly SentenceRow[]): SentenceRow[] {
  return deduplicateDialogueSentences(sentences.filter(isDialogueSentenceEligible));
}
