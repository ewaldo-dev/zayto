import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { WordRow } from "../../../db/schema";
import { suraytAudio } from "../../../engine/audio";
import { DualScriptText } from "../../../components/typography/DualScriptText";
import { BoundAudioIconButton } from "../../../components/audio/BoundAudioIconButton";
import { Pill } from "@suryoye-ui";

interface WordOfTheDayCardProps {
  word: WordRow;
}

export const WordOfTheDayCard: React.FC<WordOfTheDayCardProps> = ({ word }) => {
  const theme = useSuryoyeTheme();

  return (
    <View
      style={[
        styles.wotdCard,
        {
          backgroundColor: theme.surfaceElevated,
          borderColor: theme.border,
          borderLeftColor: theme.terracotta,
        },
      ]}
    >
      <View style={styles.wotdTopRow}>
        <View style={styles.wotdKickerRow}>
          <Text style={[styles.wotdKicker, { color: theme.terracottaText }]}>WOORD VAN DE DAG</Text>
          <Pill size="xs" tone="neutral" uppercase label={word.category} />
        </View>
      </View>

      <View style={styles.wotdMainRow}>
        <View style={styles.wotdTextCol}>
          <DualScriptText serto={word.suraytSerto} latin={word.suraytLat} variant="2xl" bold />
        </View>

        <BoundAudioIconButton
          itemId={word.id}
          size="xl"
          variant="solid"
          disabled={!word.audioUrl && !word.audioAltUrl}
          accessibilityLabel={`Beluister uitspraak van ${word.suraytLat}`}
          onPress={() =>
            suraytAudio.togglePronunciation(word.id, word.audioUrl, 1.0, word.audioAltUrl)
          }
        />
      </View>

      <View
        style={[
          styles.wotdFooter,
          { backgroundColor: theme.surface, borderTopColor: theme.border },
        ]}
      >
        <Text style={[styles.wotdTranslation, { color: theme.textPrimary }]}>
          {word.translationNl}
        </Text>
        {word.rootRadicals && (
          <Text style={[styles.wotdRoot, { color: theme.terracottaText }]}>
            Wortel: {word.rootRadicals}
          </Text>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wotdCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderLeftWidth: 4,
    overflow: "hidden",
    marginTop: 4,
  },
  wotdTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingTop: 14,
  },
  wotdKickerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 8,
    rowGap: 4,
    flexShrink: 1,
    minWidth: 0,
  },
  wotdKicker: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 10, letterSpacing: 1.1 },
  wotdMainRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  wotdTextCol: {
    flex: 1,
    minWidth: 0,
    paddingRight: 12,
  },
  wotdFooter: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "baseline",
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  wotdTranslation: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15, flexShrink: 1, minWidth: 0 },
  wotdRoot: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12, flexShrink: 0 },
});
