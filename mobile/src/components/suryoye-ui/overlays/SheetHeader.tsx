import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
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
  bordered?: boolean;
  titleAccessibilityRole?: "header";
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
  bordered = false,
  titleAccessibilityRole,
  children,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <View
      style={[
        styles.wrapper,
        bordered && [styles.borderedWrapper, { borderBottomColor: theme.border }],
      ]}
    >
      <View style={styles.row}>
        {leading ? (
          <View style={styles.leadingWrap}>{leading}</View>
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
            accessibilityRole="button"
            accessibilityLabel={closeAccessibilityLabel}
            accessibilityState={{ disabled: closeDisabled }}
            style={styles.closeBtn}
          >
            <View
              style={[
                styles.closeCircle,
                { backgroundColor: closeDisabled ? theme.disabledSurface : theme.surface },
              ]}
            >
              <X size={18} color={closeDisabled ? theme.disabledText : theme.textSecondary} />
            </View>
          </Pressable>
        </View>
      </View>

      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 8,
  },
  borderedWrapper: {
    marginBottom: 12,
    paddingBottom: 8,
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
    minHeight: 44,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  titleCol: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    justifyContent: "center",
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
  /** A real 44pt target (web ignores hitSlop); the margin keeps the circle on the content edge. */
  closeBtn: {
    width: 44,
    height: 44,
    marginRight: -6,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  closeCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
});
