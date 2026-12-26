import React, { useEffect } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { Gauge, Mic, ShieldCheck, Volume2, VolumeX } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../theme/colors";
import { OpenSettingsButton } from "../suryoye-ui/OpenSettingsButton";
import { SuryoyeButton } from "../suryoye-ui/SuryoyeButton";
import { preventOrphanWrap, SURAYT_FONTS } from "../../theme/typography";
import { PlaybackPhase, useShadowRecorder } from "../../features/quiz/hooks/useShadowRecorder";
import { ShadowPrompt } from "../../features/quiz/model/shadowPrompt";
import { ShadowComparePanel } from "./ShadowComparePanel";
import { ShadowWebFallback } from "./ShadowWebFallback";

export interface ShadowHeaderContext {
  hasRecording: boolean;
  isRecording: boolean;
  playbackPhase: PlaybackPhase;
  playNativeNormal: () => void;
}

export const DEFAULT_ENCOURAGEMENT_HINT_NL = "Het hoeft niet perfect. Zachtjes proberen helpt ook.";

export interface ShadowRecorderControlProps {
  prompt: ShadowPrompt;
  autoPlayNative?: boolean;
  showSlowOption?: boolean;
  showPrePermissionCard?: boolean;
  kinestheticCheckNl?: string | null;
  encouragementHintNl?: string | null;
  doneLabelNl?: string;
  needsPracticeLabelNl?: string;
  cantSpeakLabelNl?: string;
  renderHeader?: (ctx: ShadowHeaderContext) => React.ReactNode;
  onComplete: () => void;
  onNeedsPractice?: () => void;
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
  encouragementHintNl = DEFAULT_ENCOURAGEMENT_HINT_NL,
  doneLabelNl = "Klinkt goed",
  needsPracticeLabelNl = "Bewaar voor later",
  cantSpeakLabelNl = "Kan nu niet spreken",
  renderHeader,
  onComplete,
  onNeedsPractice,
  onCantSpeakNow,
}) => {
  const theme = useSuryoyeTheme();
  const rec = useShadowRecorder(prompt, { autoPlayNative });

  const pulseScale = useSharedValue(1);
  const pulseOpacity = useSharedValue(0);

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
    return () => {
      cancelAnimation(pulseOpacity);
      cancelAnimation(pulseScale);
    };
  }, [rec.isRecording, pulseOpacity, pulseScale]);

  const pulseStyle = useAnimatedStyle(() => ({
    opacity: pulseOpacity.value,
    transform: [{ scale: pulseScale.value }],
  }));

  const isWeb = Platform.OS === "web";
  const hasRecording = !isWeb && Boolean(rec.recordedUri);
  const showSoftAsk = !isWeb && showPrePermissionCard && rec.permissionState === "unknown";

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
                backgroundColor:
                  rec.playbackPhase === "native" && rec.activeNativeRate !== 0.75
                    ? theme.primary
                    : theme.surface,
                borderColor:
                  rec.playbackPhase === "native" && rec.activeNativeRate !== 0.75
                    ? theme.primary
                    : theme.border,
              },
            ]}
          >
            <Volume2
              size={15}
              color={
                rec.playbackPhase === "native" && rec.activeNativeRate !== 0.75
                  ? theme.onPrimary
                  : theme.textPrimary
              }
            />
            <Text
              style={[
                styles.audioPillText,
                {
                  color:
                    rec.playbackPhase === "native" && rec.activeNativeRate !== 0.75
                      ? theme.onPrimary
                      : theme.textPrimary,
                },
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
                {
                  backgroundColor:
                    rec.playbackPhase === "native" && rec.activeNativeRate === 0.75
                      ? theme.primary
                      : theme.surface,
                  borderColor:
                    rec.playbackPhase === "native" && rec.activeNativeRate === 0.75
                      ? theme.primary
                      : theme.border,
                },
              ]}
            >
              <Gauge
                size={15}
                color={
                  rec.playbackPhase === "native" && rec.activeNativeRate === 0.75
                    ? theme.onPrimary
                    : theme.textSecondary
                }
              />
              <Text
                style={[
                  styles.audioPillText,
                  {
                    color:
                      rec.playbackPhase === "native" && rec.activeNativeRate === 0.75
                        ? theme.onPrimary
                        : theme.textSecondary,
                  },
                ]}
              >
                0.75x
              </Text>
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
            <ShieldCheck size={18} color={theme.oliveText} />
            <Text style={[styles.softAskTitle, { color: theme.textPrimary }]}>
              Opnames blijven op je telefoon
            </Text>
          </View>
          <Text style={[styles.softAskBody, { color: theme.textSecondary }]}>
            100% offline: je stem wordt nergens opgeslagen of verzonden.
          </Text>
          <SuryoyeButton
            label="Microfoon inschakelen"
            variant="primary"
            haptic="selection"
            onPress={rec.requestPermission}
            icon={<Mic size={16} color={theme.onPrimary} />}
            style={styles.softAskBtn}
            labelStyle={styles.softAskBtnLabel}
          />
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
              <Mic size={30} color={rec.isRecording ? theme.onError : theme.onPrimary} />
            </Pressable>
          </View>

          <Text
            android_hyphenationFrequency="none"
            textBreakStrategy="balanced"
            lineBreakStrategyIOS="push-out"
            style={[styles.holdCaption, { color: theme.textPrimary }]}
          >
            {preventOrphanWrap(
              rec.isRecording
                ? "Spreek nu in... laat los om te vergelijken"
                : "Houd ingedrukt om in te spreken"
            )}
          </Text>

          {!rec.isRecording && encouragementHintNl && (
            <Text
              android_hyphenationFrequency="none"
              textBreakStrategy="balanced"
              lineBreakStrategyIOS="push-out"
              style={[styles.encouragementText, { color: theme.textSecondary }]}
            >
              {preventOrphanWrap(encouragementHintNl)}
            </Text>
          )}

          {rec.hintText && (
            <Text style={[styles.hintText, { color: theme.terracottaText }]}>{rec.hintText}</Text>
          )}

          {rec.permissionState === "denied" && !rec.canAskAgain && (
            <OpenSettingsButton theme={theme} onPress={rec.openSettings} />
          )}
        </View>
      )}

      {/* Phase 2: Post-recording unified A/B bar + light 1-line tip + Retry/Done */}
      {hasRecording && rec.recordedUri && (
        <ShadowComparePanel
          playbackPhase={rec.playbackPhase}
          hasHeardOwnVoice={rec.hasHeardOwnVoice}
          kinestheticCheckNl={kinestheticCheckNl}
          doneLabelNl={doneLabelNl}
          needsPracticeLabelNl={needsPracticeLabelNl}
          onPlayNative={rec.playNativeNormal}
          onPlayUser={() => {
            if (rec.recordedUri) {
              rec.playUserRecording(rec.recordedUri);
            }
          }}
          onRetry={rec.resetRecording}
          onNeedsPractice={onNeedsPractice}
          onComplete={onComplete}
        />
      )}

      {/* Active Web fallback */}
      {isWeb && (
        <ShadowWebFallback
          key={prompt.id}
          kinestheticCheckNl={kinestheticCheckNl}
          doneLabelNl={doneLabelNl}
          onPlayNative={rec.playNativeNormal}
          onComplete={onComplete}
        />
      )}

      {/* Single quiet escape hatch shown ONLY before recording */}
      {!hasRecording && onCantSpeakNow && (
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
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
    flexWrap: "wrap",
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
    marginTop: 4,
  },
  softAskBtnLabel: { fontSize: 14 },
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
  encouragementText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
    marginTop: 5,
    paddingHorizontal: 14,
  },
  hintText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    marginTop: 8,
    textAlign: "center",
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
