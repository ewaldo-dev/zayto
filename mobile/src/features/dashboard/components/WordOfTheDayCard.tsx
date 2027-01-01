import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { WordRow } from "../../../db/schema";
import { suraytAudio } from "../../../engine/audio";
import { DualScriptText } from "../../../components/typography/DualScriptText";
import { BoundAudioIconButton } from "../../../components/audio/BoundAudioIconButton";
import { Pill, SurfaceCard } from "@suryoye-ui";

interface WordOfTheDayCardProps {
  word: WordRow;
}

export const WordOfTheDayCard: React.FC<WordOfTheDayCardProps> = ({ word }) => {
  const theme = useSuryoyeTheme();

  return (
    <SurfaceCard style={styles.wotdCard}>
      <View style={styles.wotdKickerRow}>
        <Text style={[styles.wotdKicker, { color: theme.terracottaText }]}>WOORD VAN DE DAG</Text>
        <Pill size="xs" tone="neutral" uppercase label={word.category} />
      </View>

      <View style={styles.wotdMainRow}>
        <View testID="word-of-the-day-block" style={styles.wotdTextCol}>
          <DualScriptText serto={word.suraytSerto} latin={word.suraytLat} variant="xl" bold />
          <Text style={[styles.wotdTranslation, { color: theme.textPrimary }]}>
            {word.translationNl}
          </Text>
          {word.rootRadicals && (
            <Text style={[styles.wotdRoot, { color: theme.terracottaText }]}>
              Wortel: {word.rootRadicals}
            </Text>
          )}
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
    </SurfaceCard>
  );
};

const styles = StyleSheet.create({
  wotdCard: {
    paddingVertical: 12,
    gap: 6,
  },
  wotdKickerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 8,
    rowGap: 4,
  },
  wotdKicker: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 10, letterSpacing: 1.1 },
  wotdMainRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  wotdTextCol: {
    flex: 1,
    minWidth: 0,
  },
  wotdTranslation: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
    lineHeight: 21,
    marginTop: 4,
  },
  wotdRoot: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12, lineHeight: 17 },
});
