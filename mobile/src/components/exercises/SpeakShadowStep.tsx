import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { WordRow } from "../../db/schema";
import { LessonOption } from "../../engine/lessonSession";
import { extractWordPhoneticTipNl, SpeakingCompletionOutcome } from "../../engine/speakingEngine";
import { DEFAULT_WORD_MIN_RECORD_MS, ShadowPrompt } from "../../features/quiz/model/shadowPrompt";
import { useSuryoyeTheme } from "../../theme/colors";
import { preventOrphanWrap, SURAYT_FONTS } from "../../theme/typography";
import { DualScriptText } from "../typography/DualScriptText";
import { ShadowHeaderContext } from "./ShadowRecorderControl";
import { ShadowSpeakStage, ShadowSpeakStageSilentCheck } from "./ShadowSpeakStage";

interface SpeakShadowStepProps {
  word: WordRow;
  silentOptions?: readonly LessonOption[];
  spokenCountThisRun?: number;
  silentMode?: boolean;
  onComplete: (outcome: SpeakingCompletionOutcome) => void;
  onMuteSpeakingSession?: () => void;
  onUnmuteSpeakingSession?: () => void;
}

/**
 * Vocabulary pronunciation shadowing step backed by ShadowSpeakStage.
 * Collapses into a compact stacked header after recording for 320dp safety.
 */
export const SpeakShadowStep: React.FC<SpeakShadowStepProps> = ({
  word,
  silentOptions = [],
  spokenCountThisRun = 0,
  silentMode = false,
  onComplete,
  onMuteSpeakingSession,
  onUnmuteSpeakingSession,
}) => {
  const theme = useSuryoyeTheme();

  const prompt = useMemo<ShadowPrompt>(
    () => ({
      id: word.id,
      audioUrl: word.audioUrl,
      audioAltUrl: word.audioAltUrl,
      minRecordMs: DEFAULT_WORD_MIN_RECORD_MS,
    }),
    [word.id, word.audioUrl, word.audioAltUrl]
  );

  const phoneticTipNl = useMemo(() => extractWordPhoneticTipNl(word.suraytLat), [word.suraytLat]);

  const silentCheck = useMemo<ShadowSpeakStageSilentCheck | undefined>(() => {
    if (silentOptions.length < 2) return undefined;
    return {
      questionNl: "Stille check: wat betekent dit woord?",
      options: silentOptions.map((opt) => ({
        id: opt.wordId,
        label: opt.labelPrimary,
        isCorrect: opt.isCorrect,
      })),
    };
  }, [silentOptions]);

  const renderStimulusHeader = (ctx: ShadowHeaderContext) => {
    if (ctx.hasRecording) {
      return (
        <View
          testID="speak-shadow-compact-header"
          style={[
            styles.compactWordCard,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <DualScriptText
            serto={word.suraytSerto}
            latin={word.suraytLat}
            variant="lg"
            align="center"
            adaptiveScale
            balanceWrap
          />
          <Text
            android_hyphenationFrequency="none"
            textBreakStrategy="balanced"
            lineBreakStrategyIOS="push-out"
            style={[styles.compactTranslationNl, { color: theme.textSecondary }]}
          >
            {preventOrphanWrap(word.translationNl)}
          </Text>
        </View>
      );
    }

    return (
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
          adaptiveScale
          balanceWrap
        />
        <Text
          android_hyphenationFrequency="none"
          textBreakStrategy="balanced"
          lineBreakStrategyIOS="push-out"
          style={[styles.translationNl, { color: theme.textSecondary }]}
        >
          {preventOrphanWrap(word.translationNl)}
        </Text>
      </View>
    );
  };

  return (
    <ShadowSpeakStage
      prompt={prompt}
      silentMode={silentMode}
      silentCheck={silentCheck}
      spokenCountThisRun={spokenCountThisRun}
      momentumUnitSingularNl="woord"
      momentumUnitPluralNl="woorden"
      kinestheticCheckNl={phoneticTipNl}
      renderStimulusHeader={renderStimulusHeader}
      renderQuietHeader={() => (
        <DualScriptText
          serto={word.suraytSerto}
          latin={word.suraytLat}
          variant="xl"
          align="left"
          adaptiveScale
          balanceWrap
        />
      )}
      quietFallbackBody={
        <Text
          android_hyphenationFrequency="none"
          textBreakStrategy="balanced"
          lineBreakStrategyIOS="push-out"
          style={[styles.translationNl, { color: theme.textSecondary }]}
        >
          {preventOrphanWrap(word.translationNl)}
        </Text>
      }
      onComplete={onComplete}
      onMuteSpeakingSession={onMuteSpeakingSession}
      onUnmuteSpeakingSession={onUnmuteSpeakingSession}
    />
  );
};

const styles = StyleSheet.create({
  wordCard: {
    width: "100%",
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 20,
    paddingHorizontal: 18,
    alignItems: "center",
  },
  compactWordCard: {
    width: "100%",
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: "center",
    gap: 4,
  },
  translationNl: {
    maxWidth: "100%",
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 8,
    textAlign: "center",
  },
  compactTranslationNl: {
    maxWidth: "100%",
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
  },
});
