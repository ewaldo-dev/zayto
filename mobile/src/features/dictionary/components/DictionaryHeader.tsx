import React, { useState } from "react";
import { Keyboard, StyleSheet, Text, View } from "react-native";
import { Clock, SlidersHorizontal, X } from "lucide-react-native";
import { Pill, PILL_ROW_HIT_SLOP, SearchField, IconButton } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { RADII, TABULAR_NUMS } from "../../../theme/tokens";
import { SURAYT_FONTS } from "../../../theme/typography";
import { DICTIONARY_SEARCH_EXAMPLES, DictionaryFilter } from "../dictionaryModel";

interface DictionaryHeaderProps {
  query: string;
  visibleCount: number;
  learnedCount: number;
  activeFilter: DictionaryFilter;
  hasActiveOptions: boolean;
  recentSearches: string[];
  onChangeQuery: (text: string) => void;
  onSubmitSearch: (term: string) => void;
  onSelectSuggestion: (term: string) => void;
  onOpenOptions: () => void;
  onClearLearnedFilter: () => void;
}

/**
 * Compact header of the dictionary section: a single bilingual search and options row,
 * with a result count shown only while actively searching.
 */
export const DictionaryHeader: React.FC<DictionaryHeaderProps> = ({
  query,
  visibleCount,
  learnedCount,
  activeFilter,
  hasActiveOptions,
  recentSearches,
  onChangeQuery,
  onSubmitSearch,
  onSelectSuggestion,
  onOpenOptions,
  onClearLearnedFilter,
}) => {
  const theme = useSuryoyeTheme();
  const [isFocused, setIsFocused] = useState(false);

  const isSearching = query.trim().length > 0;
  const showSuggestions = isFocused && !isSearching;
  const showSearchCount = isSearching && visibleCount > 0;

  const formattedCount = visibleCount.toLocaleString("nl-NL");
  const resultLabel = visibleCount === 1 ? "1 resultaat" : `${formattedCount} resultaten`;

  return (
    <View style={styles.container}>
      <View style={styles.searchRow} testID="dictionary-search-row">
        <SearchField
          value={query}
          onChangeText={onChangeQuery}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          onSubmit={onSubmitSearch}
          dismissOnSubmit
          placeholder="Zoek Nederlands of Surayt"
          style={styles.searchField}
        />
        <IconButton
          testID="dictionary-options-btn"
          accessibilityLabel="Open lijstopties"
          showDot={hasActiveOptions}
          onPress={onOpenOptions}
          icon={
            <SlidersHorizontal
              size={17}
              color={hasActiveOptions ? theme.primaryText : theme.textSecondary}
            />
          }
        />
      </View>

      {showSearchCount && (
        <Text
          testID="dictionary-search-count"
          accessibilityLiveRegion="polite"
          style={[styles.resultCountText, { color: theme.textMuted }]}
        >
          {resultLabel}
        </Text>
      )}

      {activeFilter === "learned" && (
        <View style={styles.activeFilterRow}>
          <Pill
            label={`Alleen geleerd (${learnedCount})`}
            tone="primary"
            bordered
            haptic
            onPress={onClearLearnedFilter}
            accessibilityLabel="Wis filter Alleen geleerd"
            trailingIcon={<X size={13} color={theme.primaryText} />}
          />
        </View>
      )}

      {showSuggestions && (
        <View style={styles.suggestionsWrap}>
          {recentSearches.length > 0 && (
            <View style={styles.suggestionRow}>
              <Clock size={12} color={theme.textMuted} />
              {recentSearches.slice(0, 3).map((term) => (
                <Pill
                  key={`recent_${term}`}
                  label={term}
                  size="sm"
                  tone="neutral"
                  bordered
                  haptic
                  hitSlop={PILL_ROW_HIT_SLOP}
                  onPress={() => {
                    onSelectSuggestion(term);
                    Keyboard.dismiss();
                  }}
                />
              ))}
            </View>
          )}
          <View style={styles.suggestionRow}>
            <Text style={[styles.suggestionLabel, { color: theme.textMuted }]}>Probeer:</Text>
            {DICTIONARY_SEARCH_EXAMPLES.map((example) => (
              <Pill
                key={`example_${example}`}
                label={example}
                size="sm"
                tone="elevated"
                bordered
                haptic
                hitSlop={PILL_ROW_HIT_SLOP}
                onPress={() => {
                  onSelectSuggestion(example);
                  Keyboard.dismiss();
                }}
              />
            ))}
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingTop: 8,
    paddingBottom: 6,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  searchField: {
    flex: 1,
    minWidth: 0,
  },
  resultCountText: {
    marginTop: 6,
    fontSize: 12,
    fontFamily: SURAYT_FONTS.latinBold,
    fontVariant: [...TABULAR_NUMS],
  },
  activeFilterRow: {
    flexDirection: "row",
    marginTop: 8,
  },
  suggestionsWrap: {
    marginTop: 8,
    gap: 6,
  },
  suggestionRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  suggestionLabel: {
    fontSize: 11,
    fontFamily: SURAYT_FONTS.latinBold,
  },
});
