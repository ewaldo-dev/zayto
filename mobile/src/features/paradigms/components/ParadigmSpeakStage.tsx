import React, { useMemo } from "react";
import { StyleSheet, Text } from "react-native";
import { SurfaceCard } from "@suryoye-ui";
import type { ShadowHeaderContext } from "../../../components/exercises/ShadowRecorderControl";
import {
  ShadowSpeakStage,
  type ShadowSpeakStageSilentCheck,
} from "../../../components/exercises/ShadowSpeakStage";
import { DualScriptText } from "../../../components/typography/DualScriptText";
import {
  extractWordPhoneticTipNl,
  type SpeakingCompletionOutcome,
} from "../../../engine/speakingEngine";
import { DEFAULT_WORD_MIN_RECORD_MS, type ShadowPrompt } from "../../quiz/model/shadowPrompt";
import { useSuryoyeTheme } from "../../../theme/colors";
import { preventOrphanWrap, SURAYT_FONTS } from "../../../theme/typography";
import type { ParadigmSpeakStep } from "../model/paradigmLessonBuilder";
import { cleanParadigmTranslationNl, formatParadigmPersonFullNl } from "../model/paradigmModel";

interface ParadigmSpeakStageProps {
  step: ParadigmSpeakStep;
  silentMode: boolean;
  onCheckAnswered: (isCorrect: boolean) => void;
  onComplete: (outcome: SpeakingCompletionOutcome) => void;
}

/**
 * Reusable A/B speaking step for a paradigm form backed by ShadowSpeakStage.
 * Works with native audio (full A/B comparison) and without native audio (own-voice playback + self-check).
 */
export const ParadigmSpeakStage: React.FC<ParadigmSpeakStageProps> = ({
  step,
  silentMode,
  onCheckAnswered,
  onComplete,
}) => {
  const theme = useSuryoyeTheme();
  const { targetForm } = step;

  const prompt = useMemo<ShadowPrompt>(
    () => ({
      id: targetForm.wordId ?? `${targetForm.paradigmId}_${targetForm.person}`,
      audioUrl: targetForm.audioUrl,
      audioAltUrl: targetForm.audioAltUrl,
      minRecordMs: DEFAULT_WORD_MIN_RECORD_MS,
    }),
    [targetForm]
  );

  const phoneticTipNl = useMemo(
    () => extractWordPhoneticTipNl(targetForm.suraytLat),
    [targetForm.suraytLat]
  );

  const personLabel = formatParadigmPersonFullNl(targetForm.person);
  const cleanNl = cleanParadigmTranslationNl(targetForm.translationNl);

  const silentCheck = useMemo<ShadowSpeakStageSilentCheck | undefined>(() => {
    if (step.silentOptions.length < 2) return undefined;
    return {
      questionNl: "Stille check: wat betekent deze vorm?",
      options: step.silentOptions.map((opt) => ({
        id: opt.id,
        label: opt.labelPrimary,
        isCorrect: opt.isCorrect,
      })),
    };
  }, [step.silentOptions]);

  const renderStimulusHeader = (ctx: ShadowHeaderContext) => (
    <SurfaceCard
      testID={ctx.hasRecording ? "paradigm-speak-compact-header" : "paradigm-speak-header"}
      tone="elevated"
      padding={ctx.hasRecording ? "md" : "lg"}
      style={styles.card}
    >
      <Text style={[styles.personLabel, { color: theme.textMuted }]}>{personLabel}</Text>
      <DualScriptText
        serto={targetForm.suraytSerto}
        latin={targetForm.suraytLat}
        variant={ctx.hasRecording ? "lg" : "hero"}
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
        {preventOrphanWrap(cleanNl)}
      </Text>
    </SurfaceCard>
  );

  const renderQuietHeader = () => (
    <SurfaceCard tone="elevated" padding="lg" style={styles.card}>
      <DualScriptText
        serto={targetForm.suraytSerto}
        latin={targetForm.suraytLat}
        variant="lg"
        align="center"
        adaptiveScale
        balanceWrap
      />
    </SurfaceCard>
  );

  return (
    <ShadowSpeakStage
      prompt={prompt}
      silentMode={silentMode}
      silentCheck={silentCheck}
      momentumUnitSingularNl="vorm"
      momentumUnitPluralNl="vormen"
      kickerLabelNl="Spreek uit en luister terug"
      kinestheticCheckNl={phoneticTipNl}
      renderStimulusHeader={renderStimulusHeader}
      renderQuietHeader={renderQuietHeader}
      onCheckAnswered={onCheckAnswered}
      onComplete={onComplete}
    />
  );
};

const styles = StyleSheet.create({
  card: {
    alignItems: "center",
    gap: 6,
  },
  personLabel: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    textAlign: "center",
  },
  translationNl: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    textAlign: "center",
  },
});
