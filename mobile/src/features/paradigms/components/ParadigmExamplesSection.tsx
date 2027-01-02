import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { BookOpen } from "lucide-react-native";
import { SectionHeader, SurfaceCard } from "@suryoye-ui";
import { HighlightedSentenceRow } from "../../../components/audio/HighlightedSentenceRow";
import type { ParadigmFormEntry } from "../../../core/db/repositories/ParadigmRepository";
import { cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import type { SuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import {
  type MatchedParadigmExample,
  splitParadigmSentenceHighlight,
} from "../model/paradigmSentenceMatcher";

interface ParadigmExamplesSectionProps {
  selectedForm: ParadigmFormEntry;
  examples: MatchedParadigmExample[];
  allowPresentPrefix: boolean;
  theme: SuryoyeTheme;
}

/**
 * Displays verified audio example sentences exclusively for the selected paradigm form,
 * using the shared HighlightedSentenceRow, or a quiet 1-line note when none exist yet.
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
              <HighlightedSentenceRow
                sertoSegments={sertoSegments}
                latinSegments={latSegments}
                translationNl={sentence.translationNl}
                audioItemId={sentence.id}
                audioUrl={sentence.audioUrl}
                audioAltUrl={sentence.audioAltUrl}
                audioAccessibilityLabel={`Beluister zin met ${selectedForm.suraytLat}`}
                theme={theme}
              />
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
  emptyNote: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 18,
  },
});
