import React from "react";
import { Keyboard, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import type { Tabs } from "expo-router";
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
import { AdaptiveTabItem } from "./AdaptiveTabItem";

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
  const isCompactRail = mode === "rail" && windowHeight < COMPACT_RAIL_HEIGHT_THRESHOLD;

  const renderTabItem = (route: (typeof state.routes)[number], index: number) => {
    const descriptor = descriptors[route.key];
    if (!descriptor) return null;
    const { options } = descriptor;
    if (options.hidden) return null;

    const focused = state.index === index;
    const title =
      typeof options.tabBarLabel === "string" ? options.tabBarLabel : (options.title ?? route.name);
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
        Keyboard.dismiss();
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

    return (
      <AdaptiveTabItem
        key={route.key}
        routeName={route.name}
        mode={mode}
        focused={focused}
        compact={isCompactRail}
        title={title}
        accessibilityLabel={accessibilityLabel}
        icon={iconNode}
        onPress={handlePress}
        onLongPress={handleLongPress}
      />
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
          keyboardShouldPersistTaps="handled"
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
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.railScrollContent,
            {
              paddingTop: Math.max(insets.top, 8),
              paddingBottom: Math.max(insets.bottom, 8),
            },
          ]}
        >
          <View role="tablist" style={[styles.railItems, isCompactRail && styles.railItemsCompact]}>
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
  sidebarContainer: {
    borderRightWidth: 1,
    paddingRight: 12,
  },
  sidebarBrandRow: {
    flexDirection: "row",
    flexWrap: "wrap",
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
});
