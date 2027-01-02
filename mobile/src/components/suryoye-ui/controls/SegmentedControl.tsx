import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { triggerSelectionHaptic } from "@/core/utils/hapticsUtils";
import { useSuryoyeTheme } from "@/theme/colors";
import { SURAYT_FONTS } from "@/theme/typography";

export type SegmentedControlVariant = "track" | "cards";
export type SegmentedControlSize = "sm" | "md";
export type SegmentedControlHaptic = "selection" | "none";

export interface SegmentedControlOption<T extends string> {
  value: T;
  label: string;
  /** Icon renderer receiving the WCAG-compliant foreground color for the current state. */
  renderIcon?: (color: string) => React.ReactNode;
  /** Relative flexGrow weight when `scrollable` is enabled. */
  weight?: number;
  accessibilityLabel?: string;
  disabled?: boolean;
  testID?: string;
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedControlOption<T>[];
  value: T;
  onChange: (next: T) => void;
  variant?: SegmentedControlVariant;
  size?: SegmentedControlSize;
  /** Wraps `track` options in a horizontal ScrollView with intrinsic widths. */
  scrollable?: boolean;
  /** Stacks icon above label when window width < 520 or fontScale > 1.15. */
  responsiveStack?: boolean;
  /** Enables Reanimated sliding indicator pill (non-scrollable `track` variant only). */
  animated?: boolean;
  /** Opt-in selection haptic, matching SuryoyeButton/Pill/AudioIconButton defaults. */
  haptic?: SegmentedControlHaptic;
  /** Skips haptic and `onChange` when pressing the already-selected option (default `true`). */
  ignoreReselect?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const TRACK_BORDER = 1;
const COMPACT_WIDTH_BREAKPOINT = 520;
const COMPACT_FONT_SCALE_THRESHOLD = 1.15;
const PILL_SPRING_CONFIG = {
  damping: 24,
  stiffness: 320,
  mass: 0.7,
};

/**
 * Shared mutually exclusive segmented control supporting `track` and `cards`
 * variants, responsive icon stacking, horizontal intrinsic-width scrolling,
 * and an optional Reanimated sliding indicator pill.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  variant = "track",
  size = "md",
  scrollable = false,
  responsiveStack = false,
  animated = false,
  haptic = "none",
  ignoreReselect = true,
  style,
  testID,
}: SegmentedControlProps<T>): React.ReactElement {
  const theme = useSuryoyeTheme();
  const reducedMotion = useReducedMotion();
  const { width, fontScale } = useWindowDimensions();
  const stackIcon =
    responsiveStack &&
    (width < COMPACT_WIDTH_BREAKPOINT || fontScale > COMPACT_FONT_SCALE_THRESHOLD);

  const isTrack = variant === "track";
  const isScrollable = isTrack && scrollable;
  const isAnimated = isTrack && !isScrollable && animated;
  const trackPadding = size === "sm" ? 3 : 4;
  const trackRadius = size === "sm" ? 10 : 14;
  const segmentRadius = isTrack ? (size === "sm" ? 7 : 10) : size === "sm" ? 10 : 12;

  const activeIndex = options.findIndex((opt) => opt.value === value);
  const hasValidIndex = activeIndex >= 0;
  const initialIndex = Math.max(0, activeIndex);

  const [trackWidth, setTrackWidth] = useState(0);
  const pillProgress = useSharedValue(initialIndex);
  const segmentWidthSv = useSharedValue(0);
  const prevActiveIndexRef = useRef<number>(activeIndex);

  const segmentWidth =
    isAnimated && options.length > 0
      ? Math.max(0, (trackWidth - TRACK_BORDER * 2 - trackPadding * 2) / options.length)
      : 0;

  const handleTrackLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const nextWidth = event.nativeEvent.layout.width;
      if (nextWidth > 0) {
        if (options.length > 0) {
          segmentWidthSv.set(
            Math.max(0, (nextWidth - TRACK_BORDER * 2 - trackPadding * 2) / options.length)
          );
        }
        setTrackWidth((prev) => (Math.abs(nextWidth - prev) > 0.5 ? nextWidth : prev));
      }
    },
    [options.length, segmentWidthSv, trackPadding]
  );

  useEffect(() => {
    segmentWidthSv.set(segmentWidth);
  }, [segmentWidth, segmentWidthSv]);

  useEffect(() => {
    if (!isAnimated || !hasValidIndex) {
      prevActiveIndexRef.current = activeIndex;
      return;
    }
    if (prevActiveIndexRef.current === activeIndex) {
      return;
    }
    const shouldSnap = prevActiveIndexRef.current < 0 || reducedMotion;
    prevActiveIndexRef.current = activeIndex;
    pillProgress.set(shouldSnap ? activeIndex : withSpring(activeIndex, PILL_SPRING_CONFIG));
  }, [activeIndex, hasValidIndex, isAnimated, pillProgress, reducedMotion]);

  const pillAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pillProgress.value * segmentWidthSv.value }],
  }));

  const showAnimatedPill = isAnimated && hasValidIndex && segmentWidth > 0;
  const labelFontSize = isTrack || size === "sm" || responsiveStack ? 12 : 13;

  const renderSegments = () =>
    options.map((option) => {
      const isActive = option.value === value;
      const foregroundColor = isActive
        ? theme.onPrimary
        : option.disabled
          ? theme.disabledText
          : theme.textSecondary;
      const showStaticActiveFill = isActive && !showAnimatedPill;

      return (
        <Pressable
          key={option.value}
          testID={option.testID}
          hitSlop={size === "sm" ? { top: 3, bottom: 3, left: 0, right: 0 } : undefined}
          onPress={() => {
            if (ignoreReselect && isActive) return;
            if (haptic === "selection") triggerSelectionHaptic();
            onChange(option.value);
          }}
          disabled={option.disabled}
          accessibilityRole="tab"
          accessibilityState={{ selected: isActive, disabled: option.disabled }}
          accessibilityLabel={option.accessibilityLabel ?? option.label}
          style={[
            styles.segmentBase,
            size === "sm" ? styles.segmentSm : styles.segmentMd,
            isTrack && size === "md" && styles.segmentTrackMd,
            !isTrack && size === "md" && styles.segmentCardMd,
            { borderRadius: segmentRadius },
            stackIcon
              ? styles.segmentStacked
              : [styles.segmentInline, size === "sm" && styles.segmentInlineSm],
            isScrollable
              ? { flexGrow: option.weight ?? 1, flexShrink: 0, flexBasis: "auto" }
              : styles.segmentFlex,
            !isTrack && {
              borderWidth: 1,
              backgroundColor: isActive ? theme.primary : theme.surfaceElevated,
              borderColor: isActive ? theme.primary : theme.border,
            },
            isTrack && showStaticActiveFill && { backgroundColor: theme.primary },
          ]}
        >
          {option.renderIcon ? option.renderIcon(foregroundColor) : null}
          <Text
            style={[
              styles.label,
              !isScrollable && styles.labelShrink,
              { color: foregroundColor, fontSize: labelFontSize },
            ]}
          >
            {option.label}
          </Text>
        </Pressable>
      );
    });

  if (isScrollable) {
    return (
      <View
        testID={testID}
        accessibilityRole="tablist"
        style={[
          styles.trackShell,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            borderRadius: trackRadius,
          },
          style,
        ]}
      >
        <ScrollView
          testID={testID ? `${testID}-scroll` : undefined}
          horizontal
          showsHorizontalScrollIndicator={false}
          bounces={false}
          overScrollMode="never"
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, { padding: trackPadding }]}
        >
          {renderSegments()}
        </ScrollView>
      </View>
    );
  }

  if (isTrack) {
    return (
      <View
        testID={testID}
        accessibilityRole="tablist"
        onLayout={isAnimated ? handleTrackLayout : undefined}
        style={[
          styles.trackShell,
          styles.trackRow,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            borderRadius: trackRadius,
            padding: trackPadding,
            gap: isAnimated ? 0 : 4,
          },
          style,
        ]}
      >
        {showAnimatedPill && (
          <Animated.View
            pointerEvents="none"
            testID={testID ? `${testID}-pill` : undefined}
            style={[
              styles.slidingPill,
              {
                top: trackPadding,
                bottom: trackPadding,
                left: trackPadding,
                width: segmentWidth,
                borderRadius: segmentRadius,
                backgroundColor: theme.primary,
              },
              pillAnimatedStyle,
            ]}
          />
        )}
        {renderSegments()}
      </View>
    );
  }

  return (
    <View
      testID={testID}
      accessibilityRole="tablist"
      style={[styles.cardsRow, size === "sm" ? styles.cardsGapSm : styles.cardsGapMd, style]}
    >
      {renderSegments()}
    </View>
  );
}

const styles = StyleSheet.create({
  trackShell: {
    borderWidth: TRACK_BORDER,
    overflow: "hidden",
  },
  trackRow: {
    flexDirection: "row",
    alignItems: "stretch",
    position: "relative",
  },
  cardsRow: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  cardsGapSm: {
    gap: 8,
  },
  cardsGapMd: {
    gap: 10,
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    flexGrow: 1,
    minWidth: "100%",
    flexDirection: "row",
    alignItems: "stretch",
    gap: 4,
  },
  slidingPill: {
    position: "absolute",
  },
  segmentBase: {
    alignItems: "center",
    justifyContent: "center",
  },
  segmentFlex: {
    flex: 1,
  },
  segmentSm: {
    minHeight: 38,
    paddingVertical: 6,
  },
  segmentMd: {
    minHeight: 44,
  },
  segmentTrackMd: {
    paddingVertical: 6,
  },
  segmentCardMd: {
    paddingVertical: 9,
  },
  segmentInline: {
    flexDirection: "row",
    gap: 5,
    paddingHorizontal: 10,
  },
  segmentInlineSm: {
    gap: 3,
    paddingHorizontal: 5,
  },
  segmentStacked: {
    flexDirection: "column",
    gap: 3,
    paddingHorizontal: 8,
  },
  label: {
    fontFamily: SURAYT_FONTS.latinBold,
    textAlign: "center",
  },
  labelShrink: {
    flexShrink: 1,
  },
});
