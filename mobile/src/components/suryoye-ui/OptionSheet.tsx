import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";
import { BottomSheet } from "./BottomSheet";
import { SheetHeader } from "./SheetHeader";

export interface OptionSheetProps {
  visible: boolean;
  title: string;
  hint?: string;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Shared bottom-sheet shell for option lists with uniform spacing, hint typography, and header.
 */
export const OptionSheet: React.FC<OptionSheetProps> = ({
  visible,
  title,
  hint,
  onClose,
  children,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      scrollable
      maxWidth={540}
      contentPaddingHorizontal={20}
      minBottomPadding={28}
      header={<SheetHeader title={title} closeVariant="plain" onClose={onClose} />}
    >
      <View style={styles.content}>
        {Boolean(hint) && (
          <Text style={[styles.hint, { color: theme.textSecondary }]}>{hint}</Text>
        )}
        {children}
      </View>
    </BottomSheet>
  );
};

export interface OptionSheetSectionProps {
  label?: string;
  hint?: string;
  children: React.ReactNode;
}

/**
 * Labelled option group inside an OptionSheet with optional section hint.
 */
export const OptionSheetSection: React.FC<OptionSheetSectionProps> = ({
  label,
  hint,
  children,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <View style={styles.section}>
      {Boolean(label) && (
        <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>{label}</Text>
      )}
      {Boolean(hint) && (
        <Text style={[styles.sectionHint, { color: theme.textSecondary }]}>{hint}</Text>
      )}
      <View style={styles.optionGroup}>{children}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  content: {
    gap: 12,
  },
  hint: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12.5,
    lineHeight: 18,
  },
  section: {
    gap: 8,
  },
  sectionLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 0.9,
  },
  sectionHint: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
  },
  optionGroup: {
    gap: 8,
  },
});
