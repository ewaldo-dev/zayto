import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Check, Volume2, VolumeX } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import {
  ShadowHeaderContext,
  ShadowRecorderControl,
} from "../../../components/exercises/ShadowRecorderControl";
import { DualScriptText } from "../../../components/typography/DualScriptText";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import {
  DEFAULT_LETTER_MIN_RECORD_MS,
  DEFAULT_LETTER_NATIVE_MS,
  DEFAULT_WORD_NATIVE_MS,
  ShadowPrompt,
} from "../../quiz/model/shadowPrompt";
import { ScriptSpeakPrompt } from "../engine/scriptPronunciationMeta";

interface ScriptSpeakStageProps {
  prompt: ScriptSpeakPrompt;
  silentMode: boolean;
  onComplete: (bonusXp: number) => void;
  onMuteSpeakingSession: () => void;
}

/**
 * Calm, two-phase Phase 1 pronunciation stage:
 * - Pre-recording: clean stimulus card with tap-to-listen glyph and 1-to-1 audio/text match.
 * - Post-recording: collapses to a compact 1-line header so A/B comparison and Done stay airy.
 */
export const ScriptSpeakStage: React.FC<ScriptSpeakStageProps> = ({
  prompt,
  silentMode,
  onComplete,
  onMuteSpeakingSession,
}) => {
  const theme = useSuryoyeTheme();
  const [localMutedPromptId, setLocalMutedPromptId] = useState<string | null>(null);
  const quietFallback = silentMode || localMutedPromptId === prompt.id;

  const shadowPrompt = useMemo<ShadowPrompt>(
    () => ({
      id: prompt.id,
      audioUrl: prompt.audioUrl,
      audioAltUrl: prompt.audioAltUrl,
      minRecordMs: DEFAULT_LETTER_MIN_RECORD_MS,
      nativePlaybackMs:
        prompt.audioSourceKind === "letter_name"
          ? DEFAULT_LETTER_NATIVE_MS
          : DEFAULT_WORD_NATIVE_MS,
    }),
    [prompt.id, prompt.audioUrl, prompt.audioAltUrl, prompt.audioSourceKind]
  );

  const handleCantSpeakNow = () => {
    setLocalMutedPromptId(prompt.id);
    onMuteSpeakingSession();
  };

  const renderStimulusHeader = (ctx: ShadowHeaderContext) => {
    if (ctx.hasRecording) {
      return (
        <Pressable
          onPress={ctx.playNativeNormal}
          accessibilityRole="button"
          accessibilityLabel="Speel voorbeeld uitspraak opnieuw af"
          style={[
            styles.compactHeader,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.sertoCompact, { color: theme.primary }]}>
            {padSertoText(prompt.sertoMain)}
          </Text>
          <View style={styles.compactMeta}>
            <Text style={[styles.compactTitle, { color: theme.textPrimary }]} numberOfLines={1}>
              {prompt.audioSourceLabelNl}
            </Text>
            <Text style={[styles.compactSound, { color: theme.textSecondary }]}>
              Klank: {prompt.soundDisplay}
            </Text>
          </View>
          <Volume2 size={18} color={theme.primary} />
        </Pressable>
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
        <Pressable
          onPress={ctx.playNativeNormal}
          accessibilityRole="button"
          accessibilityLabel="Tik op het teken om te luisteren"
          style={({ pressed }) => [styles.glyphTapRow, { opacity: pressed ? 0.78 : 1 }]}
        >
          <Text style={[styles.sertoHero, { color: theme.primary }]}>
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
      </View>
    );
  };

  return (
    <View style={styles.stage}>
      <Text style={[styles.kicker, { color: theme.primary }]}>UITSPRAAK</Text>

      {quietFallback ? (
        <View
          style={[
            styles.quietCard,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <View style={styles.quietTopRow}>
            <Text style={[styles.sertoCompact, { color: theme.primary }]}>
              {padSertoText(prompt.sertoMain)}
            </Text>
            <View style={styles.compactMeta}>
              <Text style={[styles.compactTitle, { color: theme.textPrimary }]}>
                {prompt.audioSourceLabelNl}
              </Text>
              <Text style={[styles.compactSound, { color: theme.textSecondary }]}>
                Klank: {prompt.soundDisplay}
              </Text>
            </View>
            <VolumeX size={18} color={theme.textMuted} />
          </View>

          <Text style={[styles.quietBody, { color: theme.textSecondary }]}>
            {prompt.kinestheticCheckNl}
          </Text>

          <Pressable
            onPress={() => {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              onComplete(5);
            }}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.quietDoneBtn,
              { backgroundColor: theme.olive, opacity: pressed ? 0.86 : 1 },
            ]}
          >
            <Check size={17} color="#FFFFFF" strokeWidth={2.8} />
            <Text style={styles.quietDoneText}>Gelezen en begrepen (+5 XP)</Text>
          </Pressable>
        </View>
      ) : (
        <ShadowRecorderControl
          key={shadowPrompt.id}
          prompt={shadowPrompt}
          autoPlayNative={!silentMode}
          showSlowOption
          showPrePermissionCard
          kinestheticCheckNl={prompt.kinestheticCheckNl}
          doneLabelNl="Klinkt goed (+5 XP)"
          cantSpeakLabelNl="Kan nu niet spreken"
          renderHeader={renderStimulusHeader}
          onComplete={() => onComplete(5)}
          onCantSpeakNow={handleCantSpeakNow}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  stage: {
    width: "100%",
    alignItems: "center",
    gap: 10,
  },
  kicker: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 1.1,
  },
  heroCard: {
    width: "100%",
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 20,
    paddingHorizontal: 18,
    alignItems: "center",
    gap: 10,
  },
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
  soundCol: {
    alignItems: "center",
  },
  soundKicker: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
    letterSpacing: 0.9,
  },
  soundValue: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 24,
    marginTop: 2,
  },
  instructionNl: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 16,
    textAlign: "center",
  },
  anchorWrap: {
    alignItems: "center",
    gap: 2,
    marginTop: 2,
  },
  anchorTrans: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
  },
  mirrorText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
  compactHeader: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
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
  },
  compactMeta: {
    flex: 1,
    gap: 2,
  },
  compactTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
  },
  compactSound: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
  },
  quietCard: {
    width: "100%",
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  quietTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  quietBody: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 20,
  },
  quietDoneBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    paddingVertical: 14,
  },
  quietDoneText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
    color: "#FFFFFF",
  },
});
