import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { BoundAudioIconButton } from "../../../components/audio/BoundAudioIconButton";
import type { SentenceRow } from "../../../db/schema";
import { suraytAudio } from "../../../engine/audio";
import { cleanLatinDisplay } from "../../../engine/suraytLinguistics";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

interface WordInSentenceProps {
  wordLat: string;
  sentence: SentenceRow;
}

/** Lets the learner hear a word that has no recording of its own in a sentence that has one. */
export const WordInSentence: React.FC<WordInSentenceProps> = ({ wordLat, sentence }) => {
  const theme = useSuryoyeTheme();
  const label = `Hoor ${wordLat} in deze zin`;

  return (
    <View style={styles.wrap}>
      <BoundAudioIconButton
        itemId={sentence.id}
        size="hero"
        variant="solid"
        accessibilityLabel={label}
        onPress={() =>
          suraytAudio.togglePronunciation(
            sentence.id,
            sentence.audioUrl,
            1.0,
            sentence.audioAltUrl
          )
        }
      />
      <Text style={[styles.label, { color: theme.textPrimary }]}>{label}</Text>
      <Text style={[styles.sentence, { color: theme.textSecondary }]}>
        {cleanLatinDisplay(sentence.suraytLat)}
      </Text>
      <Text style={[styles.sentence, { color: theme.textSecondary }]}>
        {sentence.translationNl}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { alignItems: "center", alignSelf: "stretch", marginTop: 28, gap: 4 },
  label: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    marginTop: 8,
  },
  sentence: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
  },
});
