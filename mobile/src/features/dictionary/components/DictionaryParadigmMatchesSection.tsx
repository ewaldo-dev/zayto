import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import { NavRowCard, SectionHeader } from "@suryoye-ui";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import type { SuryoyeTheme } from "../../../theme/colors";
import { getSertoTextStyle, padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { formatParadigmTenseNl } from "../../paradigms/model/paradigmModel";
import type { ParadigmSearchMatch } from "../../paradigms/model/paradigmSearch";

export const PARADIGM_FOOTER_LIMIT = 15;
const SERTO_ROW_STYLE = getSertoTextStyle("sm", false);

interface DictionaryParadigmMatchesSectionProps {
  query: string;
  matches: ParadigmSearchMatch[];
  theme: SuryoyeTheme;
  onSelectMatch: (match: ParadigmSearchMatch) => void;
}

/**
 * Compact search-results footer showing paradigm form matches in the Woorden tab,
 * capped at 15 rows by default to keep FlatList footer rendering fast on Android.
 */
export const DictionaryParadigmMatchesSection: React.FC<
  DictionaryParadigmMatchesSectionProps
> = ({ query, matches, theme, onSelectMatch }) => {
  const [prevQuery, setPrevQuery] = useState(query);
  const [expanded, setExpanded] = useState(false);

  if (query !== prevQuery) {
    setPrevQuery(query);
    if (expanded) setExpanded(false);
  }

  if (matches.length === 0) return null;

  const visible = expanded ? matches : matches.slice(0, PARADIGM_FOOTER_LIMIT);
  const hasMore = matches.length > PARADIGM_FOOTER_LIMIT;

  return (
    <View style={styles.section}>
      <SectionHeader variant="kicker" title={`Rijtjes (${matches.length})`} />

      <View style={styles.list}>
        {visible.map((match) => {
          const primaryParadigm =
            match.group.paradigms.find((p) => p.paradigm.id === match.matchedParadigmId) ??
            match.group.paradigms[0];
          const nameNl = primaryParadigm?.paradigm.nameNl ?? "";
          const tenseNl = formatParadigmTenseNl(primaryParadigm?.paradigm.tense);
          const metaLine = tenseNl ? `${nameNl} (${tenseNl.toLowerCase()})` : nameNl;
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
              <Text style={[styles.title, { color: theme.textPrimary }]}>{nameNl}</Text>
              {form ? (
                <View style={styles.formRow}>
                  <Text style={[styles.formSub, { color: theme.textSecondary }]}>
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
              ) : (
                <Text style={[styles.formSub, { color: theme.textSecondary }]}>{metaLine}</Text>
              )}
            </NavRowCard>
          );
        })}
      </View>

      {hasMore && (
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setExpanded((prev) => !prev);
          }}
          accessibilityRole="button"
          accessibilityLabel={
            expanded ? "Toon minder rijtjes" : `Toon alle ${matches.length} rijtjes`
          }
          style={({ pressed }) => [
            styles.toggleBtn,
            { borderColor: theme.border, backgroundColor: theme.surfaceElevated },
            pressed && { opacity: 0.78 },
          ]}
        >
          <Text style={[styles.toggleText, { color: theme.primaryText }]}>
            {expanded ? "Toon minder rijtjes" : `Toon alle ${matches.length} rijtjes`}
          </Text>
          {expanded ? (
            <ChevronUp size={15} color={theme.primaryText} />
          ) : (
            <ChevronDown size={15} color={theme.primaryText} />
          )}
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    marginTop: 14,
    gap: 8,
  },
  list: {
    gap: 8,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
    lineHeight: 20,
  },
  formRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 2,
  },
  formSub: {
    flex: 1,
    minWidth: 0,
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
  },
  sertoText: {
    flexShrink: 1,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
  },
  toggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  toggleText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
});
