import React, { useCallback } from "react";
import { StyleSheet, View } from "react-native";
import { Tabs } from "expo-router";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { TAB_ICONS } from "../../theme/navigationIcons";
import { useSuryoyeTheme } from "../../theme/colors";
import { getTabBarHeight, MIN_TAB_BAR_BOTTOM_INSET } from "../../theme/layout";
import { RADII } from "../../theme/tokens";

const {
  start: StartIcon,
  learn: LearnIcon,
  review: ReviewIcon,
  dictionary: DictionaryIcon,
  stats: StatsIcon,
} = TAB_ICONS;

function TabIcon({
  focused,
  activeBg,
  children,
}: {
  focused: boolean;
  activeBg: string;
  children: React.ReactNode;
}) {
  return (
    <View style={[styles.tabPill, { backgroundColor: focused ? activeBg : "transparent" }]}>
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

export default function TabsLayout() {
  const theme = useSuryoyeTheme();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, MIN_TAB_BAR_BOTTOM_INSET);

  const renderTabBarBackground = useCallback(
    () => (
      <View style={StyleSheet.absoluteFill}>
        <TabBarTopFade canvasColor={theme.background} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.surfaceElevated }]} />
      </View>
    ),
    [theme.background, theme.surfaceElevated]
  );

  return (
    <Tabs
      screenListeners={{
        tabPress: () => {
          triggerSelectionHaptic();
        },
      }}
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: true,
        tabBarActiveTintColor: theme.primaryText,
        tabBarInactiveTintColor: theme.textMuted,
        tabBarBackground: renderTabBarBackground,
        tabBarLabelStyle: {
          fontFamily: "NotoSans-Bold",
          fontSize: 10,
          marginTop: 4,
        },
        tabBarStyle: {
          backgroundColor: theme.surfaceElevated,
          borderTopColor: theme.border,
          borderTopWidth: 1,
          height: getTabBarHeight(insets.bottom),
          paddingTop: 6,
          paddingBottom: bottomInset,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Start",
          tabBarAccessibilityLabel: "Start",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon focused={focused} activeBg={theme.primarySoft}>
              <StartIcon size={21} color={color} strokeWidth={focused ? 2.4 : 2} />
            </TabIcon>
          ),
        }}
      />
      <Tabs.Screen
        name="learn"
        options={{
          title: "Leerpad",
          tabBarAccessibilityLabel: "Leerpad",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon focused={focused} activeBg={theme.primarySoft}>
              <LearnIcon size={21} color={color} strokeWidth={focused ? 2.4 : 2} />
            </TabIcon>
          ),
        }}
      />
      <Tabs.Screen
        name="review"
        options={{
          title: "Oefenen",
          tabBarAccessibilityLabel: "Oefenen",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon focused={focused} activeBg={theme.primarySoft}>
              <ReviewIcon size={21} color={color} strokeWidth={focused ? 2.4 : 2} />
            </TabIcon>
          ),
        }}
      />
      <Tabs.Screen
        name="dictionary"
        options={{
          title: "Naslag",
          tabBarAccessibilityLabel: "Naslag en woordenboek",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon focused={focused} activeBg={theme.primarySoft}>
              <DictionaryIcon size={21} color={color} strokeWidth={focused ? 2.4 : 2} />
            </TabIcon>
          ),
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          title: "Voortgang",
          tabBarAccessibilityLabel: "Voortgang",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon focused={focused} activeBg={theme.primarySoft}>
              <StatsIcon size={21} color={color} strokeWidth={focused ? 2.4 : 2} />
            </TabIcon>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: RADII.inner,
    alignItems: "center",
    justifyContent: "center",
  },
  topFade: {
    position: "absolute",
    top: -13,
    left: 0,
    right: 0,
    height: 12,
  },
});
