import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Check, VolumeX } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { ShadowRecorderControl } from "../../../components/exercises/ShadowRecorderControl";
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
 * Formative Phase 1 pronunciation stage pairing a two-tier sound card
 * (sound + anchor word first, letter name secondary) with the shared
 * ShadowRecorderControl and an in-place quiet fallback for silent environments.
 */
export const ScriptSpeakStage: React.FC<ScriptSpeakStageProps> = ({
  prompt,
  silentMode,
  onComplete,
  onMuteSpeakingSession,
}) => {
  const theme = useSuryoyeTheme();
  const [quietFallback, setQuietFallback] = useState(silentMode);

  useEffect(() => {
    setQuietFallback(silentMode);
  }, [prompt.id, silentMode]);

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
    setQuietFallback(true);
    onMuteSpeakingSession();
  };

  return (
    <View style={styles.stage}>
      <View style={[styles.badge, { backgroundColor: theme.primarySoft }]}>
        <Text style={[styles.badgeText, { color: theme.primary }]}>
          UITSPRAAK OEFENEN (GEEN TOETSSCORE)
        </Text>
      </View>

      <View
        style={[
          styles.heroCard,
          { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
        ]}
      >
        <View style={styles.symbolRow}>
          <Text style={[styles.sertoHero, { color: theme.primary }]}>
            {padSertoText(prompt.sertoMain)}
          </Text>
          <View
            style={[
              styles.soundPill,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.soundLabel, { color: theme.textMuted }]}>KLANK</Text>
            <Text style={[styles.soundValue, { color: theme.textPrimary }]}>
              {prompt.soundDisplay}
            </Text>
          </View>
        </View>

        <Text style={[styles.instructionNl, { color: theme.textPrimary }]}>
          {prompt.audioSourceLabelNl}
        </Text>

        {prompt.anchorWord && (
          <View
            style={[
              styles.anchorBox,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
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
          <Text style={[styles.mirrorText, { color: theme.textSecondary }]}>
            {prompt.phoneticMirrorNl}
          </Text>
        )}

        <Text style={[styles.secondaryName, { color: theme.textMuted }]}>
          Naam: {prompt.letterNameNl}
        </Text>
      </View>

      {quietFallback ? (
        <View
          style={[
            styles.quietCard,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <View style={styles.quietHeader}>
            <VolumeX size={16} color={theme.textSecondary} />
            <Text style={[styles.quietTitle, { color: theme.textPrimary }]}>Stille klankcheck</Text>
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
          prompt={shadowPrompt}
          autoPlayNative={!silentMode}
          showSlowOption
          showPrePermissionCard
          kinestheticCheckNl={prompt.kinestheticCheckNl}
          doneLabelNl="Klinkt goed (+5 XP)"
          listenOnlyLabelNl="Alleen beluisteren en doorgaan"
          cantSpeakLabelNl="Ik kan nu niet spreken"
          onComplete={() => onComplete(5)}
          onListenOnlyContinue={() => onComplete(0)}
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
    gap: 14,
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  badgeText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  heroCard: {
    width: "100%",
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 18,
    paddingHorizontal: 16,
    alignItems: "center",
    gap: 8,
  },
  symbolRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  sertoHero: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 58,
    lineHeight: 86,
    paddingHorizontal: 12,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  soundPill: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: "center",
    minWidth: 74,
  },
  soundLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 9,
    letterSpacing: 0.9,
  },
  soundValue: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 20,
    marginTop: 2,
  },
  instructionNl: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
    textAlign: "center",
  },
  anchorBox: {
    width: "100%",
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: "center",
    gap: 2,
  },
  anchorTrans: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
  },
  mirrorText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
  secondaryName: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
  },
  quietCard: {
    width: "100%",
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  quietHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  quietTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
  },
  quietBody: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 19,
  },
  quietDoneBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    paddingVertical: 13,
    marginTop: 4,
  },
  quietDoneText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
    color: "#FFFFFF",
  },
});
