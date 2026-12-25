import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Check, CheckCircle2, Mic, Volume2, VolumeX, XCircle } from "lucide-react-native";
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
import { SilentSoundCheck } from "../engine/scriptSpeakingSelector";

export type SpeakStepOutcome = "confident" | "needs_practice" | "deferred";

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
 * Calm pronunciation stage with articulation-zone badge, Dutch L1 contrast warning,
 * A/B comparison with honest self-evaluation, and an active silent-mode sound check.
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
  const [localMutedPromptId, setLocalMutedPromptId] = useState<string | null>(null);
  const [prevSilentMode, setPrevSilentMode] = useState(silentMode);
  const [selectedCheckId, setSelectedCheckId] = useState<string | null>(null);

  if (prevSilentMode !== silentMode) {
    setPrevSilentMode(silentMode);
    if (!silentMode && localMutedPromptId !== null) {
      setLocalMutedPromptId(null);
    }
  }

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
    setSelectedCheckId(null);
    onMuteSpeakingSession();
  };

  const handleCanSpeakAgain = () => {
    Haptics.selectionAsync();
    setLocalMutedPromptId(null);
    setSelectedCheckId(null);
    onUnmuteSpeakingSession?.();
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
          <Text style={[styles.sertoCompact, { color: theme.primaryText }]}>
            {padSertoText(prompt.sertoMain)}
          </Text>
          <View style={styles.compactMeta}>
            <Text style={[styles.compactTitle, { color: theme.textPrimary }]} numberOfLines={1}>
              {prompt.audioSourceLabelNl}
            </Text>
            <Text style={[styles.compactSound, { color: theme.textSecondary }]}>
              Klank: {prompt.soundDisplay} ({prompt.articulationZoneNl})
            </Text>
          </View>
          <Volume2 size={18} color={theme.primaryText} />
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

  return (
    <View style={styles.stage}>
      <View style={styles.kickerRow}>
        <Text style={[styles.kicker, { color: theme.primaryText }]}>UITSPRAAK</Text>
        {spokenCountThisRun > 0 && (
          <>
            <View
              testID="script-speak-kicker-divider"
              accessibilityElementsHidden
              importantForAccessibility="no"
              style={[styles.kickerDivider, { backgroundColor: theme.border }]}
            />
            <Text style={[styles.momentumText, { color: theme.textSecondary }]}>
              {spokenCountThisRun} {spokenCountThisRun === 1 ? "klank" : "klanken"} hardop
            </Text>
          </>
        )}
      </View>

      {quietFallback ? (
        <View
          style={[
            styles.quietCard,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <View style={styles.quietTopRow}>
            <Text style={[styles.sertoCompact, { color: theme.primaryText }]}>
              {padSertoText(prompt.sertoMain)}
            </Text>
            <View style={styles.compactMeta}>
              <Text style={[styles.compactTitle, { color: theme.textPrimary }]}>
                {!silentCheck || selectedCheckId !== null
                  ? prompt.letterNameNl
                  : "Stille klankcheck"}
              </Text>
              <Text style={[styles.compactSound, { color: theme.textSecondary }]}>
                {!silentCheck || selectedCheckId !== null
                  ? `Zone: ${prompt.articulationZoneNl}`
                  : "Kies de juiste klank hieronder"}
              </Text>
            </View>
            <VolumeX size={18} color={theme.textMuted} />
          </View>

          {silentCheck ? (
            <View style={styles.checkWrap}>
              <Text style={[styles.checkQuestion, { color: theme.textPrimary }]}>
                {silentCheck.questionNl}
              </Text>
              <View style={styles.checkOptions}>
                {silentCheck.options.map((opt) => {
                  const isPicked = selectedCheckId === opt.id;
                  const showOutcome = selectedCheckId !== null;
                  const isRightHighlight = showOutcome && opt.isCorrect;
                  const isWrongHighlight = showOutcome && isPicked && !opt.isCorrect;
                  return (
                    <Pressable
                      key={opt.id}
                      disabled={showOutcome}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setSelectedCheckId(opt.id);
                      }}
                      accessibilityRole="button"
                      style={[
                        styles.checkOpt,
                        {
                          backgroundColor: isRightHighlight
                            ? theme.oliveSoft
                            : isWrongHighlight
                              ? theme.primarySoft
                              : theme.surface,
                          borderColor: isRightHighlight
                            ? theme.olive
                            : isWrongHighlight
                              ? theme.error
                              : theme.border,
                        },
                      ]}
                    >
                      <Text style={[styles.checkOptText, { color: theme.textPrimary }]}>
                        {opt.labelNl}
                      </Text>
                      {isRightHighlight && <CheckCircle2 size={16} color={theme.oliveText} />}
                      {isWrongHighlight && <XCircle size={16} color={theme.errorText} />}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : (
            <Text style={[styles.quietBody, { color: theme.textSecondary }]}>
              {prompt.kinestheticCheckNl}
            </Text>
          )}

          <Text style={[styles.deferredNote, { color: theme.textMuted }]}>
            Bewaard voor later om hardop te proberen (0 spreek-XP)
          </Text>

          <Pressable
            disabled={Boolean(silentCheck && selectedCheckId === null)}
            onPress={() => {
              Haptics.selectionAsync();
              onComplete({ itemId: prompt.targetItemId, outcome: "deferred" });
            }}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.quietDoneBtn,
              {
                backgroundColor:
                  silentCheck && selectedCheckId === null ? theme.surfaceElevated : theme.primary,
                borderWidth: silentCheck && selectedCheckId === null ? 1 : 0,
                borderColor: theme.border,
                opacity: pressed ? 0.86 : 1,
              },
            ]}
          >
            <Check
              size={17}
              color={silentCheck && selectedCheckId === null ? theme.textSecondary : "#FFFFFF"}
              strokeWidth={2.8}
            />
            <Text
              style={[
                styles.quietDoneText,
                {
                  color: silentCheck && selectedCheckId === null ? theme.textSecondary : "#FFFFFF",
                },
              ]}
            >
              Bewaar voor later
            </Text>
          </Pressable>

          <Pressable
            onPress={handleCanSpeakAgain}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Ik kan weer spreken, oefen hardop"
            style={({ pressed }) => [
              styles.canSpeakBtn,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Mic size={15} color={theme.primaryText} />
            <Text style={[styles.canSpeakText, { color: theme.primaryText }]}>
              Ik kan weer spreken
            </Text>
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
          encouragementHintNl="Het hoeft niet perfect. Zachtjes proberen helpt ook."
          doneLabelNl="Klinkt goed"
          needsPracticeLabelNl="Bewaar voor later"
          cantSpeakLabelNl="Kan nu niet spreken"
          renderHeader={renderStimulusHeader}
          onNeedsPractice={() =>
            onComplete({ itemId: prompt.targetItemId, outcome: "needs_practice" })
          }
          onComplete={() => onComplete({ itemId: prompt.targetItemId, outcome: "confident" })}
          onCantSpeakNow={handleCantSpeakNow}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  stage: { width: "100%", alignItems: "center", gap: 10 },
  kickerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  kicker: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11, letterSpacing: 1.1 },
  kickerDivider: { width: 1, height: 12 },
  momentumText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12 },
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
  compactMeta: { flex: 1, gap: 2 },
  compactTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15 },
  compactSound: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13 },
  quietCard: { width: "100%", borderRadius: 18, borderWidth: 1, padding: 18, gap: 12 },
  quietTopRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  quietBody: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 14, lineHeight: 20 },
  checkWrap: { gap: 8 },
  checkQuestion: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14 },
  checkOptions: { gap: 8 },
  checkOpt: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  checkOptText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14 },
  deferredNote: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12, textAlign: "center" },
  quietDoneBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    paddingVertical: 14,
  },
  quietDoneText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14, color: "#FFFFFF" },
  canSpeakBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  canSpeakText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
});
