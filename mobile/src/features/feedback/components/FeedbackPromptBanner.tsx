import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { BlurView } from "expo-blur";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Camera, X } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

interface FeedbackPromptBannerProps {
  visible: boolean;
  onPressReport: () => void;
  onDismiss: () => void;
}

/**
 * Glassmorphic top-right pill shown after the user takes a screenshot,
 * staying clear of OS bottom screenshot previews and offering one-tap reporting.
 */
export function FeedbackPromptBanner({
  visible,
  onPressReport,
  onDismiss,
}: FeedbackPromptBannerProps) {
  const theme = useSuryoyeTheme();
  const insets = useSafeAreaInsets();

  if (!visible) return null;

  const glassOverlay = theme.isDark ? "rgba(33, 30, 26, 0.72)" : "rgba(250, 246, 240, 0.74)";
  const glassBorder = theme.isDark ? "rgba(255, 255, 255, 0.18)" : "rgba(255, 255, 255, 0.65)";

  return (
    <Animated.View
      entering={FadeInUp.duration(220)}
      exiting={FadeOutUp.duration(180)}
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        {
          top: Math.max(insets.top, 12) + 8,
          right: Math.max(insets.right, 0) + 14,
        },
      ]}
    >
      <View
        style={[
          styles.shadowFrame,
          {
            borderColor: glassBorder,
          },
        ]}
      >
        <BlurView
          intensity={theme.isDark ? 45 : 55}
          tint={theme.isDark ? "dark" : "light"}
          experimentalBlurMethod={Platform.OS === "android" ? "dimezisBlurView" : undefined}
          style={styles.blurFill}
        >
          <View style={[styles.glassContent, { backgroundColor: glassOverlay }]}>
            <Pressable
              onPress={onPressReport}
              style={styles.reportTrigger}
              accessibilityRole="button"
              accessibilityLabel="Feedback melden over dit scherm"
            >
              <View style={[styles.iconBadge, { backgroundColor: theme.primarySoft }]}>
                <Camera size={15} color={theme.primaryText} />
              </View>
              <Text style={[styles.promptText, { color: theme.textPrimary }]} numberOfLines={1}>
                Scherm melden
              </Text>
            </Pressable>

            <View style={[styles.divider, { backgroundColor: theme.border }]} />

            <Pressable
              onPress={onDismiss}
              hitSlop={10}
              style={styles.dismissBtn}
              accessibilityRole="button"
              accessibilityLabel="Sluit melding"
            >
              <X size={15} color={theme.textSecondary} />
            </Pressable>
          </View>
        </BlurView>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    zIndex: 95,
    maxWidth: 260,
  },
  shadowFrame: {
    borderRadius: 999,
    borderWidth: 1,
    overflow: "hidden",
    shadowColor: "#000000",
    shadowOpacity: 0.16,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  blurFill: {
    borderRadius: 999,
    overflow: "hidden",
  },
  glassContent: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    paddingLeft: 8,
    paddingRight: 8,
    gap: 8,
  },
  reportTrigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 2,
    paddingRight: 2,
  },
  iconBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  promptText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  divider: {
    width: 1,
    height: 18,
    opacity: 0.7,
  },
  dismissBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
});
