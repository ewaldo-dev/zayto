import type { DictionaryFilter } from "../../core/preferences/userPreferencesModel";
import type { DictionaryWordEntry } from "../../core/db/repositories/WordRepository";
import { cleanLatinDisplay, cleanSertoDisplay } from "../../engine/suraytLinguistics";
import { padSertoText } from "../../theme/typography";
import {
  DICT_LAYOUT_HEIGHTS,
  DICTIONARY_SEARCH_EXAMPLES,
  formatGenderNl,
  formatLessonOrderContextNl,
  formatLessonSectionTitle,
  formatLessonSectionTitleDetails,
  formatWordTypeNl,
  resolveAlphabetIndexFromY,
  resolveNearestRailIndex,
  resolveRailLetterCenterY,
  resolveVisibleRailIndices,
  shouldStackSertoRow,
} from "./dictionaryFormatters";
import {
  buildDictionarySearchIndex,
  DictionarySearchIndex,
  rankSearchMatches,
} from "./dictionarySearch";

export {
  DICT_LAYOUT_HEIGHTS,
  DICTIONARY_SEARCH_EXAMPLES,
  formatGenderNl,
  formatLessonOrderContextNl,
  formatLessonSectionTitle,
  formatLessonSectionTitleDetails,
  formatWordTypeNl,
  resolveAlphabetIndexFromY,
  resolveNearestRailIndex,
  resolveRailLetterCenterY,
  resolveVisibleRailIndices,
  shouldStackSertoRow,
};

export {
  buildCachedDictionaryView,
  buildDictionaryFlatItems,
  computeDictionaryItemLayouts,
  getCachedDictionaryView,
  getPrimaryRowLanguage,
  isAlphabeticalSortMode,
} from "./dictionaryListBuilder";
export type {
  AlphabetIndexEntry,
  CachedDictionaryView,
  DictionaryFlatResult,
  DictionaryItemLayout,
  DictionaryListItem,
} from "./dictionaryListBuilder";

export type {
  DictionaryFilter,
  DictionarySortMode,
} from "../../core/preferences/userPreferencesModel";

export interface PreparedDictionaryEntry {
  entry: DictionaryWordEntry;
  displaySerto: string;
  displayLatin: string;
  isStacked: boolean;
  sortKey: string;
  sortKeyNl: string;
  alphabetBucket: string;
  alphabetBucketNl: string;
  suraytInitialChar: string;
  searchIndex: DictionarySearchIndex;
  primaryNlLength: number;
}

export interface DictionaryCounts {
  all: number;
  learned: number;
}

const LEADING_PUNCTUATION_RE = /^[\s("'«„[\]-]+/;

function normalizeAsciiSortKey(raw: string): string {
  return raw
    .trim()
    .replace(LEADING_PUNCTUATION_RE, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function extractRawInitialUpper(raw: string): string {
  const cleaned = raw.trim().replace(LEADING_PUNCTUATION_RE, "");
  return cleaned.charAt(0).toUpperCase();
}

function toAlphabetBucket(asciiKey: string): string {
  const firstChar = asciiKey.charAt(0).toUpperCase();
  return firstChar >= "A" && firstChar <= "Z" ? firstChar : "#";
}

function isLearnedEntry(entry: DictionaryWordEntry): boolean {
  return entry.learningState !== "new";
}

/**
 * Precomputes display strings, stacking flags, ASCII sort keys, alphabet buckets,
 * and search haystacks once per catalog load so sort/filter switches and row renders
 * perform zero regex or Intl.Collator work.
 */
export function prepareDictionaryEntries(
  entries: DictionaryWordEntry[]
): PreparedDictionaryEntry[] {
  return entries.map((entry) => {
    const { word } = entry;
    const cleanedSerto = cleanSertoDisplay(word.suraytSerto);
    const displaySerto = padSertoText(cleanedSerto);
    const displayLatin = cleanLatinDisplay(word.suraytLat);
    const isStacked = shouldStackSertoRow(cleanedSerto);
    const sortKey = normalizeAsciiSortKey(word.suraytLatSearch || word.suraytLat || "");
    const sortKeyNl = normalizeAsciiSortKey(word.translationNl || "");
    const alphabetBucket = toAlphabetBucket(sortKey);
    const alphabetBucketNl = toAlphabetBucket(sortKeyNl);
    const suraytInitialChar = extractRawInitialUpper(displayLatin || word.suraytLat || "");
    const searchIndex = buildDictionarySearchIndex(word);
    const primaryNlLength = searchIndex.nlPrimary.length || word.translationNl.length;

    return {
      entry,
      displaySerto,
      displayLatin,
      isStacked,
      sortKey,
      sortKeyNl,
      alphabetBucket,
      alphabetBucketNl,
      suraytInitialChar,
      searchIndex,
      primaryNlLength,
    };
  });
}

const getEntrySearchIndex = (item: PreparedDictionaryEntry): DictionarySearchIndex =>
  item.searchIndex;
const getEntrySortKey = (item: PreparedDictionaryEntry): string => item.sortKey;
const getEntryPrimaryLength = (item: PreparedDictionaryEntry): number => item.primaryNlLength;

/** Last ranking per catalog: the counts and the list ask for the same query on every keystroke. */
const lastSearchByCatalog = new WeakMap<
  PreparedDictionaryEntry[],
  { query: string; matched: PreparedDictionaryEntry[] }
>();

/** Callers must not reorder the returned array. */
function searchPreparedEntries(
  items: PreparedDictionaryEntry[],
  query: string
): PreparedDictionaryEntry[] {
  if (query.trim().length === 0) return items;
  const last = lastSearchByCatalog.get(items);
  if (last?.query === query) return last.matched;

  const matched = rankSearchMatches(
    items,
    getEntrySearchIndex,
    getEntrySortKey,
    getEntryPrimaryLength,
    query
  );
  lastSearchByCatalog.set(items, { query, matched });
  return matched;
}

/**
 * Filters and ranks prepared dictionary entries by search query and active filter ("all" or "learned").
 * When a search query is active, results are returned in descending relevance order.
 */
export function filterPreparedEntries(
  items: PreparedDictionaryEntry[],
  query: string,
  filter: DictionaryFilter
): PreparedDictionaryEntry[] {
  const matched = searchPreparedEntries(items, query);
  if (filter !== "learned") return matched;

  const result: PreparedDictionaryEntry[] = [];
  for (let i = 0; i < matched.length; i += 1) {
    if (isLearnedEntry(matched[i].entry)) {
      result.push(matched[i]);
    }
  }
  return result;
}

/**
 * Computes exact live counts for "all" and "learned" based on the current search query.
 */
export function computePreparedCounts(
  items: PreparedDictionaryEntry[],
  query: string
): DictionaryCounts {
  const matched = searchPreparedEntries(items, query);

  let learned = 0;
  for (let i = 0; i < matched.length; i += 1) {
    if (isLearnedEntry(matched[i].entry)) learned += 1;
  }

  return { all: matched.length, learned };
}
