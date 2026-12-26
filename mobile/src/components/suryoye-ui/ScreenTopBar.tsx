import React from "react";
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { ArrowLeft } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { SURAYT_FONTS } from "../../theme/typography";

export type ScreenTopBarLayout = "inline" | "two-tier";

export interface ScreenTopBarProps {
  title?: string;
  titleAccessory?: React.ReactNode;
  kicker?: string;
  subtitle?: string;
  layout?: ScreenTopBarLayout;
  centered?: boolean;
  onBack: () => void;
  backAccessibilityLabel?: string;
  right?: React.ReactNode;
  bordered?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Shared detail-screen top navigation bar supporting both single-row ("inline")
 * and full-width title ("two-tier") layouts so variable titles never compete
 * horizontally with right-hand action pills. Owns the back-button selection haptic.
 */
export const ScreenTopBar: React.FC<ScreenTopBarProps> = ({
  title,
  titleAccessory,
  kicker,
  subtitle,
  layout = "inline",
  centered = false,
  onBack,
  backAccessibilityLabel = "Terug",
  right,
  bordered = true,
  style,
}) => {
  const theme = useSuryoyeTheme();

  const handleBackPress = () => {
    triggerSelectionHaptic();
    onBack();
  };

  if (layout === "two-tier") {
    const hasSecondRow = Boolean(title) || Boolean(titleAccessory) || Boolean(subtitle);

    return (
      <View
        style={[
          styles.twoTierWrap,
          bordered && {
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: theme.border,
          },
          style,
        ]}
      >
        <View style={[styles.twoTierInner, centered && centeredContentStyle]}>
          <View style={styles.navRow}>
            <Pressable
              onPress={handleBackPress}
              hitSlop={10}
              style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.65 : 1 }]}
              accessibilityRole="button"
              accessibilityLabel={backAccessibilityLabel}
            >
              <ArrowLeft size={22} color={theme.textPrimary} />
            </Pressable>

            {Boolean(kicker) ? (
              <Text style={[styles.kicker, styles.twoTierKicker, { color: theme.primaryText }]}>
                {kicker}
              </Text>
            ) : (
              <View style={styles.kickerSpacer} />
            )}

            {right ? <View style={styles.rightSlot}>{right}</View> : null}
          </View>

          {hasSecondRow && (
            <View style={styles.twoTierTitleWrap}>
              {(Boolean(title) || Boolean(titleAccessory)) && (
                <View style={styles.titleRow}>
                  {Boolean(title) && (
                    <Text style={[styles.twoTierTitle, { color: theme.textPrimary }]}>{title}</Text>
                  )}
                  {titleAccessory}
                </View>
              )}
              {Boolean(subtitle) && (
                <Text style={[styles.subtitle, { color: theme.textMuted }]}>{subtitle}</Text>
              )}
            </View>
          )}
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.topBar,
        bordered && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: theme.border,
        },
        style,
      ]}
    >
      <View style={[styles.inlineInner, centered && centeredContentStyle]}>
        <Pressable
          onPress={handleBackPress}
          hitSlop={10}
          style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.65 : 1 }]}
          accessibilityRole="button"
          accessibilityLabel={backAccessibilityLabel}
        >
          <ArrowLeft size={22} color={theme.textPrimary} />
        </Pressable>

        <View style={styles.meta}>
          {Boolean(kicker) && (
            <Text style={[styles.kicker, { color: theme.primaryText }]}>{kicker}</Text>
          )}
          {(Boolean(title) || Boolean(titleAccessory)) && (
            <View style={styles.titleRow}>
              {Boolean(title) && (
                <Text style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>
              )}
              {titleAccessory}
            </View>
          )}
          {Boolean(subtitle) && (
            <Text style={[styles.subtitle, { color: theme.textMuted }]}>{subtitle}</Text>
          )}
        </View>

        {right ? <View style={styles.rightSlot}>{right}</View> : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  topBar: {
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  inlineInner: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    columnGap: 10,
    rowGap: 8,
  },
  twoTierWrap: {
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  twoTierInner: {
    width: "100%",
  },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    columnGap: 8,
    rowGap: 8,
  },
  backBtn: {
    padding: 4,
    marginLeft: -4,
    flexShrink: 0,
  },
  meta: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 120,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    columnGap: 8,
    rowGap: 2,
  },
  kicker: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10.5,
    letterSpacing: 0.7,
    textTransform: "uppercase",
  },
  twoTierKicker: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 96,
  },
  kickerSpacer: {
    flexGrow: 1,
    minWidth: 16,
  },
  rightSlot: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    columnGap: 6,
    rowGap: 8,
    flexShrink: 0,
  },
  twoTierTitleWrap: {
    marginTop: 6,
    gap: 2,
  },
  twoTierTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 17,
    lineHeight: 23,
    flexShrink: 1,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 17,
    flexShrink: 1,
  },
  subtitle: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
  },
});
