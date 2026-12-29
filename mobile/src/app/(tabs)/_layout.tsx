import React, { useCallback } from "react";
import { useWindowDimensions } from "react-native";
import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AdaptiveTabBar, type ExpoTabsBarProps } from "../../components/shell/AdaptiveTabBar";
import { usePostSessionOfferGate } from "../../features/post-session/hooks/usePostSessionOfferGate";
import { useSuryoyeTheme } from "../../theme/colors";
import { getNavigationLayoutMode, isSideNavigationMode } from "../../theme/layout";
import { TAB_ICONS } from "../../theme/navigationIcons";

const {
  start: StartIcon,
  learn: LearnIcon,
  review: ReviewIcon,
  dictionary: DictionaryIcon,
  stats: StatsIcon,
} = TAB_ICONS;

export default function TabsLayout() {
  const theme = useSuryoyeTheme();
  usePostSessionOfferGate();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const navMode = getNavigationLayoutMode(width, height);
  const isSideNav = isSideNavigationMode(navMode);

  const renderTabBar = useCallback(
    (props: ExpoTabsBarProps) => <AdaptiveTabBar {...props} mode={navMode} />,
    [navMode]
  );

  return (
    <Tabs
      tabBar={renderTabBar}
      screenOptions={{
        headerShown: false,
        tabBarPosition: isSideNav ? "left" : "bottom",
        // AdaptiveTabBar already covers its own edge: left for rail/sidebar, bottom for the bar.
        sceneStyle: {
          backgroundColor: theme.background,
          paddingRight: insets.right,
          ...(isSideNav ? { paddingBottom: insets.bottom } : { paddingLeft: insets.left }),
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Start",
          tabBarAccessibilityLabel: "Start",
          tabBarIcon: ({ color, focused }) => (
            <StartIcon size={21} color={color} strokeWidth={focused ? 2.3 : 1.9} />
          ),
        }}
      />
      <Tabs.Screen
        name="learn"
        options={{
          title: "Leerpad",
          tabBarAccessibilityLabel: "Leerpad",
          tabBarIcon: ({ color, focused }) => (
            <LearnIcon size={21} color={color} strokeWidth={focused ? 2.3 : 1.9} />
          ),
        }}
      />
      <Tabs.Screen
        name="review"
        options={{
          title: "Oefenen",
          tabBarAccessibilityLabel: "Oefenen",
          tabBarIcon: ({ color, focused }) => (
            <ReviewIcon size={21} color={color} strokeWidth={focused ? 2.3 : 1.9} />
          ),
        }}
      />
      <Tabs.Screen
        name="dictionary"
        options={{
          title: "Naslag",
          tabBarAccessibilityLabel: "Naslag en woordenboek",
          tabBarIcon: ({ color, focused }) => (
            <DictionaryIcon size={21} color={color} strokeWidth={focused ? 2.3 : 1.9} />
          ),
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          title: "Voortgang",
          tabBarAccessibilityLabel: "Voortgang",
          tabBarIcon: ({ color, focused }) => (
            <StatsIcon size={21} color={color} strokeWidth={focused ? 2.3 : 1.9} />
          ),
        }}
      />
    </Tabs>
  );
}
