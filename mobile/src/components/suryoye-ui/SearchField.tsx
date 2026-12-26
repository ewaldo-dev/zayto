import React, { useState } from "react";
import {
  Keyboard,
  Pressable,
  StyleProp,
  StyleSheet,
  TextInput,
  View,
  ViewStyle,
} from "react-native";
import { Search, X } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../theme/colors";
import { RADII } from "../../theme/tokens";
import { SURAYT_FONTS } from "../../theme/typography";

export interface SearchFieldProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  surface?: "elevated" | "surface";
  size?: "md" | "sm";
  dismissOnSubmit?: boolean;
  hapticOnClear?: boolean;
  onClear?: () => void;
  onSubmit?: (value: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  accessibilityLabel?: string;
  clearAccessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Shared search input with a zero-shift focus border, Surayt-safe input
 * flags (no autocorrect/spellcheck/auto-capitalization), and an accessible clear button.
 */
export const SearchField: React.FC<SearchFieldProps> = ({
  value,
  onChangeText,
  placeholder,
  surface = "elevated",
  size = "md",
  dismissOnSubmit = false,
  hapticOnClear = true,
  onClear,
  onSubmit,
  onFocus,
  onBlur,
  accessibilityLabel,
  clearAccessibilityLabel = "Wis zoekopdracht",
  style,
  testID,
}) => {
  const theme = useSuryoyeTheme();
  const [isFocused, setIsFocused] = useState(false);

  const iconSize = size === "sm" ? 15 : 17;
  const clearIconSize = size === "sm" ? 15 : 16;
  const bgColor = surface === "surface" ? theme.surface : theme.surfaceElevated;
  const borderColor = isFocused ? theme.oliveText : theme.inputBorder;
  const iconColor = isFocused ? theme.oliveText : theme.textMuted;

  const handleClear = () => {
    if (hapticOnClear) triggerSelectionHaptic();
    onChangeText("");
    onClear?.();
  };

  return (
    <View
      style={[
        styles.box,
        size === "sm" ? styles.boxSm : styles.boxMd,
        { backgroundColor: bgColor, borderColor },
        style,
      ]}
    >
      <Search size={iconSize} color={iconColor} />
      <TextInput
        testID={testID}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => {
          setIsFocused(true);
          onFocus?.();
        }}
        onBlur={() => {
          setIsFocused(false);
          onBlur?.();
        }}
        onSubmitEditing={() => {
          onSubmit?.(value);
          if (dismissOnSubmit) Keyboard.dismiss();
        }}
        placeholder={placeholder}
        placeholderTextColor={theme.textMuted}
        style={[
          styles.input,
          size === "sm" ? styles.inputSm : styles.inputMd,
          { color: theme.textPrimary },
        ]}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        returnKeyType="search"
        underlineColorAndroid="transparent"
        accessibilityLabel={accessibilityLabel ?? placeholder}
      />
      {value.length > 0 && (
        <Pressable
          onPress={handleClear}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={clearAccessibilityLabel}
          style={styles.clearBtn}
        >
          <X size={clearIconSize} color={theme.textMuted} />
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  box: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: RADII.inner,
    borderWidth: 1.5,
    gap: 8,
    minWidth: 0,
  },
  boxMd: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 44,
  },
  boxSm: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    minHeight: 40,
  },
  input: {
    flex: 1,
    minWidth: 0,
    fontFamily: SURAYT_FONTS.latinRegular,
    paddingVertical: 0,
    textAlignVertical: "center",
  },
  inputMd: {
    fontSize: 14.5,
  },
  inputSm: {
    fontSize: 13.5,
  },
  clearBtn: {
    padding: 2,
    flexShrink: 0,
  },
});
