import React, { useEffect } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import type { Tabs } from "expo-router";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { triggerSelectionHaptic } from "@/core/utils/hapticsUtils";
import { useSuryoyeTheme } from "@/theme/colors";
import {
  getSideNavWidth,
  getTabBarHeight,
  MIN_TAB_BAR_BOTTOM_INSET,
  type NavigationLayoutMode,
} from "@/theme/layout";
import { padSertoText, SERTO_LINE_HEIGHT_SCALE, SURAYT_FONTS } from "@/theme/typography";

export type ExpoTabsBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>
>[0];

export interface AdaptiveTabBarProps extends ExpoTabsBarProps {
  mode: NavigationLayoutMode;
}

const COMPACT_RAIL_HEIGHT_THRESHOLD = 460;
const SIDEBAR_SERTO_FONT_SIZE = 22;
const SIDEBAR_SERTO_LINE_HEIGHT = Math.round(SIDEBAR_SERTO_FONT_SIZE * SERTO_LINE_HEIGHT_SCALE);
const ZAYTO_SERTO_WORDMARK = padSertoText("ܙܰܝܬܳܐ");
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
  activeBg: string;
  children: React.ReactNode;
}

/**
 * Material 3 stadium pill indicator behind the tab icon.
 * Animates only a dedicated GPU background layer (scaleX + opacity) so the
 * icon stays crisp and never scales.
 */
function TabIconPill({ routeName, focused, compact, activeBg, children }: TabIconPillProps) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    const target = focused ? 1 : 0;
    if (reducedMotion) {
      cancelAnimation(progress);
      progress.value = target;
    } else {
      progress.value = withTiming(target, {
        duration: PILL_ANIMATION_DURATION_MS,
        easing: Easing.out(Easing.cubic),
      });
    }
    return () => {
      cancelAnimation(progress);
    };
  }, [focused, progress, reducedMotion]);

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
          { backgroundColor: activeBg },
          animatedBgStyle,
        ]}
      />
      {children}
    </View>
  );
}

/**
 * Renders a soft 12px gradient fade directly above the bottom tab bar so
 * scrolled cards dissolve gently into the parchment canvas.
 */
function TabBarTopFade({ canvasColor }: { canvasColor: string }) {
  return (
    <View style={styles.topFade} pointerEvents="none">
      <Svg width="100%" height="12" viewBox="0 0 100 12" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="tabFade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={canvasColor} stopOpacity="0" />
            <Stop offset="1" stopColor={canvasColor} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="12" fill="url(#tabFade)" />
      </Svg>
    </View>
  );
}

/**
 * Adaptive 3-tier navigation bar for Zayto:
 * - "bottom": portrait phone bottom bar with M3 stadium pill + label below
 * - "rail": landscape phone / portrait tablet left navigation rail
 * - "sidebar": expanded tablet / desktop left sidebar with full-row active pills
 */
export function AdaptiveTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
  mode,
}: AdaptiveTabBarProps) {
  const theme = useSuryoyeTheme();
  const { height: windowHeight } = useWindowDimensions();

  const renderTabItem = (route: (typeof state.routes)[number], index: number) => {
    const descriptor = descriptors[route.key];
    if (!descriptor) return null;
    const { options } = descriptor;
    if (options.hidden) return null;

    const focused = state.index === index;
    const title =
      typeof options.tabBarLabel === "string"
        ? options.tabBarLabel
        : (options.title ?? route.name);
    const accessibilityLabel = options.tabBarAccessibilityLabel ?? title;
    const tintColor = focused ? theme.primaryText : theme.textMuted;

    const handlePress = () => {
      triggerSelectionHaptic();
      const event = emitter.emit({
        type: "tabPress",
        target: route.key,
        canPreventDefault: true,
      });
      if (!focused && !event.defaultPrevented) {
        navigateToTab(route.key);
      }
    };

    const handleLongPress = () => {
      emitter.emit({
        type: "tabLongPress",
        target: route.key,
      });
    };

    const iconNode = options.tabBarIcon
      ? options.tabBarIcon({
          focused,
          color: tintColor,
          size: 21,
        })
      : null;

    if (mode === "sidebar") {
      return (
        <Pressable
          key={route.key}
          testID={`nav-tab-${route.name}`}
          accessibilityRole="tab"
          accessibilityState={{ selected: focused }}
          accessibilityLabel={accessibilityLabel}
          onPress={handlePress}
          onLongPress={handleLongPress}
          style={({ pressed }) => [
            styles.sidebarItem,
            {
              backgroundColor: focused
                ? theme.primarySoft
                : pressed
                  ? theme.pressTint
                  : "transparent",
            },
          ]}
        >
          <View style={styles.sidebarIconWrap}>{iconNode}</View>
          <Text
            style={[
              styles.sidebarLabel,
              {
                color: tintColor,
                fontFamily: focused ? SURAYT_FONTS.latinBold : SURAYT_FONTS.latinRegular,
              },
            ]}
            numberOfLines={1}
          >
            {title}
          </Text>
        </Pressable>
      );
    }

    if (mode === "rail") {
      const isCompactHeight = windowHeight < COMPACT_RAIL_HEIGHT_THRESHOLD;
      return (
        <Pressable
          key={route.key}
          testID={`nav-tab-${route.name}`}
          accessibilityRole="tab"
          accessibilityState={{ selected: focused }}
          accessibilityLabel={accessibilityLabel}
          onPress={handlePress}
          onLongPress={handleLongPress}
          style={({ pressed }) => [
            styles.railItem,
            isCompactHeight && styles.railItemCompact,
            pressed && !focused ? { opacity: 0.78 } : null,
          ]}
        >
          <TabIconPill
            routeName={route.name}
            focused={focused}
            compact={isCompactHeight}
            activeBg={theme.primarySoft}
          >
            {iconNode}
          </TabIconPill>
          <Text
            style={[
              styles.compactLabel,
              {
                color: tintColor,
                fontFamily: focused ? SURAYT_FONTS.latinBold : SURAYT_FONTS.latinRegular,
              },
            ]}
            numberOfLines={1}
            maxFontSizeMultiplier={TAB_LABEL_MAX_FONT_SCALE}
          >
            {title}
          </Text>
        </Pressable>
      );
    }

    return (
      <Pressable
        key={route.key}
        testID={`nav-tab-${route.name}`}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={accessibilityLabel}
        onPress={handlePress}
        onLongPress={handleLongPress}
        style={({ pressed }) => [
          styles.bottomItem,
          pressed && !focused ? { opacity: 0.78 } : null,
        ]}
      >
        <TabIconPill
          routeName={route.name}
          focused={focused}
          compact={false}
          activeBg={theme.primarySoft}
        >
          {iconNode}
        </TabIconPill>
        <Text
          style={[
            styles.compactLabel,
            {
              color: tintColor,
              fontFamily: focused ? SURAYT_FONTS.latinBold : SURAYT_FONTS.latinRegular,
            },
          ]}
          numberOfLines={1}
          maxFontSizeMultiplier={TAB_LABEL_MAX_FONT_SCALE}
        >
          {title}
        </Text>
      </Pressable>
    );
  };

  if (mode === "sidebar") {
    return (
      <View
        testID="adaptive-nav-sidebar"
        style={[
          styles.sidebarContainer,
          {
            width: getSideNavWidth(insets.left, "sidebar"),
            backgroundColor: theme.surfaceElevated,
            borderRightColor: theme.border,
            paddingLeft: insets.left + 12,
            paddingTop: Math.max(insets.top, 20),
            paddingBottom: Math.max(insets.bottom, 16),
          },
        ]}
      >
        <View style={styles.sidebarBrandRow}>
          <Text style={[styles.sidebarBrandTitle, { color: theme.textPrimary }]}>Zayto</Text>
          <Text
            style={[styles.sidebarBrandSerto, { color: theme.primaryText }]}
            accessibilityElementsHidden
            importantForAccessibility="no"
          >
            {ZAYTO_SERTO_WORDMARK}
          </Text>
        </View>

        <ScrollView
          bounces={false}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.sidebarList}
        >
          <View role="tablist" style={styles.sidebarItems}>
            {state.routes.map(renderTabItem)}
          </View>
        </ScrollView>
      </View>
    );
  }

  if (mode === "rail") {
    const isCompactHeight = windowHeight < COMPACT_RAIL_HEIGHT_THRESHOLD;
    return (
      <View
        testID="adaptive-nav-rail"
        style={[
          styles.railContainer,
          {
            width: getSideNavWidth(insets.left, "rail"),
            backgroundColor: theme.surfaceElevated,
            borderRightColor: theme.border,
            paddingLeft: insets.left,
          },
        ]}
      >
        <ScrollView
          bounces={false}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.railScrollContent,
            {
              paddingTop: Math.max(insets.top, 8),
              paddingBottom: Math.max(insets.bottom, 8),
            },
          ]}
        >
          <View
            role="tablist"
            style={[styles.railItems, isCompactHeight && styles.railItemsCompact]}
          >
            {state.routes.map(renderTabItem)}
          </View>
        </ScrollView>
      </View>
    );
  }

  const bottomInset = Math.max(insets.bottom, MIN_TAB_BAR_BOTTOM_INSET);
  return (
    <View
      testID="adaptive-nav-bottom"
      style={[
        styles.bottomContainer,
        {
          height: getTabBarHeight(insets.bottom, "bottom"),
          backgroundColor: theme.surfaceElevated,
          borderTopColor: theme.border,
          paddingBottom: bottomInset,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <TabBarTopFade canvasColor={theme.background} />
      <View role="tablist" style={styles.bottomItems}>
        {state.routes.map(renderTabItem)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  topFade: {
    position: "absolute",
    top: -13,
    left: 0,
    right: 0,
    height: 12,
  },
  bottomContainer: {
    borderTopWidth: 1,
    paddingTop: 9,
  },
  bottomItems: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  bottomItem: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 2,
    gap: 4,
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
  railContainer: {
    borderRightWidth: 1,
  },
  railScrollContent: {
    flexGrow: 1,
    justifyContent: "center",
  },
  railItems: {
    alignItems: "center",
    gap: 8,
  },
  railItemsCompact: {
    gap: 2,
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
  sidebarContainer: {
    borderRightWidth: 1,
    paddingRight: 12,
  },
  sidebarBrandRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingBottom: 16,
    gap: 2,
  },
  sidebarBrandTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 19,
    lineHeight: 24,
  },
  sidebarBrandSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: SIDEBAR_SERTO_FONT_SIZE,
    lineHeight: SIDEBAR_SERTO_LINE_HEIGHT,
    paddingHorizontal: 14,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  sidebarList: {
    flexGrow: 1,
  },
  sidebarItems: {
    gap: 4,
  },
  sidebarItem: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
    paddingHorizontal: 14,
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
    fontSize: 14,
    lineHeight: 20,
  },
});
