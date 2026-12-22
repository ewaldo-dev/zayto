import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ArrowLeft } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useSuryoyeTheme } from "../../../theme/colors";
import { centeredContentStyle } from "../../../theme/layout";
import { SURAYT_FONTS } from "../../../theme/typography";

interface SettingsTopBarProps {
  title: string;
  subtitle?: string;
  onBack: () => void;
}

/**
 * Shared sub-screen header matching Zayto's custom ArrowLeft navigation bar.
 */
export function SettingsTopBar({ title, subtitle, onBack }: SettingsTopBarProps) {
  const theme = useSuryoyeTheme();

  const handleBack = () => {
    void Haptics.selectionAsync();
    onBack();
  };

  return (
    <View style={[styles.outer, { borderBottomColor: theme.border }]}>
      <View style={styles.inner}>
        <Pressable
          onPress={handleBack}
          style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.7 : 1 }]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Terug"
        >
          <ArrowLeft size={22} color={theme.textPrimary} />
        </Pressable>
        <View style={styles.titleWrap}>
          <Text style={[styles.title, { color: theme.textPrimary }]} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: theme.textMuted }]} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    borderBottomWidth: 1,
  },
  inner: {
    ...centeredContentStyle,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 19,
  },
  subtitle: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    marginTop: 1,
  },
});
