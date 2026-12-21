import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Check, CheckCircle2, Mic, VolumeX, XCircle } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { WordRow } from "../../db/schema";
import { LessonOption } from "../../engine/lessonSession";
import { extractWordPhoneticTipNl, SpeakingCompletionOutcome } from "../../engine/speakingEngine";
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
  silentOptions?: readonly LessonOption[];
  spokenCountThisRun?: number;
  silentMode?: boolean;
  onComplete: (outcome: SpeakingCompletionOutcome) => void;
  onMuteSpeakingSession?: () => void;
  onUnmuteSpeakingSession?: () => void;
}

/**
 * Vocabulary pronunciation shadowing step sharing the same warm FLSA-friendly
 * evaluation, phonetic tip bridge, and active silent-check pattern as alphabet speaking.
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
  const [localMuted, setLocalMuted] = useState(false);
  const [prevSilentMode, setPrevSilentMode] = useState(silentMode);
  const [selectedOptId, setSelectedOptId] = useState<string | null>(null);

  if (prevSilentMode !== silentMode) {
    setPrevSilentMode(silentMode);
    if (!silentMode && localMuted) {
      setLocalMuted(false);
    }
  }

  const quietFallback = silentMode || localMuted;

  const handleCanSpeakAgain = () => {
    Haptics.selectionAsync();
    setLocalMuted(false);
    setSelectedOptId(null);
    onUnmuteSpeakingSession?.();
  };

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

  const phoneticTipNl = useMemo(() => extractWordPhoneticTipNl(word.suraytLat), [word.suraytLat]);

  const hasSilentQuiz = silentOptions.length >= 2;

  return (
    <View style={styles.wrapper}>
      {spokenCountThisRun > 0 && (
        <View style={[styles.momentumPill, { backgroundColor: theme.oliveSoft }]}>
          <Text style={[styles.momentumText, { color: theme.oliveText }]}>
            {spokenCountThisRun} {spokenCountThisRun === 1 ? "woord" : "woorden"} hardop
          </Text>
        </View>
      )}

      {quietFallback ? (
        <View
          style={[
            styles.quietCard,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <View style={styles.quietHeader}>
            <View style={styles.quietWordWrap}>
              <DualScriptText
                serto={word.suraytSerto}
                latin={word.suraytLat}
                variant="xl"
                align="left"
              />
            </View>
            <VolumeX size={18} color={theme.textMuted} />
          </View>

          {hasSilentQuiz ? (
            <View style={styles.checkWrap}>
              <Text style={[styles.checkQuestion, { color: theme.textPrimary }]}>
                Stille check: wat betekent dit woord?
              </Text>
              <View style={styles.checkOptions}>
                {silentOptions.map((opt) => {
                  const isPicked = selectedOptId === opt.wordId;
                  const showOutcome = selectedOptId !== null;
                  const isRightHighlight = showOutcome && opt.isCorrect;
                  const isWrongHighlight = showOutcome && isPicked && !opt.isCorrect;
                  return (
                    <Pressable
                      key={opt.wordId}
                      disabled={showOutcome}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setSelectedOptId(opt.wordId);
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
                        {opt.labelPrimary}
                      </Text>
                      {isRightHighlight && <CheckCircle2 size={16} color={theme.oliveText} />}
                      {isWrongHighlight && <XCircle size={16} color={theme.errorText} />}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : (
            <Text style={[styles.translationNl, { color: theme.textSecondary }]}>
              {word.translationNl}
            </Text>
          )}

          <Text style={[styles.deferredNote, { color: theme.textMuted }]}>
            Bewaard voor later om hardop te proberen (0 spreek-XP)
          </Text>

          <Pressable
            disabled={hasSilentQuiz && selectedOptId === null}
            onPress={() => {
              Haptics.selectionAsync();
              onComplete("deferred");
            }}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.quietDoneBtn,
              {
                backgroundColor:
                  hasSilentQuiz && selectedOptId === null ? theme.surfaceElevated : theme.primary,
                borderWidth: hasSilentQuiz && selectedOptId === null ? 1 : 0,
                borderColor: theme.border,
                opacity: pressed ? 0.86 : 1,
              },
            ]}
          >
            <Check
              size={17}
              color={hasSilentQuiz && selectedOptId === null ? theme.textSecondary : "#FFFFFF"}
              strokeWidth={2.8}
            />
            <Text
              style={[
                styles.quietDoneText,
                {
                  color: hasSilentQuiz && selectedOptId === null ? theme.textSecondary : "#FFFFFF",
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
        <>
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
            showPrePermissionCard
            kinestheticCheckNl={phoneticTipNl}
            encouragementHintNl="Het hoeft niet perfect. Zachtjes proberen helpt ook."
            doneLabelNl="Klinkt goed (+5 XP)"
            needsPracticeLabelNl="Bewaar (+3 XP)"
            cantSpeakLabelNl="Kan nu niet spreken"
            onNeedsPractice={() => onComplete("needs_practice")}
            onComplete={() => onComplete("confident")}
            onCantSpeakNow={() => {
              setLocalMuted(true);
              onMuteSpeakingSession?.();
            }}
          />
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    gap: 12,
    paddingVertical: 6,
  },
  momentumPill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  momentumText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 10 },
  wordCard: {
    width: "100%",
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 20,
    paddingHorizontal: 18,
    alignItems: "center",
  },
  translationNl: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    marginTop: 8,
    textAlign: "center",
  },
  quietCard: {
    width: "100%",
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  quietHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  quietWordWrap: { flex: 1 },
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
