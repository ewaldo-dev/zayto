import React, { useEffect, useRef, useState } from "react";
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { ArrowRight, Bookmark, Check, Mic, RotateCcw, Volume2 } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../theme/colors";
import { preventOrphanWrap, SURAYT_FONTS } from "../../theme/typography";
import { PlaybackPhase } from "../../features/quiz/hooks/useShadowRecorder";
import { SuryoyeButton } from "../suryoye-ui/SuryoyeButton";

const RAIL_PADDING = 4;
const ARROW_SLOT_WIDTH = 20;
const THUMB_SLIDE_MS = 180;
const CTA_TAKEOVER_MS = 220;

interface ShadowComparePanelProps {
  playbackPhase: PlaybackPhase;
  hasHeardOwnVoice?: boolean;
  kinestheticCheckNl?: string | null;
  doneLabelNl: string;
  needsPracticeLabelNl?: string;
  onPlayNative: () => void;
  onPlayUser: () => void;
  onRetry: () => void;
  onNeedsPractice?: () => void;
  onComplete: () => void;
}

/**
 * Minimal post-recording A/B comparison instrument:
 * - Neutral unified segmented rail (Native -> Jouw stem) with sliding elevated thumb
 * - Single centered borderless Opnieuw opnemen link (omitted in reference mode)
 * - Honest self-evaluation gate: Klinkt goed unlocks once the learner's own clip finishes
 * - High-contrast borderless ghost secondary action
 */
export const ShadowComparePanel: React.FC<ShadowComparePanelProps> = ({
  playbackPhase,
  hasHeardOwnVoice = true,
  kinestheticCheckNl,
  doneLabelNl,
  needsPracticeLabelNl = "Bewaar voor later",
  onPlayNative,
  onPlayUser,
  onRetry,
  onNeedsPractice,
  onComplete,
}) => {
  const theme = useSuryoyeTheme();
  const reduceMotion = Boolean(useReducedMotion());
  const [railWidth, setRailWidth] = useState(0);

  const innerWidth = Math.max(0, railWidth - RAIL_PADDING * 2);
  const segmentWidth = Math.max(0, (innerWidth - ARROW_SLOT_WIDTH) / 2);

  const isNativeActive = playbackPhase === "native";
  const isUserActive = playbackPhase === "user";
  const isPlaying = isNativeActive || isUserActive;

  // Reference mode (!onNeedsPractice) uses doneLabelNl ("Klaar") as a neutral close action.
  const requiresOwnVoice = Boolean(onNeedsPractice);
  const isCompleteDisabled = requiresOwnVoice && !hasHeardOwnVoice;
  const isWaitingForManualUserPlay = isCompleteDisabled && playbackPhase === "idle";

  const thumbX = useSharedValue(0);
  const thumbOpacity = useSharedValue(isPlaying ? 1 : 0);
  const ctaScale = useSharedValue(1);
  const wasDisabledRef = useRef(isCompleteDisabled);
  const wasPlayingRef = useRef(isPlaying);

  useEffect(() => {
    const targetX = isUserActive ? segmentWidth + ARROW_SLOT_WIDTH : 0;
    const targetOpacity = isPlaying ? 1 : 0;
    const justStartedFromIdle = !wasPlayingRef.current && isPlaying;
    wasPlayingRef.current = isPlaying;

    if (reduceMotion) {
      if (isPlaying) {
        thumbX.value = targetX;
      }
      thumbOpacity.value = targetOpacity;
    } else {
      if (isPlaying) {
        if (justStartedFromIdle) {
          thumbX.value = targetX;
        } else {
          thumbX.value = withTiming(targetX, {
            duration: THUMB_SLIDE_MS,
            easing: Easing.out(Easing.cubic),
          });
        }
      }
      thumbOpacity.value = withTiming(targetOpacity, {
        duration: THUMB_SLIDE_MS,
        easing: Easing.out(Easing.quad),
      });
    }
  }, [isPlaying, isUserActive, reduceMotion, segmentWidth, thumbOpacity, thumbX]);

  useEffect(() => {
    if (wasDisabledRef.current && !isCompleteDisabled && !reduceMotion) {
      ctaScale.value = 0.985;
      ctaScale.value = withTiming(1, {
        duration: CTA_TAKEOVER_MS,
        easing: Easing.out(Easing.quad),
      });
    }
    wasDisabledRef.current = isCompleteDisabled;
  }, [ctaScale, isCompleteDisabled, reduceMotion]);

  useEffect(() => {
    return () => {
      cancelAnimation(thumbX);
      cancelAnimation(thumbOpacity);
      cancelAnimation(ctaScale);
    };
  }, [ctaScale, thumbOpacity, thumbX]);

  const thumbAnimatedStyle = useAnimatedStyle(() => ({
    opacity: thumbOpacity.value,
    transform: [{ translateX: thumbX.value }],
  }));

  const ctaAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: ctaScale.value }],
  }));

  const handleRailLayout = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    if (nextWidth > 0 && Math.abs(nextWidth - railWidth) > 0.5) {
      setRailWidth(nextWidth);
    }
  };

  const handlePlayNativePress = () => {
    triggerSelectionHaptic();
    onPlayNative();
  };

  const handlePlayUserPress = () => {
    triggerSelectionHaptic();
    onPlayUser();
  };

  const handleRetryPress = () => {
    triggerSelectionHaptic();
    onRetry();
  };

  const completeLabel = isWaitingForManualUserPlay ? "Luister eerst naar je stem" : doneLabelNl;
  const completeIcon = isWaitingForManualUserPlay ? (
    <Mic size={16} color={theme.textMuted} />
  ) : (
    <Check
      size={17}
      color={isCompleteDisabled ? theme.textMuted : theme.onOlive}
      strokeWidth={2.8}
    />
  );

  return (
    <View style={styles.evalStage}>
      <View
        style={[
          styles.compareGroup,
          !onNeedsPractice && styles.compareGroupCompactBottom,
          { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
        ]}
      >
        <View
          testID="shadow-segmented-rail"
          onLayout={handleRailLayout}
          style={[
            styles.segmentedRail,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Animated.View
            testID="shadow-rail-thumb"
            pointerEvents="none"
            style={[
              styles.railThumb,
              {
                width: segmentWidth,
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.borderStrong,
              },
              thumbAnimatedStyle,
            ]}
          />

          <Pressable
            testID="shadow-rail-native"
            onPress={handlePlayNativePress}
            accessibilityRole="button"
            accessibilityLabel="Speel alleen native uitspraak af"
            accessibilityState={{ selected: isNativeActive }}
            style={styles.railSegment}
          >
            <Volume2 size={15} color={isNativeActive ? theme.textPrimary : theme.textSecondary} />
            <Text
              style={[
                styles.railSegmentText,
                { color: isNativeActive ? theme.textPrimary : theme.textSecondary },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              Native
            </Text>
          </Pressable>

          <View
            testID="shadow-rail-arrow-slot"
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no"
            style={styles.railArrowSlot}
          >
            <ArrowRight size={12} color={theme.textMuted} />
          </View>

          <Pressable
            testID="shadow-rail-user"
            onPress={handlePlayUserPress}
            accessibilityRole="button"
            accessibilityLabel="Speel alleen jouw opname af"
            accessibilityState={{ selected: isUserActive }}
            style={styles.railSegment}
          >
            <Mic size={15} color={isUserActive ? theme.textPrimary : theme.textSecondary} />
            <Text
              style={[
                styles.railSegmentText,
                { color: isUserActive ? theme.textPrimary : theme.textSecondary },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              Jouw stem
            </Text>
          </Pressable>
        </View>

        {onNeedsPractice && (
          <Pressable
            testID="shadow-rerecord-btn"
            onPress={handleRetryPress}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Opnieuw opnemen"
            style={({ pressed }) => [styles.reRecordAction, { opacity: pressed ? 0.7 : 1 }]}
          >
            <RotateCcw size={13} color={theme.textSecondary} />
            <Text style={[styles.reRecordText, { color: theme.textSecondary }]}>
              Opnieuw opnemen
            </Text>
          </Pressable>
        )}
      </View>

      {kinestheticCheckNl && (
        <Text
          android_hyphenationFrequency="none"
          textBreakStrategy="balanced"
          lineBreakStrategyIOS="push-out"
          style={[styles.tipLine, { color: theme.textSecondary }]}
        >
          {preventOrphanWrap(kinestheticCheckNl)}
        </Text>
      )}

      <View style={styles.evalActionsStack}>
        <Animated.View style={[styles.ctaWrap, ctaAnimatedStyle]}>
          <SuryoyeButton
            testID="shadow-eval-complete-btn"
            label={completeLabel}
            variant="growth"
            haptic="success"
            disabled={isCompleteDisabled}
            accessibilityHint={isCompleteDisabled ? "Luister eerst naar je eigen stem" : undefined}
            onPress={onComplete}
            icon={completeIcon}
            style={styles.primaryEvalBtn}
            labelStyle={[styles.primaryEvalLabel, isCompleteDisabled && { color: theme.textMuted }]}
          />
        </Animated.View>

        {onNeedsPractice ? (
          <SuryoyeButton
            testID="shadow-eval-save-btn"
            label={needsPracticeLabelNl}
            variant="ghost"
            haptic="selection"
            onPress={onNeedsPractice}
            icon={<Bookmark size={15} color={theme.textPrimary} />}
            style={styles.secondaryEvalBtn}
            labelStyle={styles.secondaryEvalLabel}
          />
        ) : (
          <SuryoyeButton
            testID="shadow-eval-retry-btn"
            label="Nog eens"
            variant="ghost"
            haptic="selection"
            onPress={onRetry}
            icon={<RotateCcw size={15} color={theme.textPrimary} />}
            style={styles.secondaryEvalBtn}
            labelStyle={styles.secondaryEvalLabel}
          />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  evalStage: { width: "100%", alignItems: "center", gap: 14, paddingTop: 4 },
  compareGroup: {
    width: "100%",
    borderRadius: 16,
    borderWidth: 1,
    paddingTop: 12,
    paddingBottom: 4,
    paddingHorizontal: 12,
    alignItems: "center",
    gap: 4,
  },
  compareGroupCompactBottom: {
    paddingBottom: 12,
  },
  segmentedRail: {
    width: "100%",
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    padding: RAIL_PADDING,
    flexDirection: "row",
    alignItems: "center",
    position: "relative",
  },
  railThumb: {
    position: "absolute",
    top: RAIL_PADDING,
    bottom: RAIL_PADDING,
    left: RAIL_PADDING,
    borderRadius: 10,
    borderWidth: 1,
    overflow: "hidden",
  },
  railSegment: {
    flex: 1,
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 6,
  },
  railSegmentText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    flexShrink: 1,
  },
  railArrowSlot: {
    width: ARROW_SLOT_WIDTH,
    alignItems: "center",
    justifyContent: "center",
  },
  reRecordAction: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 12,
  },
  reRecordText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12.5,
  },
  tipLine: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    paddingHorizontal: 10,
  },
  evalActionsStack: {
    width: "100%",
    gap: 6,
    marginTop: 2,
  },
  ctaWrap: {
    width: "100%",
  },
  primaryEvalBtn: {
    width: "100%",
    minHeight: 48,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  primaryEvalLabel: {
    fontSize: 15,
  },
  secondaryEvalBtn: {
    width: "100%",
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  secondaryEvalLabel: {
    fontSize: 14,
  },
});
