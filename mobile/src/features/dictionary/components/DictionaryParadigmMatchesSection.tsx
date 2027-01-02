import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import { NavRowCard, SectionHeader, SuryoyeButton } from "@suryoye-ui";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import type { SuryoyeTheme } from "../../../theme/colors";
import { getSertoTextStyle, padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import {
  formatParadigmKindNl,
  formatParadigmTenseNl,
} from "../../paradigms/model/paradigmModel";
import type { ParadigmSearchMatch } from "../../paradigms/model/paradigmSearch";
import { DICT_ROW_MARGIN_BOTTOM } from "../dictionaryRowLayout";

export const PARADIGM_FOOTER_LIMIT = 15;
const SERTO_ROW_STYLE = getSertoTextStyle("sm", false);

interface DictionaryParadigmMatchesSectionProps {
  query: string;
  matches: ParadigmSearchMatch[];
  theme: SuryoyeTheme;
  onSelectMatch: (match: ParadigmSearchMatch) => void;
}

/**
 * Search-results footer showing paradigm form matches in the Woorden tab
 * using shared NavRowCard and SuryoyeButton primitives (ADR-020), capped at 15 rows by default.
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
            : tenseNl ??
              (primaryParadigm ? formatParadigmKindNl(primaryParadigm.paradigm.kind) : "");
          const cleanedSerto = form?.suraytSerto ? cleanSertoDisplay(form.suraytSerto) : "";

          return (
            <NavRowCard
              key={`${match.group.id}_${match.matchedParadigmId}`}
              accessibilityLabel={subtitle ? `${nameNl}, ${subtitle}` : nameNl}
              onPress={() => {
                triggerSelectionHaptic();
                onSelectMatch(match);
              }}
            >
              <View style={styles.twoColContent}>
                <View style={styles.leftCol}>
                  <Text style={[styles.title, { color: theme.textPrimary }]}>{nameNl}</Text>
                  {subtitle.length > 0 && (
                    <Text style={[styles.formSub, { color: theme.textSecondary }]}>{subtitle}</Text>
                  )}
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
            </NavRowCard>
          );
        })}
      </View>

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
  twoColContent: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  leftCol: {
    flex: 1,
    minWidth: 0,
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
    textAlign: "right",
  },
});
