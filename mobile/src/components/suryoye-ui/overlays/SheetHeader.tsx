import React from "react";
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { X } from "lucide-react-native";
import { useSuryoyeTheme } from "@/theme/colors";
import { SURAYT_FONTS } from "@/theme/typography";
import { Pill } from "../controls/Pill";

export interface SheetHeaderPill {
  label: string;
  tone?: "olive" | "primary" | "neutral";
}

export interface SheetHeaderProps {
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  pill?: SheetHeaderPill;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  onClose: () => void;
  closeDisabled?: boolean;
  closeAccessibilityLabel?: string;
  closeVariant?: "circle" | "plain";
  bordered?: boolean;
  titleAccessibilityRole?: "header";
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/**
 * Shared bottom-sheet header supporting title, subtitle, optional icon/pill,
 * custom leading/trailing controls, and an anti-truncation close button.
 */
export const SheetHeader: React.FC<SheetHeaderProps> = ({
  title,
  subtitle,
  icon,
  pill,
  leading,
  trailing,
  onClose,
  closeDisabled = false,
  closeAccessibilityLabel = "Sluiten",
  closeVariant = "circle",
  bordered = false,
  titleAccessibilityRole,
  style,
  children,
}) => {
  const theme = useSuryoyeTheme();

  const isSimpleTitleOnly = Boolean(title) && !subtitle && !pill && !icon && !leading;

  return (
    <View
      style={[
        styles.wrapper,
        bordered && [styles.borderedWrapper, { borderBottomColor: theme.border }],
        style,
      ]}
    >
      <View style={styles.row}>
        {leading ? (
          <View style={styles.leadingWrap}>{leading}</View>
        ) : isSimpleTitleOnly ? (
          <Text
            style={[styles.title, styles.titleFlex, { color: theme.textPrimary }]}
            accessibilityRole={titleAccessibilityRole}
          >
            {title}
          </Text>
        ) : (
          <View style={styles.titleCol}>
            <View style={styles.titleRow}>
              {icon}
              {Boolean(title) && (
                <Text
                  style={[styles.title, styles.titleShrink, { color: theme.textPrimary }]}
                  accessibilityRole={titleAccessibilityRole}
                >
                  {title}
                </Text>
              )}
            </View>
            {(Boolean(subtitle) || Boolean(pill)) && (
              <View style={styles.subRow}>
                {Boolean(subtitle) && (
                  <Text style={[styles.subtitle, { color: theme.textSecondary }]}>{subtitle}</Text>
                )}
                {pill && <Pill label={pill.label} tone={pill.tone ?? "olive"} size="xs" />}
              </View>
            )}
          </View>
        )}

        <View style={styles.actions}>
          {trailing}
          <Pressable
            onPress={onClose}
            disabled={closeDisabled}
            hitSlop={trailing ? { top: 10, bottom: 10, left: 4, right: 10 } : 10}
            accessibilityRole="button"
            accessibilityLabel={closeAccessibilityLabel}
            accessibilityState={{ disabled: closeDisabled }}
            style={[
              styles.closeBtnBase,
              closeVariant === "circle"
                ? [
                    styles.closeBtnCircle,
                    { backgroundColor: closeDisabled ? theme.disabledSurface : theme.surface },
                  ]
                : styles.closeBtnPlain,
            ]}
          >
            <X
              size={closeVariant === "circle" ? 18 : 20}
              color={closeDisabled ? theme.disabledText : theme.textSecondary}
            />
          </Pressable>
        </View>
      </View>

      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 14,
  },
  borderedWrapper: {
    marginBottom: 0,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  leadingWrap: {
    flex: 1,
    minWidth: 0,
    alignItems: "flex-start",
  },
  titleCol: {
    flex: 1,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 17,
  },
  titleFlex: {
    flex: 1,
    minWidth: 0,
  },
  titleShrink: {
    flexShrink: 1,
  },
  subRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 3,
  },
  subtitle: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    flexShrink: 1,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  closeBtnBase: {
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  closeBtnCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  closeBtnPlain: {
    minWidth: 32,
    minHeight: 32,
  },
});
