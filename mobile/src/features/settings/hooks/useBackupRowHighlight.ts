import { ComponentRef, useCallback, useEffect, useRef } from "react";
import { LayoutChangeEvent, ScrollView } from "react-native";
import {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";

const BACKUP_SCROLL_SETTLE_MS = 120;
const BACKUP_HIGHLIGHT_HOLD_MS = 900;
const BACKUP_REDUCED_MOTION_HOLD_MS = 1200;

interface UseBackupRowHighlightOptions {
  enabled: boolean;
  isDark: boolean;
  scrollViewRef: React.RefObject<ComponentRef<typeof ScrollView> | null>;
}

/**
 * Coordinates one-time scroll-to-section and calm highlight pulse when navigating to
 * `/settings?focus=backup`. Keeps layout measurements in a ref so unrelated mount shifts
 * never cancel the timer or leave the overlay stuck at partial opacity.
 */
export function useBackupRowHighlight({
  enabled,
  isDark,
  scrollViewRef,
}: UseBackupRowHighlightOptions) {
  const reducedMotion = Boolean(useReducedMotion());
  const peakOpacity = isDark ? 0.85 : 1;
  const sectionYRef = useRef<number | null>(null);
  const hasTriggeredRef = useRef(false);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const highlightOpacity = useSharedValue(0);

  const highlightAnimatedStyle = useAnimatedStyle(() => ({
    opacity: highlightOpacity.value,
  }));

  const triggerHighlight = useCallback(() => {
    if (!enabled || hasTriggeredRef.current || sectionYRef.current === null) return;
    if (settleTimerRef.current !== null) return;

    settleTimerRef.current = setTimeout(() => {
      settleTimerRef.current = null;
      const targetY = sectionYRef.current;
      if (targetY === null || hasTriggeredRef.current) return;
      hasTriggeredRef.current = true;

      scrollViewRef.current?.scrollTo({
        y: Math.max(0, targetY - 16),
        animated: !reducedMotion,
      });

      if (reducedMotion) {
        highlightOpacity.value = peakOpacity;
        holdTimerRef.current = setTimeout(() => {
          holdTimerRef.current = null;
          highlightOpacity.value = 0;
        }, BACKUP_REDUCED_MOTION_HOLD_MS);
      } else {
        highlightOpacity.value = withSequence(
          withTiming(peakOpacity, { duration: 260 }),
          withDelay(BACKUP_HIGHLIGHT_HOLD_MS, withTiming(0, { duration: 550 }))
        );
      }
    }, BACKUP_SCROLL_SETTLE_MS);
  }, [enabled, highlightOpacity, peakOpacity, reducedMotion, scrollViewRef]);

  const handlePrivacySectionLayout = useCallback(
    (event: LayoutChangeEvent) => {
      if (!enabled) return;
      sectionYRef.current = event.nativeEvent.layout.y;
      triggerHighlight();
    },
    [enabled, triggerHighlight]
  );

  useEffect(() => {
    return () => {
      if (settleTimerRef.current !== null) {
        clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
      if (holdTimerRef.current !== null) {
        clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      cancelAnimation(highlightOpacity);
      highlightOpacity.value = 0;
    };
  }, [highlightOpacity]);

  return {
    highlightAnimatedStyle,
    handlePrivacySectionLayout: enabled ? handlePrivacySectionLayout : undefined,
  };
}
