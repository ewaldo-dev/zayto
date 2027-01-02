import type {
  ParadigmEntry,
  ParadigmFormEntry,
} from "../../../core/db/repositories/ParadigmRepository";
import type { SentenceRow } from "../../../db/schema";
import { hasPlayableAudio } from "../../../engine/audioSequenceModel";
import type { HighlightSegment } from "../../dictionary/exampleSentenceMatcher";
import { hasValidDutchTranslation } from "../../dictionary/exampleSentenceMatcher";

export interface MatchedParadigmExample {
  sentence: SentenceRow;
  matchedForms: ParadigmFormEntry[];
}

export interface ParadigmSentenceMatchResult {
  examples: MatchedParadigmExample[];
  sentenceIdsByPerson: Map<string, string[]>;
}

const TOKEN_SPLIT_RE = /([^\s.,;:!?()[\]"'‘’“”„«»܆܇؟،؛/]+)/g;
const NUMBERED_LIST_PREFIX_RE = /^\d+\.\s/;
const SYRIAC_FORMAT_AND_VOWEL_RE = /[\u0730-\u074A\u0711\u0640\u2009\u200C\u200D]/g;
const SYRIAC_PROCLITIC_RE = /^[ܒܕܠܘ]/;
const SYRIAC_PRESENT_PREFIX_RE = /^ܟ/;
const LATIN_VOWEL_START_RE = /^[aeiouëäöü]/;
const ALREADY_EXPLICITLY_PREFIXED_RE = /^(?:k-|ko-|koko)/;

interface IndexedSentence {
  order: number;
  sentence: SentenceRow;
  tokens: string[];
}

interface SentenceTokenIndex {
  byToken: Map<string, IndexedSentence[]>;
}

const sentenceIndexCache = new WeakMap<SentenceRow[], SentenceTokenIndex>();

function normalizeLatinNfc(raw: string): string {
  return raw.normalize("NFC").toLowerCase().trim();
}

function normalizeSertoConsonants(raw: string): string {
  return raw.replace(SYRIAC_FORMAT_AND_VOWEL_RE, "").trim();
}

function buildLatinCandidates(suraytLat: string, allowPresentPrefix: boolean): string[] {
  const base = normalizeLatinNfc(suraytLat);
  if (base.length < 2) return [];
  const candidates = [base];
  if (allowPresentPrefix && !ALREADY_EXPLICITLY_PREFIXED_RE.test(base)) {
    const prefixed = LATIN_VOWEL_START_RE.test(base) ? `k${base}` : `ko${base}`;
    candidates.push(prefixed);
  }
  return candidates;
}

function tokenizeLatinNfc(sentenceLat: string): string[] {
  const parts = sentenceLat.split(TOKEN_SPLIT_RE);
  const tokens: string[] = [];
  for (let i = 1; i < parts.length; i += 2) {
    const norm = normalizeLatinNfc(parts[i]);
    if (norm.length > 0) tokens.push(norm);
  }
  return tokens;
}

function getSentenceTokenIndex(candidateSentences: SentenceRow[]): SentenceTokenIndex {
  const cached = sentenceIndexCache.get(candidateSentences);
  if (cached) return cached;

  const byToken = new Map<string, IndexedSentence[]>();
  let order = 0;

  for (const sentence of candidateSentences) {
    if (!hasValidDutchTranslation(sentence) || !hasPlayableAudio(sentence)) {
      continue;
    }
    const trimmedLat = (sentence.suraytLat ?? "").trim();
    if (!trimmedLat || NUMBERED_LIST_PREFIX_RE.test(trimmedLat)) {
      continue;
    }
    const tokens = tokenizeLatinNfc(trimmedLat);
    if (tokens.length < 2) {
      continue;
    }

    const indexed: IndexedSentence = { order, sentence, tokens };
    order += 1;

    const uniqueTokens = new Set(tokens);
    for (const token of uniqueTokens) {
      const list = byToken.get(token) ?? [];
      list.push(indexed);
      byToken.set(token, list);
    }
  }

  const built: SentenceTokenIndex = { byToken };
  sentenceIndexCache.set(candidateSentences, built);
  return built;
}

function containsTokenSequence(tokens: string[], seq: string[]): boolean {
  if (seq.length === 0 || seq.length > tokens.length) return false;
  for (let i = 0; i <= tokens.length - seq.length; i += 1) {
    let allMatch = true;
    for (let j = 0; j < seq.length; j += 1) {
      if (tokens[i + j] !== seq[j]) {
        allMatch = false;
        break;
      }
    }
    if (allMatch) return true;
  }
  return false;
}

/**
 * Matches all forms in a paradigm against cached translated audio sentences
 * using an inverted NFC Latin token index (preserving Surayt diacritics) plus
 * `ko-`/`k-` present-tense verb prefixes.
 */
export function matchParadigmExampleSentences(
  entry: ParadigmEntry,
  candidateSentences: SentenceRow[]
): ParadigmSentenceMatchResult {
  const sentenceIdsByPerson = new Map<string, string[]>();
  const examples: MatchedParadigmExample[] = [];
  if (entry.forms.length === 0 || candidateSentences.length === 0) {
    return { examples, sentenceIdsByPerson };
  }

  const allowPresentPrefix = entry.paradigm.kind === "verb" && entry.paradigm.tense === "present";
  const { byToken } = getSentenceTokenIndex(candidateSentences);
  const matchedBySentenceId = new Map<
    string,
    { order: number; sentence: SentenceRow; matchedForms: ParadigmFormEntry[]; seen: Set<string> }
  >();

  const recordMatch = (indexed: IndexedSentence, form: ParadigmFormEntry) => {
    let bucket = matchedBySentenceId.get(indexed.sentence.id);
    if (!bucket) {
      bucket = {
        order: indexed.order,
        sentence: indexed.sentence,
        matchedForms: [],
        seen: new Set<string>(),
      };
      matchedBySentenceId.set(indexed.sentence.id, bucket);
    }
    if (!bucket.seen.has(form.person)) {
      bucket.seen.add(form.person);
      bucket.matchedForms.push(form);
    }
  };

  for (const form of entry.forms) {
    const candidates = buildLatinCandidates(form.suraytLat, allowPresentPrefix);
    for (const candidate of candidates) {
      const candidateTokens = tokenizeLatinNfc(candidate);
      if (candidateTokens.length === 0) continue;
      const hits = byToken.get(candidateTokens[0]);
      if (!hits) continue;

      if (candidateTokens.length === 1) {
        for (const indexed of hits) {
          recordMatch(indexed, form);
        }
      } else {
        for (const indexed of hits) {
          if (containsTokenSequence(indexed.tokens, candidateTokens)) {
            recordMatch(indexed, form);
          }
        }
      }
    }
  }

  const ordered = Array.from(matchedBySentenceId.values()).sort((a, b) => a.order - b.order);
  for (const item of ordered) {
    examples.push({ sentence: item.sentence, matchedForms: item.matchedForms });
    for (const form of item.matchedForms) {
      const list = sentenceIdsByPerson.get(form.person) ?? [];
      list.push(item.sentence.id);
      sentenceIdsByPerson.set(form.person, list);
    }
  }

  return { examples, sentenceIdsByPerson };
}

/** In a longer sentence a beginner no longer hears where the practiced form is. */
export const MAX_SERIES_SENTENCE_WORDS = 15;

/**
 * Picks the sentence a series is heard in: first one with a form that has no recording of its
 * own, then the shortest. Returns `null` when every sentence is too long or already used.
 */
export function pickSeriesExample(
  examples: readonly MatchedParadigmExample[],
  seriesForms: readonly ParadigmFormEntry[],
  usedSentenceIds: ReadonlySet<string>
): MatchedParadigmExample | null {
  const persons = new Set(seriesForms.map((form) => form.person));
  const candidates = examples.flatMap(({ sentence, matchedForms }) => {
    const forms = matchedForms.filter((form) => persons.has(form.person));
    const wordCount = tokenizeLatinNfc(sentence.suraytLat).length;
    if (forms.length === 0 || wordCount > MAX_SERIES_SENTENCE_WORDS) return [];
    if (usedSentenceIds.has(sentence.id)) return [];
    const unrecorded = forms.filter((form) => !form.audioUrl && !form.audioAltUrl);
    return [
      { sentence, wordCount, hasUnrecorded: unrecorded.length > 0, matchedForms: forms },
    ];
  });
  candidates.sort(
    (a, b) => Number(b.hasUnrecorded) - Number(a.hasUnrecorded) || a.wordCount - b.wordCount
  );
  const best = candidates[0];
  return best ? { sentence: best.sentence, matchedForms: best.matchedForms } : null;
}

function matchesSertoToken(
  tokenRaw: string,
  targetConsonants: Set<string>,
  allowPresentPrefix: boolean
): boolean {
  const norm = normalizeSertoConsonants(tokenRaw);
  if (!norm) return false;
  if (targetConsonants.has(norm)) return true;

  const withoutProclitic = norm.replace(SYRIAC_PROCLITIC_RE, "");
  if (withoutProclitic !== norm && targetConsonants.has(withoutProclitic)) {
    return true;
  }

  if (allowPresentPrefix) {
    const withoutK = norm.replace(SYRIAC_PRESENT_PREFIX_RE, "");
    if (withoutK !== norm && targetConsonants.has(withoutK)) {
      return true;
    }
    const withoutBoth = withoutProclitic.replace(SYRIAC_PRESENT_PREFIX_RE, "");
    if (withoutBoth !== norm && targetConsonants.has(withoutBoth)) {
      return true;
    }
  }

  return false;
}

/**
 * Splits a sentence into plain and highlighted segments for matched paradigm forms
 * in either NFC Latin (preserving Surayt diacritics) or Serto (supporting proclitics and `k-`/`ko-`).
 */
export function splitParadigmSentenceHighlight(
  text: string,
  targets: string[],
  mode: "latin" | "serto",
  allowPresentPrefix: boolean
): HighlightSegment[] {
  if (!text) return [];
  if (targets.length === 0) return [{ text, highlighted: false }];

  const targetSet = new Set<string>();
  if (mode === "latin") {
    for (const target of targets) {
      for (const cand of buildLatinCandidates(target, allowPresentPrefix)) {
        targetSet.add(cand);
      }
    }
  } else {
    for (const target of targets) {
      const norm = normalizeSertoConsonants(target);
      if (norm.length >= 2) {
        targetSet.add(norm);
      }
    }
  }

  if (targetSet.size === 0) {
    return [{ text, highlighted: false }];
  }

  const parts = text.split(TOKEN_SPLIT_RE);
  const segments: HighlightSegment[] = [];

  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    if (!part) continue;
    const isToken = i % 2 === 1;
    const isHighlighted =
      isToken &&
      (mode === "latin"
        ? targetSet.has(normalizeLatinNfc(part))
        : matchesSertoToken(part, targetSet, allowPresentPrefix));

    const prev = segments[segments.length - 1];
    if (prev && prev.highlighted === isHighlighted) {
      prev.text += part;
    } else {
      segments.push({ text: part, highlighted: isHighlighted });
    }
  }

  return segments;
}
