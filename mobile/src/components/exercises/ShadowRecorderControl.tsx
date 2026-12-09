import React, { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import {
  ArrowRight,
  Check,
  Mic,
  RotateCcw,
  ShieldCheck,
  Turtle,
  Volume2,
  VolumeX,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";
import { useShadowRecorder } from "../../features/quiz/hooks/useShadowRecorder";
import { ShadowPrompt } from "../../features/quiz/model/shadowPrompt";

export interface ShadowRecorderControlProps {
  prompt: ShadowPrompt;
  autoPlayNative?: boolean;
  showSlowOption?: boolean;
  showPrePermissionCard?: boolean;
  kinestheticCheckNl?: string | null;
  doneLabelNl?: string;
  cantSpeakLabelNl?: string;
  listenOnlyLabelNl?: string;
  onComplete: () => void;
  onListenOnlyContinue?: () => void;
  onCantSpeakNow?: () => void;
}

/**
 * Reusable offline hold-to-record shadowing control with A/B playback,
 * 0.75x slow listening, just-in-time microphone consent, kinesthetic self-check,
 * and an active 3-step rhythm fallback for web.
 */
export const ShadowRecorderControl: React.FC<ShadowRecorderControlProps> = ({
  prompt,
  autoPlayNative = true,
  showSlowOption = true,
  showPrePermissionCard = false,
  kinestheticCheckNl = null,
  doneLabelNl = "Klinkt goed (+5 XP)",
  cantSpeakLabelNl = "Ik kan nu niet spreken",
  listenOnlyLabelNl,
  onComplete,
  onListenOnlyContinue,
  onCantSpeakNow,
}) => {
  const theme = useSuryoyeTheme();
  const rec = useShadowRecorder(prompt, { autoPlayNative });
  const [webStep, setWebStep] = useState<0 | 1 | 2>(0);

  const pulseScale = useSharedValue(1);
  const pulseOpacity = useSharedValue(0);

  useEffect(() => {
    setWebStep(0);
  }, [prompt.id]);

  useEffect(() => {
    if (rec.isRecording) {
      pulseOpacity.value = withTiming(0.35, { duration: 150 });
      pulseScale.value = withRepeat(
        withSequence(
          withTiming(1.38, { duration: 650, easing: Easing.out(Easing.quad) }),
          withTiming(1.02, { duration: 650, easing: Easing.in(Easing.quad) })
        ),
        -1,
        false
      );
    } else {
      pulseOpacity.value = withTiming(0, { duration: 150 });
      pulseScale.value = withTiming(1, { duration: 150 });
    }
  }, [rec.isRecording, pulseOpacity, pulseScale]);

  const pulseStyle = useAnimatedStyle(() => ({
    opacity: pulseOpacity.value,
    transform: [{ scale: pulseScale.value }],
  }));

  const isWeb = Platform.OS === "web";
  const showSoftAsk = !isWeb && showPrePermissionCard && rec.permissionState === "unknown";

  const handleWebAdvance = async () => {
    Haptics.selectionAsync();
    if (webStep === 0) {
      await rec.playNativeNormal();
      setWebStep(1);
      return;
    }
    if (webStep === 1) {
      await rec.playNativeNormal();
      setWebStep(2);
      return;
    }
    onComplete();
  };

  return (
    <View style={styles.container}>
      <View style={styles.abTimeline}>
        <Pressable
          onPress={rec.playNativeNormal}
          accessibilityRole="button"
          accessibilityLabel="Speel native uitspraak af"
          style={[
            styles.abPill,
            {
              backgroundColor: rec.playbackPhase === "native" ? theme.primary : theme.surface,
              borderColor: rec.playbackPhase === "native" ? theme.primary : theme.border,
            },
          ]}
        >
          <Volume2
            size={14}
            color={rec.playbackPhase === "native" ? "#FFFFFF" : theme.textSecondary}
          />
          <Text
            style={[
              styles.abPillText,
              {
                color: rec.playbackPhase === "native" ? "#FFFFFF" : theme.textPrimary,
              },
            ]}
          >
            1. Native
          </Text>
        </Pressable>

        {!isWeb && (
          <>
            <ArrowRight size={14} color={theme.textMuted} />

            <Pressable
              disabled={!rec.recordedUri}
              onPress={() => rec.recordedUri && rec.playABComparison(rec.recordedUri)}
              accessibilityRole="button"
              accessibilityLabel="Vergelijk native en jouw stem"
              style={[
                styles.abPill,
                {
                  backgroundColor:
                    rec.playbackPhase === "user"
                      ? theme.olive
                      : rec.recordedUri
                        ? theme.oliveSoft
                        : "transparent",
                  borderColor:
                    rec.playbackPhase === "user" || rec.recordedUri ? theme.olive : theme.border,
                  borderStyle: rec.recordedUri ? "solid" : "dashed",
                },
              ]}
            >
              <Mic
                size={14}
                color={
                  rec.playbackPhase === "user"
                    ? "#FFFFFF"
                    : rec.recordedUri
                      ? theme.olive
                      : theme.textMuted
                }
              />
              <Text
                style={[
                  styles.abPillText,
                  {
                    color:
                      rec.playbackPhase === "user"
                        ? "#FFFFFF"
                        : rec.recordedUri
                          ? theme.olive
                          : theme.textMuted,
                  },
                ]}
              >
                2. Jouw stem
              </Text>
            </Pressable>
          </>
        )}

        {showSlowOption && (
          <Pressable
            onPress={rec.playNativeSlow}
            accessibilityRole="button"
            accessibilityLabel="Speel langzaam af op 0.75 keer snelheid"
            style={[styles.abPill, { backgroundColor: theme.surface, borderColor: theme.border }]}
          >
            <Turtle size={14} color={theme.textSecondary} />
            <Text style={[styles.abPillText, { color: theme.textSecondary }]}>0.75x</Text>
          </Pressable>
        )}
      </View>

      {showSoftAsk && !rec.recordedUri && (
        <View
          style={[
            styles.softAskCard,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <View style={styles.softAskHeader}>
            <ShieldCheck size={18} color={theme.olive} />
            <Text style={[styles.softAskTitle, { color: theme.textPrimary }]}>
              Oefen op je eigen tempo (100% offline)
            </Text>
          </View>
          <Text style={[styles.softAskBody, { color: theme.textSecondary }]}>
            Je opname blijft privé op je telefoon en wordt nergens opgeslagen of verzonden.
          </Text>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              rec.requestPermission();
            }}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.softAskBtn,
              { backgroundColor: theme.primary, opacity: pressed ? 0.86 : 1 },
            ]}
          >
            <Mic size={16} color="#FFFFFF" />
            <Text style={styles.softAskBtnText}>Microfoon inschakelen</Text>
          </Pressable>
        </View>
      )}

      {!isWeb && !showSoftAsk && !rec.recordedUri && (
        <View style={styles.recordStage}>
          <View style={styles.micRingHolder}>
            <Animated.View
              pointerEvents="none"
              style={[styles.pulseRing, { backgroundColor: theme.error }, pulseStyle]}
            />
            <Pressable
              onPressIn={rec.handlePressIn}
              onPressOut={rec.handlePressOut}
              accessibilityRole="button"
              accessibilityLabel="Houd ingedrukt om in te spreken"
              style={({ pressed }) => [
                styles.holdMicBtn,
                {
                  backgroundColor: rec.isRecording ? theme.error : theme.primary,
                  transform: [{ scale: pressed ? 0.96 : 1 }],
                },
              ]}
            >
              <Mic size={30} color="#FFFFFF" />
            </Pressable>
          </View>

          <Text style={[styles.holdCaption, { color: theme.textPrimary }]}>
            {rec.isRecording
              ? "Spreek nu in... laat los om te vergelijken"
              : "Houd ingedrukt om in te spreken"}
          </Text>

          {rec.hintText && (
            <Text style={[styles.hintText, { color: theme.terracotta }]}>{rec.hintText}</Text>
          )}
        </View>
      )}

      {!isWeb && rec.recordedUri && (
        <View style={styles.evalStage}>
          {kinestheticCheckNl && (
            <View
              style={[
                styles.checkCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.checkLabel, { color: theme.primary }]}>ZELFCHECK</Text>
              <Text style={[styles.checkBody, { color: theme.textPrimary }]}>
                {kinestheticCheckNl}
              </Text>
            </View>
          )}

          <Pressable
            onPress={() => rec.playABComparison(rec.recordedUri!)}
            accessibilityRole="button"
            style={[
              styles.compareAgainBtn,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Volume2 size={16} color={theme.textPrimary} />
            <Text style={[styles.compareAgainText, { color: theme.textPrimary }]}>
              Vergelijk opnieuw (Native → Jij)
            </Text>
          </Pressable>

          <View style={styles.evalButtonsRow}>
            <Pressable
              onPress={rec.resetRecording}
              accessibilityRole="button"
              style={[
                styles.retryBtn,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                },
              ]}
            >
              <RotateCcw size={16} color={theme.textSecondary} />
              <Text style={[styles.retryText, { color: theme.textPrimary }]}>Nog eens</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                onComplete();
              }}
              accessibilityRole="button"
              style={[styles.doneBtn, { backgroundColor: theme.olive }]}
            >
              <Check size={17} color="#FFFFFF" strokeWidth={2.8} />
              <Text style={styles.doneText}>{doneLabelNl}</Text>
            </Pressable>
          </View>
        </View>
      )}

      {isWeb && (
        <View style={styles.evalStage}>
          <View style={styles.webStepsRow}>
            {["1. Luister", "2. Spreek na", "3. Vergelijk"].map((label, idx) => {
              const active = webStep === idx;
              const done = webStep > idx;
              return (
                <View
                  key={label}
                  style={[
                    styles.webStepPill,
                    {
                      backgroundColor: active
                        ? theme.primarySoft
                        : done
                          ? theme.oliveSoft
                          : theme.surface,
                      borderColor: active ? theme.primary : done ? theme.olive : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.webStepText,
                      {
                        color: active ? theme.primary : done ? theme.olive : theme.textSecondary,
                      },
                    ]}
                  >
                    {label}
                  </Text>
                </View>
              );
            })}
          </View>

          {kinestheticCheckNl && (
            <Text style={[styles.webCheckText, { color: theme.textSecondary }]}>
              {kinestheticCheckNl}
            </Text>
          )}

          <Pressable
            onPress={handleWebAdvance}
            accessibilityRole="button"
            style={[
              styles.webActionBtn,
              { backgroundColor: webStep === 2 ? theme.olive : theme.primary },
            ]}
          >
            {webStep === 2 ? (
              <Check size={17} color="#FFFFFF" strokeWidth={2.8} />
            ) : (
              <Volume2 size={17} color="#FFFFFF" />
            )}
            <Text style={styles.doneText}>
              {webStep === 0
                ? "Stap 1: Luister en spreek hardop na"
                : webStep === 1
                  ? "Stap 2: Luister opnieuw en vergelijk"
                  : doneLabelNl}
            </Text>
          </Pressable>
        </View>
      )}

      <View style={styles.secondaryActions}>
        {onListenOnlyContinue && listenOnlyLabelNl && (
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              onListenOnlyContinue();
            }}
            accessibilityRole="button"
            style={styles.secondaryBtn}
          >
            <Volume2 size={14} color={theme.textSecondary} />
            <Text style={[styles.secondaryBtnText, { color: theme.textSecondary }]}>
              {listenOnlyLabelNl}
            </Text>
          </Pressable>
        )}

        {onCantSpeakNow && (
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              onCantSpeakNow();
            }}
            accessibilityRole="button"
            style={styles.secondaryBtn}
          >
            <VolumeX size={14} color={theme.textMuted} />
            <Text style={[styles.secondaryBtnText, { color: theme.textMuted }]}>
              {cantSpeakLabelNl}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { width: "100%", alignItems: "center" },
  abTimeline: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 16,
  },
  abPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  abPillText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
  softAskCard: {
    width: "100%",
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 10,
    marginBottom: 8,
  },
  softAskHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  softAskTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14, flex: 1 },
  softAskBody: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13, lineHeight: 19 },
  softAskBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 12,
    paddingVertical: 12,
    marginTop: 4,
  },
  softAskBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14, color: "#FFFFFF" },
  recordStage: { alignItems: "center", paddingVertical: 8 },
  micRingHolder: {
    width: 112,
    height: 112,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  pulseRing: {
    position: "absolute",
    width: 82,
    height: 82,
    borderRadius: 41,
  },
  holdMicBtn: {
    width: 82,
    height: 82,
    borderRadius: 41,
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
  },
  holdCaption: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
    textAlign: "center",
  },
  hintText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    marginTop: 8,
    textAlign: "center",
  },
  evalStage: { width: "100%", alignItems: "center", gap: 10 },
  checkCard: {
    width: "100%",
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 3,
  },
  checkLabel: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 10, letterSpacing: 0.9 },
  checkBody: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13, lineHeight: 18 },
  compareAgainBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  compareAgainText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  evalButtonsRow: { flexDirection: "row", width: "100%", gap: 10 },
  retryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  retryText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14 },
  doneBtn: {
    flex: 1.35,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  doneText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14, color: "#FFFFFF" },
  webStepsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },
  webStepPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  webStepText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11 },
  webCheckText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
  },
  webActionBtn: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  secondaryActions: {
    marginTop: 14,
    alignItems: "center",
    gap: 6,
  },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  secondaryBtnText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13 },
});
