import React from "react";
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { cleanSertoDisplay } from "../../engine/suraytLinguistics";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../theme/colors";
import {
  getSertoTextStyle,
  padSertoText,
  SURAYT_FONTS,
  TypographyVariant,
} from "../../theme/typography";
import { AudioIconButton, AudioIconButtonProps } from "./AudioIconButton";

export type WordListRowSertoPosition = "trailing" | "leading" | "inline-top";

export interface WordListRowProps {
  primaryText: string;
  secondaryText?: string | null;
  serto?: string | null;
  cleanSerto?: boolean;
  sertoPosition?: WordListRowSertoPosition;
  sertoVariant?: TypographyVariant;
  audio?: AudioIconButtonProps;
  onPress?: () => void;
  haptic?: boolean;
  accessibilityLabel?: string;
  trailing?: React.ReactNode;
  showDivider?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Shared bilingual word/glossary/character list row enforcing Serto typography
 * invariants via `getSertoTextStyle()` (NotoSansSyriacWestern-Regular, 1.55x lineHeight,
 * includeFontPadding, horizontal padding) and `padSertoText()`.
 * Uses sibling `<Pressable>` + `<AudioIconButton>` when both `onPress` and `audio`
 * are supplied so nested pressables are never rendered.
 */
export const WordListRow: React.FC<WordListRowProps> = ({
  primaryText,
  secondaryText,
  serto,
  cleanSerto = true,
  sertoPosition = "trailing",
  sertoVariant = "md",
  audio,
  onPress,
  haptic = false,
  accessibilityLabel,
  trailing,
  showDivider = true,
  style,
  testID,
}) => {
  const theme = useSuryoyeTheme();
  const displaySerto = serto ? padSertoText(cleanSerto ? cleanSertoDisplay(serto) : serto) : "";
  const sertoStyle = getSertoTextStyle(sertoVariant);

  const dividerStyle = showDivider
    ? {
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: theme.border,
      }
    : undefined;

  const sertoNode = displaySerto ? (
    <Text
      style={[
        sertoStyle,
        styles.sertoBase,
        sertoPosition === "leading" && styles.sertoLeading,
        {
          color: sertoPosition === "leading" ? theme.primaryText : theme.textPrimary,
        },
      ]}
    >
      {displaySerto}
    </Text>
  ) : null;

  const bodyNode =
    sertoPosition === "inline-top" ? (
      <View style={styles.textWrap}>
        <View style={styles.inlineTopRow}>
          <Text style={[styles.primaryText, styles.inlinePrimary, { color: theme.textPrimary }]}>
            {primaryText}
          </Text>
          {sertoNode}
        </View>
        {Boolean(secondaryText) && (
          <Text style={[styles.secondaryText, { color: theme.textSecondary }]}>
            {secondaryText}
          </Text>
        )}
      </View>
    ) : (
      <>
        {sertoPosition === "leading" && sertoNode}
        <View style={styles.textWrap}>
          <Text style={[styles.primaryText, { color: theme.textPrimary }]}>{primaryText}</Text>
          {Boolean(secondaryText) && (
            <Text style={[styles.secondaryText, { color: theme.textSecondary }]}>
              {secondaryText}
            </Text>
          )}
        </View>
        {sertoPosition === "trailing" && sertoNode}
      </>
    );

  const handleRowPress = () => {
    if (!onPress) return;
    if (haptic) triggerSelectionHaptic();
    onPress();
  };

  const hasSiblingInteractive = Boolean(onPress && audio?.onPress);

  if (onPress && !hasSiblingInteractive) {
    return (
      <Pressable
        testID={testID}
        onPress={handleRowPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [styles.row, dividerStyle, { opacity: pressed ? 0.72 : 1 }, style]}
      >
        {bodyNode}
        {audio ? <AudioIconButton {...audio} /> : null}
        {trailing}
      </Pressable>
    );
  }

  return (
    <View testID={testID} style={[styles.row, dividerStyle, style]}>
      {hasSiblingInteractive ? (
        <Pressable
          onPress={handleRowPress}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          style={({ pressed }) => [styles.mainPressable, { opacity: pressed ? 0.72 : 1 }]}
        >
          {bodyNode}
        </Pressable>
      ) : (
        bodyNode
      )}
      {audio ? <AudioIconButton {...audio} /> : null}
      {trailing}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 11,
    gap: 10,
  },
  mainPressable: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  textWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  inlineTopRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    columnGap: 8,
    rowGap: 2,
  },
  primaryText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
    flexShrink: 1,
  },
  inlinePrimary: {
    flexShrink: 1,
  },
  secondaryText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    flexShrink: 1,
  },
  sertoBase: {
    textAlign: "right",
    writingDirection: "rtl",
    flexShrink: 0,
  },
  sertoLeading: {
    minWidth: 40,
    textAlign: "center",
  },
});
