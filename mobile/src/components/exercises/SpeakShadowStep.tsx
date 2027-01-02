import React, { useMemo } from "react";
import { StyleSheet, Text } from "react-native";
import { SurfaceCard } from "@suryoye-ui";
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
  latinOnly?: boolean;
  silentOptions?: readonly LessonOption[];
  spokenCountThisRun?: number;
  silentMode?: boolean;
  onCheckAnswered: (isCorrect: boolean) => void;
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
  latinOnly = false,
  silentOptions = [],
  spokenCountThisRun = 0,
  silentMode = false,
  onCheckAnswered,
  onComplete,
  onMuteSpeakingSession,
  onUnmuteSpeakingSession,
}) => {
  const theme = useSuryoyeTheme();
  const forceMode = latinOnly ? "latin_only" : undefined;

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
        <SurfaceCard
          testID="speak-shadow-compact-header"
          tone="elevated"
          padding="md"
          style={styles.compactWordCard}
        >
          <DualScriptText
            serto={word.suraytSerto}
            latin={word.suraytLat}
            forceMode={forceMode}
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
        </SurfaceCard>
      );
    }

    return (
      <SurfaceCard tone="elevated" padding="lg" style={styles.wordCard}>
        <DualScriptText
          serto={word.suraytSerto}
          latin={word.suraytLat}
          forceMode={forceMode}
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
      </SurfaceCard>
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
          forceMode={forceMode}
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
      onCheckAnswered={onCheckAnswered}
      onComplete={onComplete}
      onMuteSpeakingSession={onMuteSpeakingSession}
      onUnmuteSpeakingSession={onUnmuteSpeakingSession}
    />
  );
};

const styles = StyleSheet.create({
  wordCard: {
    width: "100%",
    alignItems: "center",
  },
  compactWordCard: {
    width: "100%",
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
