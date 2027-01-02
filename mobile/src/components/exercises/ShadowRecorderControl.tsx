import React, { useEffect } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { Mic, ShieldCheck, VolumeX } from "lucide-react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { NoticeBox, OpenSettingsButton, SuryoyeButton } from "@suryoye-ui";
import { AudioPlaybackControls } from "../audio/AudioPlaybackControls";
import { preventOrphanWrap, SURAYT_FONTS } from "../../theme/typography";
import { PlaybackPhase, useShadowRecorder } from "../../features/quiz/hooks/useShadowRecorder";
import { ShadowPrompt } from "../../features/quiz/model/shadowPrompt";
import { ShadowComparePanel } from "./ShadowComparePanel";
import { ShadowWebFallback } from "./ShadowWebFallback";

const IDLE_FADE_OUT_MS = 120;
const IDLE_FADE_IN_MS = 160;
/** Covers the gap between releasing the mic and the compare panel, so controls do not flash. */
const IDLE_FADE_IN_DELAY_MS = 250;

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
 * While recording, everything but the mic fades out in place so the mic never moves.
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
  const hasNativeAudio = Boolean(prompt.audioUrl || prompt.audioAltUrl);
  const rec = useShadowRecorder(prompt, { autoPlayNative: autoPlayNative && hasNativeAudio });

  // A clip that still plays would keep the cue of the finished step silent.
  const handleComplete = () => {
    rec.stopPlayback();
    onComplete();
  };
  const handleNeedsPractice = () => {
    rec.stopPlayback();
    onNeedsPractice?.();
  };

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

  const reduceMotion = Boolean(useReducedMotion());
  const idleOpacity = useSharedValue(1);

  useEffect(() => {
    cancelAnimation(idleOpacity);
    const target = rec.isRecording ? 0 : 1;
    if (reduceMotion) {
      idleOpacity.value = target;
    } else if (rec.isRecording) {
      idleOpacity.value = withTiming(target, { duration: IDLE_FADE_OUT_MS });
    } else {
      idleOpacity.value = withDelay(
        IDLE_FADE_IN_DELAY_MS,
        withTiming(target, { duration: IDLE_FADE_IN_MS })
      );
    }
    return () => cancelAnimation(idleOpacity);
  }, [rec.isRecording, reduceMotion, idleOpacity]);

  const idleStyle = useAnimatedStyle(() => ({ opacity: idleOpacity.value }));
  // Stays mounted while recording: unmounting would shift the mic under the finger.
  const idleWrapperProps = {
    pointerEvents: rec.isRecording ? "none" : "auto",
    accessibilityElementsHidden: rec.isRecording,
    importantForAccessibility: rec.isRecording ? "no-hide-descendants" : "auto",
  } as const;

  const isNativeActive = rec.playbackPhase === "native";
  const activeNativeRate = rec.activeNativeRate === 0.75 ? 0.75 : 1;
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

      {/* Phase 1: Single symmetric Listen + 0.75x row (pre-recording or web, only with native audio) */}
      {!hasRecording && hasNativeAudio && (
        <Animated.View testID="shadow-listen-row" {...idleWrapperProps} style={idleStyle}>
          <AudioPlaybackControls
            size="compact"
            activeRate={isNativeActive ? activeNativeRate : null}
            onPlay={rec.playNativeNormal}
            onPlaySlow={showSlowOption ? rec.playNativeSlow : undefined}
            disabled={rec.isRecording}
          />
        </Animated.View>
      )}

      {/* Phase 1a: Just-in-Time privacy explanation before OS permission */}
      {showSoftAsk && !hasRecording && (
        <NoticeBox
          tone="info"
          title="Opnames blijven op je telefoon"
          icon={<ShieldCheck size={18} color={theme.oliveText} />}
          style={styles.softAskCard}
          action={
            <SuryoyeButton
              label="Microfoon inschakelen"
              variant="primary"
              haptic="selection"
              onPress={rec.requestPermission}
              icon={Mic}
              style={styles.softAskBtn}
            />
          }
        >
          100% offline: je stem wordt nergens opgeslagen of verzonden.
        </NoticeBox>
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

          <View style={styles.captionStage}>
            <Animated.View
              testID="shadow-idle-caption"
              {...idleWrapperProps}
              style={[styles.idleCaption, idleStyle]}
            >
              <Text
                android_hyphenationFrequency="none"
                textBreakStrategy="balanced"
                lineBreakStrategyIOS="push-out"
                style={[styles.holdCaption, { color: theme.textPrimary }]}
              >
                {preventOrphanWrap("Houd ingedrukt om in te spreken")}
              </Text>

              {encouragementHintNl && (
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
                <Text style={[styles.hintText, { color: theme.terracottaText }]}>
                  {rec.hintText}
                </Text>
              )}
            </Animated.View>

            {rec.isRecording && (
              <View
                testID="shadow-recording-caption"
                pointerEvents="none"
                style={styles.recordingCaption}
              >
                <Text
                  android_hyphenationFrequency="none"
                  textBreakStrategy="balanced"
                  lineBreakStrategyIOS="push-out"
                  style={[styles.holdCaption, { color: theme.textPrimary }]}
                >
                  {preventOrphanWrap("Spreek nu in... laat los om te vergelijken")}
                </Text>
              </View>
            )}
          </View>

          {rec.permissionState === "denied" && !rec.canAskAgain && (
            <View style={{ marginTop: 12 }}>
              <OpenSettingsButton onPress={rec.openSettings} />
            </View>
          )}
        </View>
      )}

      {/* Phase 2: Post-recording unified A/B bar + light 1-line tip + Retry/Done */}
      {hasRecording && rec.recordedUri && (
        <ShadowComparePanel
          playbackPhase={rec.playbackPhase}
          hasHeardOwnVoice={rec.hasHeardOwnVoice}
          hasNativeAudio={hasNativeAudio}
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
          onNeedsPractice={onNeedsPractice && handleNeedsPractice}
          onComplete={handleComplete}
        />
      )}

      {/* Active Web fallback */}
      {isWeb && (
        <ShadowWebFallback
          key={prompt.id}
          hasNativeAudio={hasNativeAudio}
          kinestheticCheckNl={kinestheticCheckNl}
          doneLabelNl={doneLabelNl}
          onPlayNative={rec.playNativeNormal}
          onComplete={handleComplete}
        />
      )}

      {/* Single quiet escape hatch shown ONLY before recording */}
      {!hasRecording && onCantSpeakNow && (
        <Animated.View testID="shadow-cant-speak" {...idleWrapperProps} style={idleStyle}>
          <SuryoyeButton
            label={cantSpeakLabelNl}
            variant="ghost"
            size="sm"
            haptic="selection"
            disabled={rec.isRecording}
            onPress={onCantSpeakNow}
            icon={VolumeX}
          />
        </Animated.View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { width: "100%", alignItems: "center", gap: 16 },
  softAskCard: {
    width: "100%",
  },
  softAskBtn: {
    width: "100%",
    marginTop: 4,
  },
  recordStage: { width: "100%", alignItems: "center", paddingTop: 4 },
  captionStage: { width: "100%" },
  idleCaption: { alignItems: "center" },
  // Out of the layout flow and never clipped: large fonts may need more lines than the idle text.
  recordingCaption: { position: "absolute", top: 0, left: 0, right: 0, alignItems: "center" },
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
});
