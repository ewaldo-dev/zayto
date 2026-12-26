import React, { useState } from "react";
import { Keyboard, Pressable, StyleSheet, Text, View } from "react-native";
import { Clock, SlidersHorizontal, X } from "lucide-react-native";
import { Pill } from "../../../components/suryoye-ui/Pill";
import { SearchField } from "../../../components/suryoye-ui/SearchField";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../../theme/colors";
import { centeredContentStyle } from "../../../theme/layout";
import { TABULAR_NUMS } from "../../../theme/tokens";
import { SURAYT_FONTS } from "../../../theme/typography";
import { DICTIONARY_SEARCH_EXAMPLES, DictionaryFilter } from "../dictionaryModel";

interface DictionaryHeaderProps {
  query: string;
  visibleCount: number;
  learnedCount: number;
  activeFilter: DictionaryFilter;
  hasActiveOptions: boolean;
  recentSearches: string[];
  hideTitle?: boolean;
  onChangeQuery: (text: string) => void;
  onSubmitSearch: (term: string) => void;
  onSelectSuggestion: (term: string) => void;
  onOpenOptions: () => void;
  onClearLearnedFilter: () => void;
}

/**
 * Minimal two-layer fixed header for the Reference (Naslag) screen:
 * a single title/count/options bar and a clean bilingual search input.
 */
export const DictionaryHeader: React.FC<DictionaryHeaderProps> = ({
  query,
  visibleCount,
  learnedCount,
  activeFilter,
  hasActiveOptions,
  recentSearches,
  hideTitle = false,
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

  const formattedCount = visibleCount.toLocaleString("nl-NL");
  const countLabel = visibleCount === 1 ? "1 woord" : `${formattedCount} woorden`;

  return (
    <View style={styles.container}>
      <View style={styles.titleRow}>
        {!hideTitle ? (
          <Text style={[styles.screenTitle, { color: theme.textPrimary }]}>Naslag</Text>
        ) : (
          <Text style={[styles.countText, { color: theme.textMuted }]}>{countLabel}</Text>
        )}
        <View style={styles.titleRight}>
          {!hideTitle && (
            <Text style={[styles.countText, { color: theme.textMuted }]}>{countLabel}</Text>
          )}
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              onOpenOptions();
            }}
            accessibilityRole="button"
            accessibilityLabel="Open lijstopties"
            style={({ pressed }) => [
              styles.optionsBtn,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: hasActiveOptions ? theme.primary : theme.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <SlidersHorizontal
              size={16}
              color={hasActiveOptions ? theme.primaryText : theme.textSecondary}
            />
            {hasActiveOptions && (
              <View style={[styles.activeDot, { backgroundColor: theme.primary }]} />
            )}
          </Pressable>
        </View>
      </View>

      <SearchField
        value={query}
        onChangeText={onChangeQuery}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        onSubmit={onSubmitSearch}
        dismissOnSubmit
        placeholder="Zoek Nederlands of Surayt"
      />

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
                <Pressable
                  key={`recent_${term}`}
                  onPress={() => {
                    triggerSelectionHaptic();
                    onSelectSuggestion(term);
                    Keyboard.dismiss();
                  }}
                  style={[
                    styles.suggestionChip,
                    { backgroundColor: theme.surface, borderColor: theme.border },
                  ]}
                >
                  <Text style={[styles.suggestionText, { color: theme.textPrimary }]}>{term}</Text>
                </Pressable>
              ))}
            </View>
          )}
          <View style={styles.suggestionRow}>
            <Text style={[styles.suggestionLabel, { color: theme.textMuted }]}>Probeer:</Text>
            {DICTIONARY_SEARCH_EXAMPLES.map((example) => (
              <Pressable
                key={`example_${example}`}
                onPress={() => {
                  triggerSelectionHaptic();
                  onSelectSuggestion(example);
                  Keyboard.dismiss();
                }}
                style={[
                  styles.suggestionChip,
                  { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.suggestionText, { color: theme.textSecondary }]}>
                  {example}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
    ...centeredContentStyle,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  screenTitle: {
    fontSize: 22,
    fontFamily: SURAYT_FONTS.latinBold,
  },
  titleRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  countText: {
    fontSize: 12,
    fontFamily: SURAYT_FONTS.latinBold,
    fontVariant: [...TABULAR_NUMS],
  },
  optionsBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  activeDot: {
    position: "absolute",
    top: 5,
    right: 5,
    width: 6,
    height: 6,
    borderRadius: 3,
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
    gap: 6,
  },
  suggestionLabel: {
    fontSize: 11,
    fontFamily: SURAYT_FONTS.latinBold,
  },
  suggestionChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  suggestionText: {
    fontSize: 12,
    fontFamily: SURAYT_FONTS.latinRegular,
  },
});
