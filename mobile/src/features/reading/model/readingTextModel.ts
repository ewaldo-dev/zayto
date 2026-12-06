import type { ReadingGlossaryItem, ReadingParagraphItem } from "../../../core/db/repositories";
import type { WordRow } from "../../../db/schema";

export interface InlineScriptToken {
  text: string;
  footnoteNum: number | null;
}

export type InlineLatinToken = InlineScriptToken;

export interface AlignedSentencePair {
  serto: string;
  sertoMarked: string;
  sertoTokens: InlineScriptToken[];
  latin: string;
  latinMarked: string;
  tokens: InlineScriptToken[];
  footnoteNums: number[];
  nl: string | null;
}

export interface OfflineWordAudioMatch {
  wordId: string;
  audioUrl: string;
  audioAltUrl: string | null;
}

const FOOTNOTE_TOKEN_RE = /([^\s.,;:?!()[\]"“”]+)\[\[fn:(\d+)\]\]/g;
const SERTO_FOOTNOTE_TOKEN_RE = /([\u0710-\u074F]+)\[\[fn:(\d+)\]\]/g;
const STRAY_FOOTNOTE_RE = /\[\[fn:(\d+)\]\]/g;

function parseFootnoteTokensWithRegex(
  markedText: string,
  glossaryByNum: Map<number, ReadingGlossaryItem>,
  tokenRegex: RegExp
): { tokens: InlineScriptToken[]; footnoteNums: number[] } {
  const tokens: InlineScriptToken[] = [];
  const footnoteNums: number[] = [];
  const seen = new Set<number>();

  let lastIdx = 0;
  tokenRegex.lastIndex = 0;
  let match = tokenRegex.exec(markedText);

  while (match !== null) {
    if (match.index > lastIdx) {
      const plain = markedText.slice(lastIdx, match.index).replace(STRAY_FOOTNOTE_RE, "");
      if (plain) {
        tokens.push({ text: plain, footnoteNum: null });
      }
    }

    const wordText = match[1];
    const num = Number.parseInt(match[2], 10);
    const hasGlossary = Number.isFinite(num) && glossaryByNum.has(num);

    tokens.push({
      text: wordText,
      footnoteNum: hasGlossary ? num : null,
    });
    if (hasGlossary && !seen.has(num)) {
      seen.add(num);
      footnoteNums.push(num);
    }

    lastIdx = match.index + match[0].length;
    match = tokenRegex.exec(markedText);
  }

  if (lastIdx < markedText.length) {
    const tail = markedText.slice(lastIdx).replace(STRAY_FOOTNOTE_RE, "");
    if (tail) {
      tokens.push({ text: tail, footnoteNum: null });
    }
  }

  return { tokens, footnoteNums };
}

/**
 * Parses a Latin text string containing [[fn:N]] footnote markers into
 * plain text runs and interactive glossed word runs. Unmatched footnote
 * numbers are silently stripped so orphan digits never leak into the UI.
 */
export function parseLatinFootnoteTokens(
  latinMarked: string,
  glossaryByNum: Map<number, ReadingGlossaryItem>
): { tokens: InlineScriptToken[]; footnoteNums: number[] } {
  return parseFootnoteTokensWithRegex(latinMarked, glossaryByNum, FOOTNOTE_TOKEN_RE);
}

/**
 * Parses a Western Syriac (Serto) text string containing [[fn:N]] footnote markers
 * into plain text runs and interactive glossed Syriac word runs.
 */
export function parseSertoFootnoteTokens(
  sertoMarked: string,
  glossaryByNum: Map<number, ReadingGlossaryItem>
): { tokens: InlineScriptToken[]; footnoteNums: number[] } {
  return parseFootnoteTokensWithRegex(sertoMarked, glossaryByNum, SERTO_FOOTNOTE_TOKEN_RE);
}

function splitLatinSentences(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  // Split after sentence-ending punctuation (. ? !) optionally followed by closing quote
  const parts = trimmed
    .split(/(?<=[.?!]["”]?)\s+(?=[A-ZÀ-ÖØ-ÞĀ-žḤṢṬḎṮĠŠČ“"])/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [trimmed];
}

function splitSertoSentences(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const parts = trimmed
    .split(/(?<=[.?!؟܀])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [trimmed];
}

/**
 * Aligns a Qëryono paragraph into compact sentence pairs so Serto and Latin
 * remain spatially contiguous inside a single mobile viewport.
 * Falls back to a single paragraph pair when sentence boundaries diverge.
 */
export function alignParagraphSentences(
  para: ReadingParagraphItem,
  glossaryByNum: Map<number, ReadingGlossaryItem>
): AlignedSentencePair[] {
  const markedLatSource = para.latinMarked || para.latin;
  const markedSertoSource = para.sertoMarked || para.serto;
  const latParts = splitLatinSentences(markedLatSource);
  const sertoParts = splitSertoSentences(markedSertoSource);
  const nlParts =
    Array.isArray(para.sentencesNl) && para.sentencesNl.length === latParts.length
      ? para.sentencesNl
      : null;

  if (latParts.length > 1 && latParts.length === sertoParts.length) {
    return latParts.map((latMarked, idx) => {
      const sertoMarked = sertoParts[idx] ?? "";
      const { tokens, footnoteNums } = parseLatinFootnoteTokens(latMarked, glossaryByNum);
      const { tokens: sertoTokens } = parseSertoFootnoteTokens(sertoMarked, glossaryByNum);
      const cleanLat = latMarked
        .replace(STRAY_FOOTNOTE_RE, "")
        .replace(/\s{2,}/g, " ")
        .trim();
      const cleanSerto = sertoMarked
        .replace(STRAY_FOOTNOTE_RE, "")
        .replace(/\s{2,}/g, " ")
        .trim();
      return {
        serto: cleanSerto,
        sertoMarked,
        sertoTokens,
        latin: cleanLat,
        latinMarked: latMarked,
        tokens,
        footnoteNums,
        nl: nlParts ? (nlParts[idx] ?? null) : null,
      };
    });
  }

  const { tokens, footnoteNums } = parseLatinFootnoteTokens(markedLatSource, glossaryByNum);
  const { tokens: sertoTokens } = parseSertoFootnoteTokens(markedSertoSource, glossaryByNum);
  const fallbackNl = para.nl.trim() || null;
  return [
    {
      serto: para.serto,
      sertoMarked: markedSertoSource,
      sertoTokens,
      latin: para.latin,
      latinMarked: markedLatSource,
      tokens,
      footnoteNums,
      nl: fallbackNl,
    },
  ];
}

function normalizeSuraytLookupKey(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-zA-Z\s]/g, " ")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Builds an in-memory lookup table from normalized Surayt Latin lemmas
 * to offline-verified dictionary audio entries for single-word pronunciation.
 */
export function buildOfflineWordAudioIndex(
  audioWords: WordRow[]
): Map<string, OfflineWordAudioMatch> {
  const map = new Map<string, OfflineWordAudioMatch>();
  for (const w of audioWords) {
    if (!w.audioUrl) continue;
    const candidates = [w.suraytLat, w.suraytLatSearch];
    for (const cand of candidates) {
      const key = normalizeSuraytLookupKey(cand);
      if (key && !map.has(key)) {
        map.set(key, {
          wordId: w.id,
          audioUrl: w.audioUrl,
          audioAltUrl: w.audioAltUrl ?? null,
        });
      }
      // Also index lemma without leading article (u / i / aC assimilated plural)
      const stripped = key.replace(/^(?:u|i|a[a-z]?)\s+/, "").trim();
      if (stripped && stripped.length >= 2 && !map.has(stripped)) {
        map.set(stripped, {
          wordId: w.id,
          audioUrl: w.audioUrl,
          audioAltUrl: w.audioAltUrl ?? null,
        });
      }
    }
  }
  return map;
}

export function findOfflineAudioForGlossary(
  item: ReadingGlossaryItem,
  audioIndex: Map<string, OfflineWordAudioMatch>
): OfflineWordAudioMatch | null {
  const direct = normalizeSuraytLookupKey(item.suraytLat);
  if (!direct) return null;
  if (audioIndex.has(direct)) return audioIndex.get(direct) ?? null;

  const withoutArticle = direct
    .replace(/^(?:u|i|a|an|al|ar|as|at|ad|az|am|ab|aw|ay|bu|bi|lu|li|mu|mi|du|di)\s+/, "")
    .trim();
  if (withoutArticle && audioIndex.has(withoutArticle)) {
    return audioIndex.get(withoutArticle) ?? null;
  }
  return null;
}
