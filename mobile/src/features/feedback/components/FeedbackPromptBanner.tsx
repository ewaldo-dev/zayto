import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { BlurView } from "expo-blur";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Camera, X } from "lucide-react-native";
import { useSuryoyeTheme, withAlpha } from "../../../theme/colors";
import { CARD_SHADOW } from "../../../theme/tokens";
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

  const glassOverlay = withAlpha(theme.surfaceElevated, theme.isDark ? 0.72 : 0.74);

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
            borderColor: theme.borderStrong,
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
              <Text style={[styles.promptText, { color: theme.textPrimary }]}>Scherm melden</Text>
            </Pressable>

            <View style={[styles.divider, { backgroundColor: theme.border }]} />

            <Pressable
              onPress={onDismiss}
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
    borderRadius: 24,
    borderWidth: 1,
    overflow: "hidden",
    ...CARD_SHADOW,
  },
  blurFill: {
    borderRadius: 24,
    overflow: "hidden",
  },
  glassContent: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 8,
    paddingRight: 2,
    gap: 4,
  },
  reportTrigger: {
    flexShrink: 1,
    minWidth: 0,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 6,
    paddingRight: 4,
  },
  iconBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  promptText: {
    flexShrink: 1,
    minWidth: 0,
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  divider: {
    width: 1,
    height: 18,
    opacity: 0.7,
  },
  dismissBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
});
