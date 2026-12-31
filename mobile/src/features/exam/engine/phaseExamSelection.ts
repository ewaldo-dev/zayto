interface Identified {
  id: string;
}

/** FNV-1a: spreads ids that differ by one character far apart. */
function hashId(id: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    hash = Math.imul(hash ^ id.charCodeAt(i), 0x01000193);
  }
  return hash >>> 0;
}

/** A mixed order that is the same on every call, so attempts can walk through it. */
export function toStableMixedOrder<T extends Identified>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => hashId(a.id) - hashId(b.id) || a.id.localeCompare(b.id));
}

/** Takes `count` items for this attempt, continuing where the previous attempt stopped. */
export function pickRotatingItems<T extends Identified>(
  items: readonly T[],
  count: number,
  cursor: number
): T[] {
  const ordered = toStableMixedOrder(items);
  return Array.from(
    { length: Math.min(count, ordered.length) },
    (_, idx) => ordered[(cursor + idx) % ordered.length]
  );
}

/**
 * Gives every chapter the same number of questions. Slots that do not divide evenly move to other
 * chapters each attempt, and each chapter walks through its own words at its own pace.
 */
export function selectRotatingByChapter<T extends Identified>(
  chapters: readonly (readonly T[])[],
  total: number,
  attemptNumber: number
): T[] {
  const chapterCount = chapters.length;
  if (chapterCount === 0) return [];
  const base = Math.floor(total / chapterCount);
  const rest = total % chapterCount;
  const quotaFor = (chapterIdx: number, attempt: number) => {
    const restStart = (attempt * rest) % chapterCount;
    return base + ((chapterIdx - restStart + chapterCount) % chapterCount < rest ? 1 : 0);
  };

  const selected = chapters.flatMap((items, chapterIdx) => {
    let cursor = 0;
    for (let attempt = 0; attempt < attemptNumber; attempt++) {
      cursor += quotaFor(chapterIdx, attempt);
    }
    return pickRotatingItems(items, quotaFor(chapterIdx, attemptNumber), cursor);
  });

  // A chapter with fewer words than its share leaves slots for the others.
  const selectedIds = new Set(selected.map((item) => item.id));
  const spare = toStableMixedOrder(chapters.flat().filter((item) => !selectedIds.has(item.id)));
  return [...selected, ...spare.slice(0, total - selected.length)];
}
