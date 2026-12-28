import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { VolumeX, X } from "lucide-react-native";
import { isRemoteAudioFallbackAllowed } from "@/engine/audio";
import { useAudioPlaybackState } from "@/engine/useAudioPlaybackState";
import { useSuryoyeTheme } from "@/theme/colors";
import { getTabBarHeight } from "@/theme/layout";
import { CARD_SHADOW } from "@/theme/tokens";
import { SURAYT_FONTS } from "@/theme/typography";

const AUTO_DISMISS_MS = 4500;

/**
 * Global non-blocking banner that surfaces a clear Dutch message whenever
 * SuraytAudioManager enters the "error" state instead of failing silently.
 */
export function AudioErrorBanner() {
  const theme = useSuryoyeTheme();
  const insets = useSafeAreaInsets();
  const audioState = useAudioPlaybackState();
  const [dismissedErrorKey, setDismissedErrorKey] = useState<string | null>(null);
  const errorKey =
    audioState.status === "error" && audioState.errorItemId ? audioState.errorItemId : null;

  if (!errorKey && dismissedErrorKey !== null) {
    setDismissedErrorKey(null);
  }

  useEffect(() => {
    if (!errorKey) {
      return;
    }

    const timer = setTimeout(() => {
      setDismissedErrorKey(errorKey);
    }, AUTO_DISMISS_MS);

    return () => {
      clearTimeout(timer);
    };
  }, [errorKey]);

  if (!errorKey || dismissedErrorKey === errorKey) {
    return null;
  }

  const description = isRemoteAudioFallbackAllowed()
    ? "Controleer je internetverbinding en probeer het opnieuw."
    : "Dit geluidsbestand is niet lokaal beschikbaar op je apparaat.";

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.overlay,
        {
          bottom: getTabBarHeight(insets.bottom) + 12,
          left: Math.max(insets.left + 12, 16),
          right: Math.max(insets.right + 12, 16),
        },
      ]}
    >
      <View
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={[
          styles.banner,
          {
            backgroundColor: theme.surfaceElevated,
            borderColor: theme.errorText,
          },
        ]}
      >
        <View style={[styles.iconWrap, { backgroundColor: theme.primarySoft }]}>
          <VolumeX size={18} color={theme.errorText} strokeWidth={2} />
        </View>

        <View style={styles.textWrap}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>
            Audio kan niet worden afgespeeld
          </Text>
          <Text style={[styles.description, { color: theme.textSecondary }]}>{description}</Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sluit audiomelding"
          hitSlop={10}
          onPress={() => setDismissedErrorKey(errorKey)}
          style={styles.closeButton}
        >
          <X size={18} color={theme.textMuted} strokeWidth={2} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    zIndex: 40,
    alignItems: "center",
  },
  banner: {
    width: "100%",
    maxWidth: 460,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    ...CARD_SHADOW,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  textWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 18,
  },
  description: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
  },
  closeButton: {
    padding: 4,
    alignItems: "center",
    justifyContent: "center",
  },
});
