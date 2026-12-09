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
  Gauge,
  Mic,
  RotateCcw,
  ShieldCheck,
  Volume2,
  VolumeX,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";
import { PlaybackPhase, useShadowRecorder } from "../../features/quiz/hooks/useShadowRecorder";
import { ShadowPrompt } from "../../features/quiz/model/shadowPrompt";

export interface ShadowHeaderContext {
  hasRecording: boolean;
  isRecording: boolean;
  playbackPhase: PlaybackPhase;
  playNativeNormal: () => void;
}

export interface ShadowRecorderControlProps {
  prompt: ShadowPrompt;
  autoPlayNative?: boolean;
  showSlowOption?: boolean;
  showPrePermissionCard?: boolean;
  kinestheticCheckNl?: string | null;
  doneLabelNl?: string;
  cantSpeakLabelNl?: string;
  renderHeader?: (ctx: ShadowHeaderContext) => React.ReactNode;
  onComplete: () => void;
  onCantSpeakNow?: () => void;
}

/**
 * Reusable two-phase offline shadowing control:
 * Phase 1 (Listen & Speak): single audio row, pulsing mic in thumb zone, 1 quiet escape hatch.
 * Phase 2 (Compare & Judge): unified A/B playback bar, light 1-line tip, Retry / Done buttons.
 */
export const ShadowRecorderControl: React.FC<ShadowRecorderControlProps> = ({
  prompt,
  autoPlayNative = true,
  showSlowOption = true,
  showPrePermissionCard = false,
  kinestheticCheckNl = null,
  doneLabelNl = "Klinkt goed (+5 XP)",
  cantSpeakLabelNl = "Kan nu niet spreken",
  renderHeader,
  onComplete,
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
  const hasRecording = !isWeb && Boolean(rec.recordedUri);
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
      {renderHeader?.({
        hasRecording,
        isRecording: rec.isRecording,
        playbackPhase: rec.playbackPhase,
        playNativeNormal: rec.playNativeNormal,
      })}

      {/* Phase 1: Single symmetric Listen + 0.75x row (pre-recording or web) */}
      {!hasRecording && (
        <View style={styles.audioRow}>
          <Pressable
            onPress={rec.playNativeNormal}
            accessibilityRole="button"
            accessibilityLabel="Speel voorbeeld uitspraak af"
            style={[
              styles.audioPill,
              {
                backgroundColor: rec.playbackPhase === "native" ? theme.primary : theme.surface,
                borderColor: rec.playbackPhase === "native" ? theme.primary : theme.border,
              },
            ]}
          >
            <Volume2
              size={15}
              color={rec.playbackPhase === "native" ? "#FFFFFF" : theme.textPrimary}
            />
            <Text
              style={[
                styles.audioPillText,
                { color: rec.playbackPhase === "native" ? "#FFFFFF" : theme.textPrimary },
              ]}
            >
              Luister
            </Text>
          </Pressable>

          {showSlowOption && (
            <Pressable
              onPress={rec.playNativeSlow}
              accessibilityRole="button"
              accessibilityLabel="Speel langzaam af op 0.75 keer snelheid"
              style={[
                styles.audioPill,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Gauge size={15} color={theme.textSecondary} />
              <Text style={[styles.audioPillText, { color: theme.textSecondary }]}>0.75x</Text>
            </Pressable>
          )}
        </View>
      )}

      {/* Phase 1a: Just-in-Time privacy explanation before OS permission */}
      {showSoftAsk && !hasRecording && (
        <View
          style={[
            styles.softAskCard,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <View style={styles.softAskHeader}>
            <ShieldCheck size={18} color={theme.olive} />
            <Text style={[styles.softAskTitle, { color: theme.textPrimary }]}>
              Opnames blijven op je telefoon
            </Text>
          </View>
          <Text style={[styles.softAskBody, { color: theme.textSecondary }]}>
            100% offline: je stem wordt nergens opgeslagen of verzonden.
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

      {/* Phase 1b: Hold-to-record mic in thumb zone */}
      {!isWeb && !showSoftAsk && !hasRecording && (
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

      {/* Phase 2: Post-recording unified A/B bar + light 1-line tip + Retry/Done */}
      {hasRecording && rec.recordedUri && (
        <View style={styles.evalStage}>
          <View style={styles.abCompareRow}>
            <Pressable
              onPress={rec.playNativeNormal}
              accessibilityRole="button"
              accessibilityLabel="Speel alleen native uitspraak af"
              style={[
                styles.abPill,
                {
                  backgroundColor: rec.playbackPhase === "native" ? theme.primary : theme.surface,
                  borderColor: rec.playbackPhase === "native" ? theme.primary : theme.border,
                },
              ]}
            >
              <Volume2
                size={15}
                color={rec.playbackPhase === "native" ? "#FFFFFF" : theme.textPrimary}
              />
              <Text
                style={[
                  styles.audioPillText,
                  { color: rec.playbackPhase === "native" ? "#FFFFFF" : theme.textPrimary },
                ]}
              >
                1. Native
              </Text>
            </Pressable>

            <ArrowRight size={14} color={theme.textMuted} />

            <Pressable
              onPress={() => rec.playABComparison(rec.recordedUri!)}
              accessibilityRole="button"
              accessibilityLabel="Vergelijk native en jouw stem opnieuw"
              style={[
                styles.abPill,
                {
                  backgroundColor: rec.playbackPhase === "user" ? theme.olive : theme.oliveSoft,
                  borderColor: theme.olive,
                },
              ]}
            >
              <Mic size={15} color={rec.playbackPhase === "user" ? "#FFFFFF" : theme.olive} />
              <Text
                style={[
                  styles.audioPillText,
                  { color: rec.playbackPhase === "user" ? "#FFFFFF" : theme.olive },
                ]}
              >
                2. Jouw stem
              </Text>
            </Pressable>
          </View>

          <Text style={[styles.compareHint, { color: theme.textMuted }]}>
            Tik op Jouw stem om opnieuw te vergelijken
          </Text>

          {kinestheticCheckNl && (
            <Text style={[styles.tipLine, { color: theme.textSecondary }]}>
              {kinestheticCheckNl}
            </Text>
          )}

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

      {/* Active Web fallback */}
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
            <Text style={[styles.tipLine, { color: theme.textSecondary }]}>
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
                ? "Luister en spreek hardop na"
                : webStep === 1
                  ? "Luister opnieuw en vergelijk"
                  : doneLabelNl}
            </Text>
          </Pressable>
        </View>
      )}

      {/* Single quiet escape hatch shown ONLY before recording */}
      {!hasRecording && onCantSpeakNow && (
        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
            onCantSpeakNow();
          }}
          accessibilityRole="button"
          style={styles.quietLink}
        >
          <VolumeX size={14} color={theme.textMuted} />
          <Text style={[styles.quietLinkText, { color: theme.textMuted }]}>{cantSpeakLabelNl}</Text>
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { width: "100%", alignItems: "center", gap: 16 },
  audioRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  audioPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  audioPillText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  softAskCard: {
    width: "100%",
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 8,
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
  recordStage: { alignItems: "center", paddingTop: 4 },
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
  evalStage: { width: "100%", alignItems: "center", gap: 14, paddingTop: 4 },
  abCompareRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  abPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  compareHint: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    marginTop: -6,
  },
  tipLine: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    paddingHorizontal: 10,
  },
  evalButtonsRow: { flexDirection: "row", width: "100%", gap: 10, marginTop: 4 },
  retryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 14,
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
    paddingVertical: 14,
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
  webActionBtn: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  quietLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  quietLinkText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13 },
});
