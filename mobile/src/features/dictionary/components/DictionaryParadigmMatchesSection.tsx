import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronDown, ChevronRight, ChevronUp } from "lucide-react-native";
import { SectionHeader } from "@suryoye-ui";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import type { SuryoyeTheme } from "../../../theme/colors";
import { getSertoTextStyle, padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { formatParadigmTenseNl } from "../../paradigms/model/paradigmModel";
import type { ParadigmSearchMatch } from "../../paradigms/model/paradigmSearch";
import { DICT_ROW_MARGIN_BOTTOM } from "../dictionaryRowLayout";

export const PARADIGM_FOOTER_LIMIT = 15;
const SERTO_ROW_STYLE = getSertoTextStyle("sm", false);
const COMPACT_ROW_MIN_HEIGHT = 58;

interface DictionaryParadigmMatchesSectionProps {
  query: string;
  matches: ParadigmSearchMatch[];
  theme: SuryoyeTheme;
  onSelectMatch: (match: ParadigmSearchMatch) => void;
}

/**
 * Compact search-results footer showing paradigm form matches in the Woorden tab
 * with the same vertical sizing as DictionaryWordRow, capped at 15 rows by default.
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
          const form = match.matchedForm;
          const subtitle = form
            ? `${form.suraytLat}: ${form.translationNl}`
            : tenseNl
              ? `${nameNl} (${tenseNl.toLowerCase()})`
              : nameNl;
          const cleanedSerto = form?.suraytSerto ? cleanSertoDisplay(form.suraytSerto) : "";

          return (
            <Pressable
              key={`${match.group.id}_${match.matchedParadigmId}`}
              onPress={() => {
                triggerSelectionHaptic();
                onSelectMatch(match);
              }}
              accessibilityRole="button"
              accessibilityLabel={`${nameNl}, ${subtitle}`}
              style={({ pressed }) => [
                styles.rowCard,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <View style={styles.twoColContent}>
                <View style={styles.leftCol}>
                  <Text style={[styles.title, { color: theme.textPrimary }]}>{nameNl}</Text>
                  <Text style={[styles.formSub, { color: theme.textSecondary }]}>{subtitle}</Text>
                </View>

                {cleanedSerto.length > 0 && (
                  <View style={styles.rightCol}>
                    <Text
                      style={[SERTO_ROW_STYLE, styles.sertoText, { color: theme.textPrimary }]}
                    >
                      {padSertoText(cleanedSerto)}
                    </Text>
                  </View>
                )}
              </View>

              <ChevronRight size={15} color={theme.textMuted} />
            </Pressable>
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
    gap: DICT_ROW_MARGIN_BOTTOM,
  },
  rowCard: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: COMPACT_ROW_MIN_HEIGHT,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 9,
    paddingLeft: 12,
    paddingRight: 10,
  },
  twoColContent: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    marginRight: 8,
  },
  leftCol: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  rightCol: {
    alignItems: "flex-end",
    justifyContent: "center",
    maxWidth: "46%",
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
    lineHeight: 20,
  },
  formSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 1,
  },
  sertoText: {
    flexShrink: 1,
    paddingHorizontal: 4,
    paddingTop: 2,
    paddingBottom: 2,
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
