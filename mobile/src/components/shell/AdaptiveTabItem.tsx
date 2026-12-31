import React, { useEffect, useRef } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSuryoyeTheme } from "@/theme/colors";
import { COMPACT_WIDTH_BREAKPOINT, type NavigationLayoutMode } from "@/theme/layout";
import { SURAYT_FONTS } from "@/theme/typography";

const TAB_LABEL_MAX_FONT_SCALE = 1.15;
const PILL_ANIMATION_DURATION_MS = 170;
const PILL_INACTIVE_SCALE_X = 0.72;
const PILL_RADIUS_STANDARD = 16;
const PILL_RADIUS_COMPACT = 14;
const SIDEBAR_ITEM_RADIUS = 16;

interface TabIconPillProps {
  routeName: string;
  focused: boolean;
  compact: boolean;
  children: React.ReactNode;
}

/**
 * Material 3 stadium pill indicator behind the tab icon.
 * Animates only a dedicated GPU background layer (scaleX + opacity) so the
 * icon stays crisp and never scales. Runs only when this tab gains or loses focus.
 */
function TabIconPill({ routeName, focused, compact, children }: TabIconPillProps) {
  const theme = useSuryoyeTheme();
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(focused ? 1 : 0);
  const settledFocusRef = useRef(focused);

  useEffect(() => {
    const target = focused ? 1 : 0;
    if (reducedMotion) {
      cancelAnimation(progress);
      progress.value = target;
    } else if (settledFocusRef.current !== focused) {
      progress.value = withTiming(target, {
        duration: PILL_ANIMATION_DURATION_MS,
        easing: Easing.out(Easing.cubic),
      });
    }
    settledFocusRef.current = focused;
  }, [focused, progress, reducedMotion]);

  useEffect(() => {
    return () => {
      cancelAnimation(progress);
    };
  }, [progress]);

  const animatedBgStyle = useAnimatedStyle(() => {
    const value = reducedMotion ? (focused ? 1 : 0) : progress.value;
    return {
      opacity: value,
      transform: [
        {
          scaleX: PILL_INACTIVE_SCALE_X + (1 - PILL_INACTIVE_SCALE_X) * value,
        },
      ],
    };
  }, [focused, reducedMotion]);

  return (
    <View
      testID={`nav-pill-${routeName}`}
      style={[styles.iconPill, compact && styles.iconPillCompact]}
    >
      <Animated.View
        testID={`nav-pill-bg-${routeName}`}
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          styles.iconPillBg,
          compact && styles.iconPillBgCompact,
          { backgroundColor: theme.primarySoft },
          animatedBgStyle,
        ]}
      />
      {children}
    </View>
  );
}

interface AdaptiveTabItemProps {
  routeName: string;
  mode: NavigationLayoutMode;
  focused: boolean;
  compact: boolean;
  title: string;
  accessibilityLabel: string;
  icon: React.ReactNode;
  onPress: () => void;
  onLongPress: () => void;
}

/**
 * One tab in the bottom bar, rail, or sidebar. The sidebar uses a full-row
 * highlight with a wrapping label; the compact modes use an icon pill.
 */
export function AdaptiveTabItem({
  routeName,
  mode,
  focused,
  compact,
  title,
  accessibilityLabel,
  icon,
  onPress,
  onLongPress,
}: AdaptiveTabItemProps) {
  const theme = useSuryoyeTheme();
  const { width } = useWindowDimensions();
  const isSidebar = mode === "sidebar";
  // Five tabs share the bottom bar: enlarged labels do not fit in a fifth of a compact width.
  const maxLabelScale =
    mode === "bottom" && width < COMPACT_WIDTH_BREAKPOINT ? 1 : TAB_LABEL_MAX_FONT_SCALE;
  const labelTone = {
    color: focused ? theme.primaryText : theme.textMuted,
    fontFamily: focused ? SURAYT_FONTS.latinBold : SURAYT_FONTS.latinRegular,
  };

  return (
    <Pressable
      testID={`nav-tab-${routeName}`}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => {
        if (isSidebar) {
          const pressedBg = pressed ? theme.pressTint : "transparent";
          return [styles.sidebarItem, { backgroundColor: focused ? theme.primarySoft : pressedBg }];
        }
        return [
          mode === "rail" ? styles.railItem : styles.bottomItem,
          compact && styles.railItemCompact,
          pressed && !focused ? styles.pressed : null,
        ];
      }}
    >
      {isSidebar ? (
        <>
          <View style={styles.sidebarIconWrap}>{icon}</View>
          <Text style={[styles.sidebarLabel, labelTone]}>{title}</Text>
        </>
      ) : (
        <>
          <TabIconPill routeName={routeName} focused={focused} compact={compact}>
            {icon}
          </TabIconPill>
          <Text
            style={[styles.compactLabel, labelTone]}
            numberOfLines={1}
            maxFontSizeMultiplier={maxLabelScale}
          >
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.78,
  },
  bottomItem: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 2,
    gap: 4,
  },
  railItem: {
    width: "100%",
    minHeight: 54,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    gap: 4,
  },
  railItemCompact: {
    minHeight: 48,
    gap: 2,
  },
  iconPill: {
    width: 56,
    height: 32,
    borderRadius: PILL_RADIUS_STANDARD,
    alignItems: "center",
    justifyContent: "center",
  },
  iconPillCompact: {
    width: 52,
    height: 28,
    borderRadius: PILL_RADIUS_COMPACT,
  },
  iconPillBg: {
    borderRadius: PILL_RADIUS_STANDARD,
  },
  iconPillBgCompact: {
    borderRadius: PILL_RADIUS_COMPACT,
  },
  compactLabel: {
    fontSize: 11,
    lineHeight: 14,
    textAlign: "center",
  },
  sidebarItem: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: SIDEBAR_ITEM_RADIUS,
    gap: 12,
  },
  sidebarIconWrap: {
    width: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  sidebarLabel: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    lineHeight: 20,
  },
});
