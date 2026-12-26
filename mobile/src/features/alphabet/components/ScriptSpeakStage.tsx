import React, { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ShadowHeaderContext } from "../../../components/exercises/ShadowRecorderControl";
import {
  ShadowSpeakStage,
  ShadowSpeakStageQuietContext,
  ShadowSpeakStageSilentCheck,
} from "../../../components/exercises/ShadowSpeakStage";
import { DualScriptText } from "../../../components/typography/DualScriptText";
import { SpeakingCompletionOutcome } from "../../../engine/speakingEngine";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { DEFAULT_LETTER_MIN_RECORD_MS, ShadowPrompt } from "../../quiz/model/shadowPrompt";
import { ScriptSpeakPrompt } from "../engine/scriptPronunciationMeta";
import { SilentSoundCheck } from "../engine/scriptSpeakingSelector";

export type SpeakStepOutcome = SpeakingCompletionOutcome;

export interface SpeakStepResult {
  itemId: string;
  outcome: SpeakStepOutcome;
}

interface ScriptSpeakStageProps {
  prompt: ScriptSpeakPrompt;
  silentMode: boolean;
  silentCheck?: SilentSoundCheck;
  spokenCountThisRun?: number;
  onComplete: (result: SpeakStepResult) => void;
  onMuteSpeakingSession: () => void;
  onUnmuteSpeakingSession?: () => void;
}

/**
 * Alphabet pronunciation stage backed by ShadowSpeakStage with articulation-zone
 * badge, Dutch L1 contrast warning, and a compact post-recording glyph header.
 */
export const ScriptSpeakStage: React.FC<ScriptSpeakStageProps> = ({
  prompt,
  silentMode,
  silentCheck,
  spokenCountThisRun = 0,
  onComplete,
  onMuteSpeakingSession,
  onUnmuteSpeakingSession,
}) => {
  const theme = useSuryoyeTheme();

  const shadowPrompt = useMemo<ShadowPrompt>(
    () => ({
      id: prompt.id,
      audioUrl: prompt.audioUrl,
      audioAltUrl: prompt.audioAltUrl,
      minRecordMs: DEFAULT_LETTER_MIN_RECORD_MS,
    }),
    [prompt.id, prompt.audioUrl, prompt.audioAltUrl]
  );

  const mappedSilentCheck = useMemo<ShadowSpeakStageSilentCheck | undefined>(() => {
    if (!silentCheck) return undefined;
    return {
      questionNl: silentCheck.questionNl,
      options: silentCheck.options.map((opt) => ({
        id: opt.id,
        label: opt.labelNl,
        isCorrect: opt.isCorrect,
      })),
    };
  }, [silentCheck]);

  const renderStimulusHeader = (ctx: ShadowHeaderContext) => {
    if (ctx.hasRecording) {
      return (
        <View
          testID="script-speak-compact-header"
          style={[
            styles.compactHeader,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.sertoCompact, { color: theme.primaryText }]}>
            {padSertoText(prompt.sertoMain)}
          </Text>
          <View style={styles.compactMeta}>
            <Text style={[styles.compactTitle, { color: theme.textPrimary }]}>
              {prompt.audioSourceLabelNl}
            </Text>
            <Text style={[styles.compactSound, { color: theme.textSecondary }]}>
              Klank: {prompt.soundDisplay} ({prompt.articulationZoneNl})
            </Text>
          </View>
        </View>
      );
    }

    const showAnchorWord = prompt.audioSourceKind === "anchor_word" && Boolean(prompt.anchorWord);

    return (
      <View
        style={[
          styles.heroCard,
          { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
        ]}
      >
        <View style={[styles.zonePill, { backgroundColor: theme.primarySoft }]}>
          <Text style={[styles.zonePillText, { color: theme.primaryText }]}>
            {prompt.articulationZoneNl}
          </Text>
        </View>

        <Pressable
          onPress={ctx.playNativeNormal}
          accessibilityRole="button"
          accessibilityLabel="Tik op het teken om te luisteren"
          style={({ pressed }) => [styles.glyphTapRow, { opacity: pressed ? 0.78 : 1 }]}
        >
          <Text style={[styles.sertoHero, { color: theme.primaryText }]}>
            {padSertoText(prompt.sertoMain)}
          </Text>
          <View style={styles.soundCol}>
            <Text style={[styles.soundKicker, { color: theme.textMuted }]}>KLANK</Text>
            <Text style={[styles.soundValue, { color: theme.textPrimary }]}>
              {prompt.soundDisplay}
            </Text>
          </View>
        </Pressable>

        <Text style={[styles.instructionNl, { color: theme.textPrimary }]}>
          {prompt.audioSourceLabelNl}
        </Text>

        {showAnchorWord && prompt.anchorWord && (
          <View style={styles.anchorWrap}>
            <DualScriptText
              serto={prompt.anchorWord.serto}
              latin={prompt.anchorWord.latin}
              variant="lg"
              align="center"
            />
            {prompt.anchorWord.translationNl ? (
              <Text style={[styles.anchorTrans, { color: theme.textSecondary }]}>
                ({prompt.anchorWord.translationNl})
              </Text>
            ) : null}
          </View>
        )}

        {prompt.phoneticMirrorNl && (
          <Text style={[styles.mirrorText, { color: theme.textSecondary }]} numberOfLines={2}>
            {prompt.phoneticMirrorNl}
          </Text>
        )}

        {prompt.dutchContrastWarningNl && (
          <View
            style={[
              styles.warningBox,
              { backgroundColor: theme.goldSoft, borderColor: theme.saffronIndicator },
            ]}
          >
            <Text style={[styles.warningText, { color: theme.textPrimary }]}>
              {prompt.dutchContrastWarningNl}
            </Text>
          </View>
        )}
      </View>
    );
  };

  const renderQuietHeader = ({ hasSilentCheck, isCheckAnswered }: ShadowSpeakStageQuietContext) => (
    <View style={styles.quietTopRow}>
      <Text style={[styles.sertoCompact, { color: theme.primaryText }]}>
        {padSertoText(prompt.sertoMain)}
      </Text>
      <View style={styles.compactMeta}>
        <Text style={[styles.compactTitle, { color: theme.textPrimary }]}>
          {!hasSilentCheck || isCheckAnswered ? prompt.letterNameNl : "Stille klankcheck"}
        </Text>
        <Text style={[styles.compactSound, { color: theme.textSecondary }]}>
          {!hasSilentCheck || isCheckAnswered
            ? `Zone: ${prompt.articulationZoneNl}`
            : "Kies de juiste klank hieronder"}
        </Text>
      </View>
    </View>
  );

  return (
    <ShadowSpeakStage
      prompt={shadowPrompt}
      silentMode={silentMode}
      silentCheck={mappedSilentCheck}
      spokenCountThisRun={spokenCountThisRun}
      momentumUnitSingularNl="klank"
      momentumUnitPluralNl="klanken"
      kickerLabelNl="UITSPRAAK"
      kickerDividerTestID="script-speak-kicker-divider"
      kinestheticCheckNl={prompt.kinestheticCheckNl}
      renderStimulusHeader={renderStimulusHeader}
      renderQuietHeader={renderQuietHeader}
      quietFallbackBody={
        <Text style={[styles.quietBody, { color: theme.textSecondary }]}>
          {prompt.kinestheticCheckNl}
        </Text>
      }
      onComplete={(outcome) => onComplete({ itemId: prompt.targetItemId, outcome })}
      onMuteSpeakingSession={onMuteSpeakingSession}
      onUnmuteSpeakingSession={onUnmuteSpeakingSession}
    />
  );
};

const styles = StyleSheet.create({
  heroCard: {
    width: "100%",
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 18,
    paddingHorizontal: 18,
    alignItems: "center",
    gap: 10,
  },
  zonePill: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  zonePillText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11 },
  glyphTapRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
  },
  sertoHero: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 60,
    lineHeight: 88,
    paddingHorizontal: 12,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  soundCol: { alignItems: "center" },
  soundKicker: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 10, letterSpacing: 0.9 },
  soundValue: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 24, marginTop: 2 },
  instructionNl: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 16, textAlign: "center" },
  anchorWrap: { alignItems: "center", gap: 2, marginTop: 2 },
  anchorTrans: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13 },
  mirrorText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
  warningBox: {
    width: "100%",
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  warningText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
  },
  compactHeader: {
    width: "100%",
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  sertoCompact: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 34,
    lineHeight: 50,
    paddingHorizontal: 8,
    includeFontPadding: true,
    writingDirection: "rtl",
    flexShrink: 0,
  },
  compactMeta: { flex: 1, minWidth: 0, gap: 2 },
  compactTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15, flexShrink: 1 },
  compactSound: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13, flexShrink: 1 },
  quietTopRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  quietBody: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 14, lineHeight: 20 },
});
