import { useContext, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { AlertTriangle, ExternalLink, RotateCcw } from "lucide-react-native";
import { LEGAL_URLS } from "../../core/config/legalUrls";
import { SURYOYE_PALETTE, useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";

const FALLBACK_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

export interface AppErrorViewProps {
  title: string;
  description: string;
  onRetry: () => void;
  retryLabel?: string;
  showSupportLink?: boolean;
  fontsLoaded?: boolean;
}

/**
 * Shared Dutch fallback view for unrecoverable route/root errors and DB startup failures.
 * Uses Zayto's SuryoyePalette with WCAG AA contrast and >= 48dp touch targets.
 * Safely tolerates missing SafeAreaProvider context during root error recovery.
 */
export function AppErrorView({
  title,
  description,
  onRetry,
  retryLabel = "Opnieuw proberen",
  showSupportLink = false,
  fontsLoaded = true,
}: AppErrorViewProps) {
  const theme = useSuryoyeTheme() ?? SURYOYE_PALETTE.light;
  const insets = useContext(SafeAreaInsetsContext) ?? FALLBACK_INSETS;
  const [supportOpenFailed, setSupportOpenFailed] = useState(false);

  const handleRetry = () => {
    triggerSelectionHaptic();
    setSupportOpenFailed(false);
    onRetry();
  };

  const handleOpenSupport = () => {
    setSupportOpenFailed(false);
    // Keep core Linking.openURL here as a safer fallback during error recovery.
    void Linking.openURL(LEGAL_URLS.support).catch((err) => {
      console.warn("Failed to open support URL:", err);
      setSupportOpenFailed(true);
    });
  };

  const titleFont = fontsLoaded ? SURAYT_FONTS.latinBold : undefined;
  const bodyFont = fontsLoaded ? SURAYT_FONTS.latinRegular : undefined;
  const buttonFont = fontsLoaded ? SURAYT_FONTS.latinBold : undefined;

  return (
    <View
      style={[
        styles.safeArea,
        {
          backgroundColor: theme.background,
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <View style={styles.container}>
        <View style={[styles.iconBadge, { backgroundColor: theme.primarySoft }]}>
          <AlertTriangle size={32} color={theme.errorText} />
        </View>

        <Text style={[styles.title, { color: theme.textPrimary, fontFamily: titleFont }]}>
          {title}
        </Text>
        <Text style={[styles.description, { color: theme.textSecondary, fontFamily: bodyFont }]}>
          {description}
        </Text>

        <Pressable
          onPress={handleRetry}
          accessibilityRole="button"
          accessibilityLabel={retryLabel}
          style={({ pressed }) => [
            styles.primaryButton,
            { backgroundColor: theme.primary, opacity: pressed ? 0.88 : 1 },
          ]}
        >
          <RotateCcw size={18} color={theme.onPrimary} />
          <Text
            style={[styles.primaryButtonText, { color: theme.onPrimary, fontFamily: buttonFont }]}
          >
            {retryLabel}
          </Text>
        </Pressable>

        {showSupportLink ? (
          <Pressable
            onPress={handleOpenSupport}
            accessibilityRole="link"
            accessibilityLabel="Hulp en contact openen in de browser"
            style={({ pressed }) => [styles.supportButton, { opacity: pressed ? 0.72 : 1 }]}
          >
            <Text
              style={[styles.supportText, { color: theme.primaryText, fontFamily: buttonFont }]}
            >
              Hulp en contact
            </Text>
            <ExternalLink size={16} color={theme.primaryText} />
          </Pressable>
        ) : null}

        {supportOpenFailed ? (
          <Text style={[styles.supportError, { color: theme.errorText, fontFamily: bodyFont }]}>
            De supportpagina kon niet worden geopend. Probeer het later opnieuw.
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  container: {
    width: "100%",
    maxWidth: 420,
    alignItems: "center",
    paddingHorizontal: 28,
    paddingVertical: 24,
  },
  iconBadge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  title: {
    fontSize: 22,
    lineHeight: 30,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 10,
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    marginBottom: 28,
  },
  primaryButton: {
    width: "100%",
    minHeight: 48,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 13,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: "700",
  },
  supportButton: {
    marginTop: 12,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  supportText: {
    fontSize: 15,
    fontWeight: "700",
  },
  supportError: {
    marginTop: 8,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
});
