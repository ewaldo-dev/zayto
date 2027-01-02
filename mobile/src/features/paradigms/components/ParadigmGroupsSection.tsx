import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import { NavRowCard, SectionHeader, SuryoyeButton } from "@suryoye-ui";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import type { SuryoyeTheme } from "../../../theme/colors";
import { getSertoTextStyle, padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import type {
  ParadigmCategory,
  ParadigmCategorySummary,
} from "../model/paradigmModel";
import type { ParadigmSearchMatch } from "../model/paradigmSearch";

const SEARCH_RESULTS_LIMIT = 15;
const SERTO_ROW_STYLE = getSertoTextStyle("sm", false);

interface ParadigmGroupsSectionProps {
  query: string;
  categories: ParadigmCategorySummary[];
  matches: ParadigmSearchMatch[];
  theme: SuryoyeTheme;
  onSelectCategory: (category: ParadigmCategory) => void;
  onSelectMatch: (match: ParadigmSearchMatch) => void;
}

/**
 * Renders the "Rijtjes" section inside the Regels tab: either the 3 category
 * navigation cards (when not searching) or top-15 matching paradigms (during search),
 * resetting expansion whenever the search query changes.
 */
export const ParadigmGroupsSection: React.FC<ParadigmGroupsSectionProps> = ({
  query,
  categories,
  matches,
  theme,
  onSelectCategory,
  onSelectMatch,
}) => {
  const [prevQuery, setPrevQuery] = useState(query);
  const [expanded, setExpanded] = useState(false);

  if (query !== prevQuery) {
    setPrevQuery(query);
    if (expanded) setExpanded(false);
  }

  const isSearching = query.trim().length > 0;

  if (!isSearching) {
    const nonEmpty = categories.filter((c) => c.count > 0);
    if (nonEmpty.length === 0) return null;

    return (
      <View style={styles.groupBlock}>
        <SectionHeader variant="kicker" title="Rijtjes" />
        <View style={styles.groupList}>
          {nonEmpty.map((cat) => (
            <NavRowCard
              key={cat.key}
              onPress={() => {
                triggerSelectionHaptic();
                onSelectCategory(cat.key);
              }}
            >
              <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>{cat.titleNl}</Text>
              <Text style={[styles.cardSub, { color: theme.textMuted }]}>{cat.subtitleNl}</Text>
            </NavRowCard>
          ))}
        </View>
      </View>
    );
  }

  if (matches.length === 0) return null;

  const visible = expanded ? matches : matches.slice(0, SEARCH_RESULTS_LIMIT);
  const hasMore = matches.length > SEARCH_RESULTS_LIMIT;

  return (
    <View style={styles.groupBlock}>
      <SectionHeader variant="kicker" title={`Rijtjes (${matches.length})`} />
      <View style={styles.groupList}>
        {visible.map((match) => {
          const primary =
            match.group.paradigms.find((p) => p.paradigm.id === match.matchedParadigmId) ??
            match.group.paradigms[0];
          const form = match.matchedForm;
          const cleanedSerto = form?.suraytSerto ? cleanSertoDisplay(form.suraytSerto) : "";

          return (
            <NavRowCard
              key={`${match.group.id}_${match.matchedParadigmId}`}
              onPress={() => {
                triggerSelectionHaptic();
                onSelectMatch(match);
              }}
            >
              <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
                {primary?.paradigm.nameNl ?? ""}
              </Text>
              {form && (
                <View style={styles.matchRow}>
                  <Text style={[styles.cardSub, styles.matchText, { color: theme.textSecondary }]}>
                    {form.suraytLat}: {form.translationNl}
                  </Text>
                  {cleanedSerto.length > 0 && (
                    <Text
                      style={[SERTO_ROW_STYLE, styles.sertoText, { color: theme.textPrimary }]}
                    >
                      {padSertoText(cleanedSerto)}
                    </Text>
                  )}
                </View>
              )}
            </NavRowCard>
          );
        })}

        {hasMore && (
          <SuryoyeButton
            label={expanded ? "Toon minder rijtjes" : `Toon alle ${matches.length} rijtjes`}
            variant="secondary"
            size="sm"
            haptic="selection"
            trailingIcon={expanded ? ChevronUp : ChevronDown}
            onPress={() => setExpanded((prev) => !prev)}
          />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  groupBlock: { gap: 8, marginTop: 4 },
  groupList: { gap: 10 },
  cardTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15, lineHeight: 20 },
  cardSub: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12, lineHeight: 17, marginTop: 2 },
  matchRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 2,
  },
  matchText: {
    flex: 1,
    minWidth: 0,
    marginTop: 0,
  },
  sertoText: {
    flexShrink: 1,
    textAlign: "right",
  },
});
