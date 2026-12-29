import React from "react";
import { useWindowDimensions } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useReanimatedKeyboardAnimation } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getNavigationLayoutMode, getTabBarHeight, isSideNavigationMode } from "@/theme/layout";

export function computeKeyboardSpacerHeight(
  rawKeyboardHeight: number,
  bottomOffset: number
): number {
  "worklet";
  const keyboardHeight = Math.abs(rawKeyboardHeight);
  if (keyboardHeight <= 0) return 0;
  return Math.max(0, Math.round(keyboardHeight - Math.max(0, bottomOffset)));
}

export interface KeyboardScrollSpacerProps {
  /**
   * Set to true when rendered inside the bottom-tab navigator so the spacer
   * subtracts the tab bar height already positioned beneath the keyboard.
   */
  insideTabBar?: boolean;
  /** Optional extra vertical offset already accounted for below the scroll view. */
  extraOffset?: number;
  testID?: string;
}

/**
 * UI-thread animated bottom spacer for ScrollView/FlatList containers under
 * `KeyboardProvider` overlay mode, keeping lower results and empty-state CTAs
 * reachable above the soft keyboard with zero JS re-renders.
 */
export function KeyboardScrollSpacer({
  insideTabBar = false,
  extraOffset = 0,
  testID,
}: KeyboardScrollSpacerProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { height: keyboardHeight } = useReanimatedKeyboardAnimation();
  const navMode = getNavigationLayoutMode(width, height);

  const tabBarOffset =
    insideTabBar && !isSideNavigationMode(navMode)
      ? getTabBarHeight(insets.bottom, navMode)
      : insets.bottom;
  const totalOffset = tabBarOffset + extraOffset;

  const animatedStyle = useAnimatedStyle(
    () => ({
      height: computeKeyboardSpacerHeight(keyboardHeight.value, totalOffset),
    }),
    [totalOffset]
  );

  return <Animated.View testID={testID} style={animatedStyle} pointerEvents="none" />;
}
