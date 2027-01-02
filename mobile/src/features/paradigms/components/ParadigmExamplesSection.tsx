import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { BookOpen } from "lucide-react-native";
import { SectionHeader, SurfaceCard } from "@suryoye-ui";
import { BoundAudioIconButton } from "../../../components/audio/BoundAudioIconButton";
import type { ParadigmFormEntry } from "../../../core/db/repositories/ParadigmRepository";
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
  selectedForm: ParadigmFormEntry;
  examples: MatchedParadigmExample[];
  allowPresentPrefix: boolean;
  theme: SuryoyeTheme;
}

/**
 * Displays verified audio example sentences exclusively for the selected paradigm form,
 * mirroring WordDetailExamplesCard, or a quiet 1-line note when none exist yet.
 */
export const ParadigmExamplesSection: React.FC<ParadigmExamplesSectionProps> = ({
  selectedForm,
  examples,
  allowPresentPrefix,
  theme,
}) => {
  if (examples.length === 0) {
    return (
      <Text style={[styles.emptyNote, { color: theme.textMuted }]}>
        Nog geen voorbeeldzinnen met {selectedForm.suraytLat}.
      </Text>
    );
  }

  const latTargets = [selectedForm.suraytLat];
  const sertoTargets = selectedForm.suraytSerto ? [selectedForm.suraytSerto] : [];

  return (
    <View style={styles.section}>
      <SectionHeader
        variant="title"
        icon={<BookOpen size={14} color={theme.primaryText} />}
        title={examples.length > 1 ? `Voorbeelden (${examples.length})` : "Voorbeeld"}
      />

      <SurfaceCard tone="surface" padding="none">
        {examples.map(({ sentence }, idx) => {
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

          return (
            <React.Fragment key={sentence.id}>
              {idx > 0 && <View style={[styles.divider, { backgroundColor: theme.border }]} />}
              <View style={styles.row}>
                <View style={styles.textWrap}>
                  {sertoSegments.length > 0 && (
                    <Text
                      style={[EXAMPLE_SERTO_STYLE, styles.sertoText, { color: theme.textPrimary }]}
                    >
                      {sertoSegments.map((seg, segIdx) =>
                        seg.highlighted ? (
                          <Text
                            key={segIdx}
                            style={{
                              fontFamily: SURAYT_FONTS.sertoRegular,
                              color: theme.primaryText,
                              backgroundColor: theme.primarySoft,
                            }}
                          >
                            {seg.text}
                          </Text>
                        ) : (
                          <Text key={segIdx} style={{ fontFamily: SURAYT_FONTS.sertoRegular }}>
                            {seg.text}
                          </Text>
                        )
                      )}
                    </Text>
                  )}

                  <Text style={[styles.latinText, { color: theme.textSecondary }]}>
                    {latSegments.map((seg, segIdx) =>
                      seg.highlighted ? (
                        <Text
                          key={segIdx}
                          style={[
                            styles.latinHighlight,
                            { color: theme.primaryText, backgroundColor: theme.primarySoft },
                          ]}
                        >
                          {seg.text}
                        </Text>
                      ) : (
                        <Text key={segIdx}>{seg.text}</Text>
                      )
                    )}
                  </Text>

                  <Text style={[styles.nlText, { color: theme.textPrimary }]}>
                    {sentence.translationNl}
                  </Text>
                </View>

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
                  accessibilityLabel={`Beluister zin met ${selectedForm.suraytLat}`}
                  stopAccessibilityLabel="Stop audio"
                />
              </View>
            </React.Fragment>
          );
        })}
      </SurfaceCard>
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    gap: 8,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  textWrap: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  sertoText: {
    alignSelf: "stretch",
    textAlign: "right",
  },
  latinText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 18,
  },
  latinHighlight: {
    fontFamily: SURAYT_FONTS.latinBold,
  },
  nlText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 19,
  },
  emptyNote: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 18,
  },
});
