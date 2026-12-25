import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { suraytAudio } from "../../../engine/audio";
import { AudioPromptCard } from "../../quiz/components/AudioPromptCard";
import { ScriptReviewStep } from "../model/scriptReviewStepBuilder";

interface ScriptReviewPromptCardProps {
  step: ScriptReviewStep;
  silentMode: boolean;
}

export const ScriptReviewPromptCard: React.FC<ScriptReviewPromptCardProps> = ({
  step,
  silentMode,
}) => {
  const theme = useSuryoyeTheme();

  useEffect(() => {
    if (
      silentMode ||
      step.questionType !== "audio_to_serto" ||
      (!step.audioUrl && !step.audioAltUrl)
    ) {
      return;
    }
    suraytAudio.playPronunciation(step.itemId, step.audioUrl, 1.0, step.audioAltUrl);
  }, [step.stepKey, step.questionType, step.audioUrl, step.audioAltUrl, step.itemId, silentMode]);

  if (step.questionType === "audio_to_serto") {
    return (
      <View style={styles.wrap}>
        <AudioPromptCard
          onPlayNormal={() =>
            suraytAudio.playPronunciation(step.itemId, step.audioUrl, 1.0, step.audioAltUrl)
          }
          onPlaySlow={() =>
            suraytAudio.playPronunciation(step.itemId, step.audioUrl, 0.75, step.audioAltUrl)
          }
        />
      </View>
    );
  }

  if (!step.promptSerto) {
    if (!step.promptSubtitleNl) return null;
    return (
      <View style={styles.subtitleWrap}>
        <Text style={[styles.subtitleText, { color: theme.textSecondary }]}>
          {step.promptSubtitleNl}
        </Text>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.promptCard,
        { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
      ]}
    >
      <Text style={[styles.serto, { color: theme.textPrimary }]}>
        {padSertoText(step.promptSerto)}
      </Text>
      {Boolean(step.promptSubtitleNl) && (
        <Text style={[styles.subtitleText, { color: theme.textSecondary }]}>
          {step.promptSubtitleNl}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    marginBottom: 16,
  },
  subtitleWrap: {
    marginTop: -8,
    marginBottom: 16,
    alignItems: "center",
  },
  subtitleText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    textAlign: "center",
  },
  promptCard: {
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 22,
    paddingHorizontal: 18,
    alignItems: "center",
    gap: 8,
    marginBottom: 16,
  },
  serto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 36,
    lineHeight: 56,
    paddingHorizontal: 8,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "center",
  },
});
