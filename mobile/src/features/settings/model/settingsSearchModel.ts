/** Matching for the search field of Settings: forgiving, but never at the cost of exact hits. */

export interface SettingsSearchEntry {
  title: string;
  section: string;
  /** Other words a learner may type, such as the choices inside a sheet. */
  keywords: readonly string[];
}

const FILLER_WORDS = new Set(["de", "het", "een", "zet"]);
/** Shorter words would match half of every list as part of another word. */
const PART_MIN_LENGTH = 3;
const TYPO_MIN_LENGTH = 4;
const TYPO_PREFIX_MIN_LENGTH = 5;

/** Lower case without accents; a hyphen joins ("back-up"), other punctuation separates. */
export function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/-/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Whether one typo turns `a` into `b`: a letter added, left out, replaced, or two neighbours
 * swapped (optimal string alignment distance of at most 1).
 */
function isWithinOneTypo(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let start = 0;
  while (start < a.length && a[start] === b[start]) start += 1;
  const restA = a.slice(start);
  const restB = b.slice(start);
  return (
    restA === restB ||
    restA.slice(1) === restB.slice(1) ||
    restA.slice(1) === restB ||
    restA === restB.slice(1) ||
    (restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2))
  );
}

function matchesAsTyped(token: string, word: string): boolean {
  return word.startsWith(token) || (token.length >= PART_MIN_LENGTH && word.includes(token));
}

function matchesWithTypo(token: string, word: string): boolean {
  if (matchesAsTyped(token, word)) return true;
  if (token.length < TYPO_MIN_LENGTH) return false;
  if (isWithinOneTypo(token, word)) return true;
  if (token.length < TYPO_PREFIX_MIN_LENGTH || word.length <= token.length) return false;
  // The start of a longer word, as in a compound: one letter more or less moves where it ends.
  return [-1, 0, 1].some((offset) =>
    isWithinOneTypo(token, word.slice(0, token.length + offset))
  );
}

const normalizedIndexCache = new WeakMap<
  Readonly<Record<string, SettingsSearchEntry>>,
  Map<string, readonly string[]>
>();

function getNormalizedWords(
  index: Readonly<Record<string, SettingsSearchEntry>>,
  id: string
): readonly string[] {
  let byId = normalizedIndexCache.get(index);
  if (!byId) {
    byId = new Map<string, readonly string[]>();
    normalizedIndexCache.set(index, byId);
  }
  const cached = byId.get(id);
  if (cached) return cached;
  const { title, section, keywords } = index[id];
  const words = normalizeSearchText([title, section, ...keywords].join(" ")).split(" ");
  byId.set(id, words);
  return words;
}

/**
 * The rows among `ids` that hold every word of the query, in the order of `ids`. Typos count only
 * when nothing matches as typed. Returns null when the query holds nothing to search for.
 */
export function matchSettingsRows<Id extends string>(
  query: string,
  ids: readonly Id[],
  index: Readonly<Record<Id, SettingsSearchEntry>>
): Set<Id> | null {
  const typed = normalizeSearchText(query).split(" ").filter(Boolean);
  if (!typed.length) return null;
  const meaningful = typed.filter((word) => !FILLER_WORDS.has(word));
  // Only filler words: search them, so the list does not jump back to every row.
  const tokens = meaningful.length ? meaningful : typed;

  const rows = ids.map((id) => ({ id, words: getNormalizedWords(index, id) }));
  const matching = (matches: (token: string, word: string) => boolean) =>
    rows
      .filter(({ words }) => tokens.every((token) => words.some((word) => matches(token, word))))
      .map((row) => row.id);

  const exact = matching(matchesAsTyped);
  return new Set(exact.length ? exact : matching(matchesWithTypo));
}
