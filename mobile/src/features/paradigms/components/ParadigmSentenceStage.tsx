import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { BoundAudioIconButton } from "../../../components/audio/BoundAudioIconButton";
import { suraytAudio } from "../../../engine/audio";
import { cleanLatinDisplay, cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import { useSuryoyeTheme } from "../../../theme/colors";
import { getSertoTextStyle, padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import type { ParadigmSentenceStep } from "../model/paradigmLessonBuilder";
import { splitParadigmSentenceHighlight } from "../model/paradigmSentenceMatcher";

const SERTO_STYLE = getSertoTextStyle("xl", false);

interface ParadigmSentenceStageProps {
  step: ParadigmSentenceStep;
  /** Present-tense verbs stand in a sentence with `ko-` in front. */
  allowPresentPrefix: boolean;
  /** The sentence has sounded once, so the learner may play it again. */
  isReady: boolean;
  showSerto: boolean;
}

/** Shows one recorded sentence, with the form of the series in color. */
export const ParadigmSentenceStage: React.FC<ParadigmSentenceStageProps> = ({
  step,
  allowPresentPrefix,
  isReady,
  showSerto,
}) => {
  const theme = useSuryoyeTheme();
  const { sentence, matchedForms } = step;
  const serto = cleanSertoDisplay(sentence.suraytSerto ?? "");
  const sertoSegments =
    showSerto && serto
      ? splitParadigmSentenceHighlight(
          padSertoText(serto),
          matchedForms.map((form) => form.suraytSerto),
          "serto",
          allowPresentPrefix
        )
      : [];
  const latinSegments = splitParadigmSentenceHighlight(
    cleanLatinDisplay(sentence.suraytLat),
    matchedForms.map((form) => form.suraytLat),
    "latin",
    allowPresentPrefix
  );

  return (
    <View testID="paradigm-sentence-stage" style={styles.container}>
      <Text accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>
        Hoor het in een zin
      </Text>

      <View style={styles.sentence}>
        {sertoSegments.length > 0 && (
          <Text style={[SERTO_STYLE, styles.serto, { color: theme.textPrimary }]}>
            {sertoSegments.map((segment, index) => (
              <Text
                key={index}
                style={[
                  styles.sertoSegment,
                  segment.highlighted && { color: theme.primaryText },
                ]}
              >
                {segment.text}
              </Text>
            ))}
          </Text>
        )}
        <Text style={[styles.latin, { color: theme.textPrimary }]}>
          {latinSegments.map((segment, index) => (
            <Text
              key={index}
              style={segment.highlighted && [styles.latinForm, { color: theme.primaryText }]}
            >
              {segment.text}
            </Text>
          ))}
        </Text>
        <Text style={[styles.translation, { color: theme.textSecondary }]}>
          {sentence.translationNl}
        </Text>
        <BoundAudioIconButton
          itemId={sentence.id}
          size="hero"
          accessibilityLabel="Beluister de zin"
          stopAccessibilityLabel="Stop de zin"
          onPress={
            isReady
              ? () =>
                  void suraytAudio.togglePronunciation(
                    sentence.id,
                    sentence.audioUrl,
                    1.0,
                    sentence.audioAltUrl
                  )
              : undefined
          }
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    gap: 16,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 20,
  },
  // The sentence stands in the middle of the room between the title and the button
  sentence: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 14,
  },
  serto: {
    textAlign: "center",
    writingDirection: "rtl",
  },
  sertoSegment: {
    fontFamily: SURAYT_FONTS.sertoRegular,
  },
  latin: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 19,
    lineHeight: 28,
    textAlign: "center",
  },
  latinForm: {
    fontFamily: SURAYT_FONTS.latinBold,
  },
  translation: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    marginBottom: 10,
  },
});
