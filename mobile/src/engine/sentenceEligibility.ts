import { SentenceKind, SentenceRow } from "../db/schema";

const INVISIBLE_CHARS_RE = /[\u00ad\u200b\ufeff]/g;

export const DEFAULT_ALLOWED_DIALOGUE_KINDS: readonly SentenceKind[] = ["conversation", "dialogue"];

export function cleanComparisonText(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw.replace(INVISIBLE_CHARS_RE, "").replace(/\s+/g, " ").trim();
}

export function normalizeAudioUrlKey(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw.trim().split(/[?#]/, 1)[0].toLowerCase();
}

/**
 * Extracts a canonical lowercase MP3 filename key so /files/17317.mp3 and
 * /en/files/17317.mp3 deduplicate identically at runtime.
 */
export function normalizeAudioFilenameKey(raw: string | null | undefined): string {
  const urlKey = normalizeAudioUrlKey(raw);
  if (!urlKey) return "";
  const slashIdx = urlKey.lastIndexOf("/");
  return slashIdx >= 0 ? urlKey.slice(slashIdx + 1) : urlKey;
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
 * Returns true when a sentence row is safe to use in dialogue listening questions
 * (both lessons and phase exams). Relies on DB-level `sentenceKind` classification
 * produced by scraper/processors/sentence_hygiene.py plus lightweight runtime checks
 * for non-empty audio URL, Surayt Latin text, and Dutch translation.
 */
export function isDialogueSentenceEligible(
  sentence: SentenceRow,
  allowedKinds: readonly SentenceKind[] = DEFAULT_ALLOWED_DIALOGUE_KINDS
): boolean {
  if (sentence.sentenceKind && !allowedKinds.includes(sentence.sentenceKind)) {
    return false;
  }

  if (!normalizeAudioUrlKey(sentence.audioUrl)) {
    return false;
  }

  const lat = cleanComparisonText(sentence.suraytLat);
  const nl = cleanComparisonText(sentence.translationNl);
  return lat.length > 0 && nl.length > 0;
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
    const audioKey = normalizeAudioFilenameKey(sentence.audioUrl);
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
 * Filters out non-dialogue sentences and deduplicates on audio filename, Dutch translation,
 * and normalized Surayt Latin text.
 */
export function filterEligibleDialogueSentences(
  sentences: readonly SentenceRow[],
  allowedKinds: readonly SentenceKind[] = DEFAULT_ALLOWED_DIALOGUE_KINDS
): SentenceRow[] {
  return deduplicateDialogueSentences(
    sentences.filter((s) => isDialogueSentenceEligible(s, allowedKinds))
  );
}
