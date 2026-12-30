import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronRight } from "lucide-react-native";
import { BoundAudioIconButton } from "../../../components/audio/BoundAudioIconButton";
import type { DictionaryWordEntry } from "../../../core/db/repositories/WordRepository";
import type { SuryoyeTheme } from "../../../theme/colors";
import { getSertoTextStyle, SURAYT_FONTS } from "../../../theme/typography";
import type { PreparedDictionaryEntry } from "../dictionaryModel";
import {
  DICT_ROW_MARGIN_BOTTOM,
  DictionaryRowLanguage,
  DictionaryRowMetrics,
  resolveDictionaryRowLayout,
} from "../dictionaryRowLayout";

const SERTO_ROW_STYLE = getSertoTextStyle("sm", false);
/** Extends the tap area over the vertical padding of the card. */
const ROW_HIT_SLOP = { top: 9, bottom: 9, left: 0, right: 0 };

interface DictionaryWordRowProps {
  item: PreparedDictionaryEntry;
  theme: SuryoyeTheme;
  metrics: DictionaryRowMetrics;
  primaryLanguage?: DictionaryRowLanguage;
  onPressRow: (entry: DictionaryWordEntry) => void;
  onPressAudio: (entry: DictionaryWordEntry) => void;
}

/**
 * High-contrast dictionary row driven by precomputed display fields. Uses a compact two-column
 * LTR/RTL layout for single words and puts synonym pairs, longer Serto forms, and words that do
 * not fit beside it onto full-width lines. Text wraps and is never cut off.
 */
export const DictionaryWordRow: React.FC<DictionaryWordRowProps> = React.memo(
  ({ item, theme, metrics, primaryLanguage = "nl", onPressRow, onPressAudio }) => {
    const { entry, displaySerto, displayLatin } = item;
    const { isStacked, height } = resolveDictionaryRowLayout(item, metrics, primaryLanguage);
    const { word, learningState } = entry;
    const primaryText = primaryLanguage === "surayt" ? displayLatin : word.translationNl;
    const secondaryText = primaryLanguage === "surayt" ? word.translationNl : displayLatin;

    const statusBarColor =
      learningState === "mastered"
        ? theme.successText
        : learningState === "new"
          ? "transparent"
          : theme.saffronIndicator;

    return (
      <View
        style={[
          styles.rowCard,
          {
            minHeight: height,
            backgroundColor: theme.surfaceElevated,
            borderColor: theme.border,
          },
        ]}
      >
        <View style={[styles.statusAccent, { backgroundColor: statusBarColor }]} />

        <Pressable
          onPress={() => onPressRow(entry)}
          hitSlop={ROW_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel={`${primaryText}, ${secondaryText}`}
          style={({ pressed }) => [styles.rowTapArea, { opacity: pressed ? 0.8 : 1 }]}
        >
          {isStacked ? (
            <View style={styles.stackedContent}>
              <Text style={[styles.primaryNl, { color: theme.textPrimary }]}>{primaryText}</Text>
              <Text style={[styles.secondaryLat, { color: theme.textSecondary }]}>
                {secondaryText}
              </Text>
              {displaySerto.length > 0 && (
                <Text style={[SERTO_ROW_STYLE, styles.sertoStacked, { color: theme.textPrimary }]}>
                  {displaySerto}
                </Text>
              )}
            </View>
          ) : (
            <View style={styles.twoColContent}>
              <View style={styles.leftCol}>
                <Text style={[styles.primaryNl, { color: theme.textPrimary }]}>{primaryText}</Text>
                <Text style={[styles.secondaryLat, { color: theme.textSecondary }]}>
                  {secondaryText}
                </Text>
              </View>

              {displaySerto.length > 0 && (
                <View style={styles.rightCol}>
                  <Text style={[SERTO_ROW_STYLE, styles.sertoInline, { color: theme.textPrimary }]}>
                    {displaySerto}
                  </Text>
                </View>
              )}
            </View>
          )}
        </Pressable>

        <View style={styles.actionsCol}>
          {Boolean(word.audioUrl || word.audioAltUrl) && (
            <BoundAudioIconButton
              itemId={word.id}
              onPress={() => onPressAudio(entry)}
              size="md"
              accessibilityLabel={`Beluister ${displayLatin}`}
              stopAccessibilityLabel={`Stop ${displayLatin}`}
            />
          )}
          <ChevronRight size={15} color={theme.textMuted} />
        </View>
      </View>
    );
  }
);

DictionaryWordRow.displayName = "DictionaryWordRow";

const styles = StyleSheet.create({
  rowCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: DICT_ROW_MARGIN_BOTTOM,
    paddingVertical: 9,
    paddingRight: 10,
    paddingLeft: 12,
    overflow: "hidden",
  },
  rowTapArea: {
    flex: 1,
    minWidth: 0,
    alignSelf: "stretch",
    justifyContent: "center",
  },
  statusAccent: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 3.5,
  },
  twoColContent: {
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
  stackedContent: {
    marginRight: 10,
  },
  primaryNl: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: SURAYT_FONTS.latinBold,
  },
  secondaryLat: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: SURAYT_FONTS.latinRegular,
    marginTop: 1,
  },
  sertoInline: {
    textAlign: "right",
    paddingTop: 2,
    paddingBottom: 2,
  },
  sertoStacked: {
    textAlign: "right",
    alignSelf: "flex-end",
    marginTop: 4,
    paddingTop: 2,
    paddingBottom: 2,
  },
  actionsCol: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
});
