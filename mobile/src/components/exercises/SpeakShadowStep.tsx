import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { WordRow } from "../../db/schema";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";
import {
  DEFAULT_WORD_MIN_RECORD_MS,
  DEFAULT_WORD_NATIVE_MS,
  ShadowPrompt,
} from "../../features/quiz/model/shadowPrompt";
import { DualScriptText } from "../typography/DualScriptText";
import { ShadowRecorderControl } from "./ShadowRecorderControl";

interface SpeakShadowStepProps {
  word: WordRow;
  onComplete: () => void;
  onSkipSpeakingSession: () => void;
}

/**
 * Vocabulary pronunciation shadowing step delegating recording, A/B playback,
 * and web fallback to the shared ShadowRecorderControl.
 */
export const SpeakShadowStep: React.FC<SpeakShadowStepProps> = ({
  word,
  onComplete,
  onSkipSpeakingSession,
}) => {
  const theme = useSuryoyeTheme();

  const prompt = useMemo<ShadowPrompt>(
    () => ({
      id: word.id,
      audioUrl: word.audioUrl,
      audioAltUrl: word.audioAltUrl,
      minRecordMs: DEFAULT_WORD_MIN_RECORD_MS,
      nativePlaybackMs: DEFAULT_WORD_NATIVE_MS,
    }),
    [word.id, word.audioUrl, word.audioAltUrl]
  );

  return (
    <View style={styles.wrapper}>
      <View
        style={[
          styles.wordCard,
          { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
        ]}
      >
        <DualScriptText
          serto={word.suraytSerto}
          latin={word.suraytLat}
          variant="hero"
          align="center"
        />

        <Text style={[styles.translationNl, { color: theme.textSecondary }]}>
          {word.translationNl}
        </Text>
      </View>

      <ShadowRecorderControl
        key={prompt.id}
        prompt={prompt}
        autoPlayNative
        showSlowOption
        showPrePermissionCard={false}
        doneLabelNl="Klinkt goed (+5 XP)"
        cantSpeakLabelNl="Ik kan nu niet spreken (sla over)"
        onComplete={onComplete}
        onCantSpeakNow={onSkipSpeakingSession}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  wordCard: {
    width: "100%",
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 22,
    paddingHorizontal: 18,
    alignItems: "center",
    marginBottom: 14,
  },
  translationNl: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    marginTop: 8,
    textAlign: "center",
  },
});
