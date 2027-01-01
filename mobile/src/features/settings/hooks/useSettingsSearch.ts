import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo } from "react-native";
import { SETTINGS_SEARCH_INDEX, SettingsRowId } from "../model/settingsSearchIndex";
import { matchSettingsRows } from "../model/settingsSearchModel";

/** Long enough that a screen reader is not interrupted between two letters. */
const ANNOUNCE_DELAY_MS = 400;

function describeResultCount(count: number): string {
  if (count === 0) return "Geen resultaten";
  return count === 1 ? "1 resultaat" : `${count} resultaten`;
}

/**
 * The search of Settings over the rows that exist right now. `shows` is the only condition a row
 * needs: it exists, and it matches when the learner searches.
 */
export function useSettingsSearch(available: readonly SettingsRowId[]) {
  const [query, setQuery] = useState("");
  const matches = matchSettingsRows(query, available, SETTINGS_SEARCH_INDEX);
  const isSearching = matches !== null;
  const resultCount = matches?.size ?? 0;
  const announced = useRef<number | null>(null);

  useEffect(() => {
    if (!isSearching) {
      announced.current = null;
      return;
    }
    if (announced.current === resultCount) return;
    const timer = setTimeout(() => {
      announced.current = resultCount;
      AccessibilityInfo.announceForAccessibility(describeResultCount(resultCount));
    }, ANNOUNCE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isSearching, resultCount]);

  const visible = matches ?? new Set(available);
  const shows = (id: SettingsRowId) => visible.has(id);

  return { query, setQuery, isSearching, resultCount, shows };
}
