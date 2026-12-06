import type { ReadingGlossaryItem, ReadingParagraphItem } from "../../../core/db/repositories";
import type { WordRow } from "../../../db/schema";

export interface InlineLatinToken {
  text: string;
  footnoteNum: number | null;
}

export interface AlignedSentencePair {
  serto: string;
  latin: string;
  latinMarked: string;
  tokens: InlineLatinToken[];
  footnoteNums: number[];
}

export interface OfflineWordAudioMatch {
  wordId: string;
  audioUrl: string;
  audioAltUrl: string | null;
}

const FOOTNOTE_TOKEN_RE = /([^\s.,;:?!()[\]"“”]+)\[\[fn:(\d+)\]\]/g;
const STRAY_FOOTNOTE_RE = /\[\[fn:(\d+)\]\]/g;

/**
 * Parses a Latin text string containing [[fn:N]] footnote markers into
 * plain text runs and interactive glossed word runs. Unmatched footnote
 * numbers are silently stripped so orphan digits never leak into the UI.
 */
export function parseLatinFootnoteTokens(
  latinMarked: string,
  glossaryByNum: Map<number, ReadingGlossaryItem>
): { tokens: InlineLatinToken[]; footnoteNums: number[] } {
  const tokens: InlineLatinToken[] = [];
  const footnoteNums: number[] = [];
  const seen = new Set<number>();

  let lastIdx = 0;
  FOOTNOTE_TOKEN_RE.lastIndex = 0;
  let match = FOOTNOTE_TOKEN_RE.exec(latinMarked);

  while (match !== null) {
    if (match.index > lastIdx) {
      const plain = latinMarked.slice(lastIdx, match.index).replace(STRAY_FOOTNOTE_RE, "");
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
    match = FOOTNOTE_TOKEN_RE.exec(latinMarked);
  }

  if (lastIdx < latinMarked.length) {
    const tail = latinMarked.slice(lastIdx).replace(STRAY_FOOTNOTE_RE, "");
    if (tail) {
      tokens.push({ text: tail, footnoteNum: null });
    }
  }

  return { tokens, footnoteNums };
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
  const markedSource = para.latinMarked || para.latin;
  const latParts = splitLatinSentences(markedSource);
  const sertoParts = splitSertoSentences(para.serto);

  if (latParts.length > 1 && latParts.length === sertoParts.length) {
    return latParts.map((latMarked, idx) => {
      const { tokens, footnoteNums } = parseLatinFootnoteTokens(latMarked, glossaryByNum);
      const cleanLat = latMarked.replace(STRAY_FOOTNOTE_RE, "").replace(/\s{2,}/g, " ").trim();
      return {
        serto: sertoParts[idx] ?? "",
        latin: cleanLat,
        latinMarked: latMarked,
        tokens,
        footnoteNums,
      };
    });
  }

  const { tokens, footnoteNums } = parseLatinFootnoteTokens(markedSource, glossaryByNum);
  return [
    {
      serto: para.serto,
      latin: para.latin,
      latinMarked: markedSource,
      tokens,
      footnoteNums,
    },
  ];
}

export function normalizeSuraytLookupKey(raw: string): string {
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
