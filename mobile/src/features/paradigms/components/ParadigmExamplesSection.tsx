import React from "react";
import { LayoutChangeEvent, StyleSheet, Text, View } from "react-native";
import { BookOpen } from "lucide-react-native";
import { SectionHeader, SurfaceCard } from "@suryoye-ui";
import { BoundAudioIconButton } from "../../../components/audio/BoundAudioIconButton";
import { suraytAudio } from "../../../engine/audio";
import { cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import type { SuryoyeTheme } from "../../../theme/colors";
import { getSertoTextStyle, padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import {
  type MatchedParadigmExample,
  splitParadigmSentenceHighlight,
} from "../model/paradigmSentenceMatcher";

const EXAMPLE_SERTO_STYLE = getSertoTextStyle("sm", false);

interface ParadigmExamplesSectionProps {
  examples: MatchedParadigmExample[];
  allowPresentPrefix: boolean;
  highlightedSentenceId: string | null;
  theme: SuryoyeTheme;
  onLayout?: (event: LayoutChangeEvent) => void;
}

/**
 * Displays verified audio example sentences matching forms in the active paradigm,
 * highlighting the matched Latin and Serto tokens with direct audio playback.
 */
export const ParadigmExamplesSection: React.FC<ParadigmExamplesSectionProps> = ({
  examples,
  allowPresentPrefix,
  highlightedSentenceId,
  theme,
  onLayout,
}) => {
  if (examples.length === 0) return null;

  return (
    <View testID="paradigm-examples-section" style={styles.section} onLayout={onLayout}>
      <SectionHeader
        variant="title"
        icon={<BookOpen size={14} color={theme.primaryText} />}
        title={
          examples.length > 1
            ? `Voorbeelden in zinnen (${examples.length})`
            : "Voorbeeld in een zin"
        }
      />

      <View style={styles.cards}>
        {examples.map(({ sentence, matchedForms }) => {
          const isHighlighted = sentence.id === highlightedSentenceId;
          const latTargets = matchedForms.map((f) => f.suraytLat);
          const sertoTargets = matchedForms.map((f) => f.suraytSerto).filter(Boolean);
          const cleanedSerto = sentence.suraytSerto ? cleanSertoDisplay(sentence.suraytSerto) : "";
          const sertoSegments = cleanedSerto
            ? splitParadigmSentenceHighlight(
                padSertoText(cleanedSerto),
                sertoTargets,
                "serto",
                allowPresentPrefix
              )
            : [];
          const latSegments = splitParadigmSentenceHighlight(
            sentence.suraytLat,
            latTargets,
            "latin",
            allowPresentPrefix
          );
          const matchedLabel = matchedForms
            .map((f) => `${f.suraytLat} (${f.translationNl})`)
            .join(", ");

          return (
            <SurfaceCard
              key={sentence.id}
              tone="surface"
              padding="md"
              style={
                isHighlighted
                  ? { borderColor: theme.activeCardBorder, borderWidth: 1.5 }
                  : undefined
              }
            >
              <View style={styles.cardHeader}>
                <Text style={[styles.formTag, { color: theme.primaryText }]}>{matchedLabel}</Text>
                <BoundAudioIconButton
                  itemId={sentence.id}
                  onPress={() => {
                    suraytAudio.togglePronunciation(
                      sentence.id,
                      sentence.audioUrl,
                      1.0,
                      sentence.audioAltUrl
                    );
                  }}
                  variant="elevated"
                  size="sm"
                  accessibilityLabel={`Beluister zin met ${matchedForms[0]?.suraytLat ?? ""}`}
                  stopAccessibilityLabel="Stop audio"
                />
              </View>

              {sertoSegments.length > 0 && (
                <Text
                  style={[EXAMPLE_SERTO_STYLE, styles.sertoText, { color: theme.textPrimary }]}
                >
                  {sertoSegments.map((seg, idx) =>
                    seg.highlighted ? (
                      <Text
                        key={idx}
                        style={{
                          fontFamily: SURAYT_FONTS.sertoRegular,
                          color: theme.primaryText,
                          backgroundColor: theme.primarySoft,
                        }}
                      >
                        {seg.text}
                      </Text>
                    ) : (
                      <Text key={idx} style={{ fontFamily: SURAYT_FONTS.sertoRegular }}>
                        {seg.text}
                      </Text>
                    )
                  )}
                </Text>
              )}

              <Text style={[styles.latinText, { color: theme.textSecondary }]}>
                {latSegments.map((seg, idx) =>
                  seg.highlighted ? (
                    <Text
                      key={idx}
                      style={[
                        styles.latinHighlight,
                        { color: theme.primaryText, backgroundColor: theme.primarySoft },
                      ]}
                    >
                      {seg.text}
                    </Text>
                  ) : (
                    <Text key={idx}>{seg.text}</Text>
                  )
                )}
              </Text>

              <Text style={[styles.nlText, { color: theme.textPrimary }]}>
                {sentence.translationNl}
              </Text>
            </SurfaceCard>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    gap: 8,
  },
  cards: {
    gap: 10,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 6,
  },
  formTag: {
    flex: 1,
    minWidth: 0,
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    lineHeight: 17,
  },
  sertoText: {
    alignSelf: "stretch",
    textAlign: "right",
    marginBottom: 4,
  },
  latinText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 4,
  },
  latinHighlight: {
    fontFamily: SURAYT_FONTS.latinBold,
  },
  nlText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 19,
  },
});
