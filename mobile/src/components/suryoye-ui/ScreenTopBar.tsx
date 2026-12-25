import React from "react";
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { ArrowLeft } from "lucide-react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";

export interface ScreenTopBarProps {
  title: string;
  subtitle?: string;
  onBack: () => void;
  backAccessibilityLabel?: string;
  right?: React.ReactNode;
  bordered?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Shared detail-screen top navigation bar with back button, wrapping title/subtitle
 * column, and an optional right-side action slot.
 */
export const ScreenTopBar: React.FC<ScreenTopBarProps> = ({
  title,
  subtitle,
  onBack,
  backAccessibilityLabel = "Terug",
  right,
  bordered = true,
  style,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <View
      style={[
        styles.topBar,
        bordered && { borderBottomWidth: 1, borderBottomColor: theme.border },
        style,
      ]}
    >
      <Pressable
        onPress={onBack}
        hitSlop={10}
        style={styles.backBtn}
        accessibilityRole="button"
        accessibilityLabel={backAccessibilityLabel}
      >
        <ArrowLeft size={22} color={theme.textPrimary} />
      </Pressable>

      <View style={styles.meta}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>
        {Boolean(subtitle) && (
          <Text style={[styles.subtitle, { color: theme.textMuted }]}>{subtitle}</Text>
        )}
      </View>

      {right}
    </View>
  );
};

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  backBtn: {
    padding: 4,
    flexShrink: 0,
  },
  meta: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 17,
  },
  subtitle: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
  },
});
