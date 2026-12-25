import React from "react";
import { Pressable, StyleProp, StyleSheet, ViewStyle } from "react-native";
import { Delete } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../theme/colors";

/**
 * Explicit LTR/RTL flow direction styles for interactive Serto/Surayt builders.
 * Relies on `I18nManager.allowRTL(false)` at app startup so `row-reverse` always
 * flows physically right-to-left even on devices with RTL system locales.
 */
export const BUILDER_DIRECTION_STYLES = StyleSheet.create({
  rowLtr: {
    flexDirection: "row",
  },
  rowReverse: {
    flexDirection: "row-reverse",
  },
});

interface BuilderKeycapProps {
  testID?: string;
  accessibilityLabel?: string;
  used: boolean;
  disabled?: boolean;
  dimmed?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * Shared tactile bank keycap used by both `SentenceWordBuilder` and `SertoTileBuilder`.
 * Provides consistent press depression, haptics, and used/disabled contrast feedback.
 */
export const BuilderKeycap: React.FC<BuilderKeycapProps> = ({
  testID,
  accessibilityLabel,
  used,
  disabled = false,
  dimmed = false,
  onPress,
  style,
  children,
}) => {
  const theme = useSuryoyeTheme();
  const isInteractive = !disabled && !used;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !isInteractive }}
      disabled={!isInteractive}
      onPress={() => {
        triggerSelectionHaptic();
        onPress();
      }}
      style={({ pressed }) => [
        styles.keycap,
        {
          backgroundColor: used ? theme.surface : theme.surfaceElevated,
          borderColor: theme.border,
          opacity: used ? 0.25 : dimmed ? 0.55 : pressed && isInteractive ? 0.8 : 1,
          transform: [{ translateY: pressed && isInteractive ? 2 : 0 }],
        },
        style,
      ]}
    >
      {children}
    </Pressable>
  );
};

interface BuilderBackspaceButtonProps {
  testID?: string;
  accessibilityLabel: string;
  hidden?: boolean;
  disabled?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Shared backspace action button for interactive builders.
 * When `hidden` is true, stays mounted with `opacity: 0` and `disabled` so the parent row
 * preserves its exact height and alignment without layout jumps on pick/submit.
 */
export const BuilderBackspaceButton: React.FC<BuilderBackspaceButtonProps> = ({
  testID,
  accessibilityLabel,
  hidden = false,
  disabled = false,
  onPress,
  style,
}) => {
  const theme = useSuryoyeTheme();
  const isDisabled = hidden || disabled;

  return (
    <Pressable
      testID={testID}
      onPress={() => {
        triggerSelectionHaptic();
        onPress();
      }}
      disabled={isDisabled}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
      style={({ pressed }) => [
        styles.backspaceBtn,
        { opacity: hidden ? 0 : pressed && !isDisabled ? 0.65 : 1 },
        style,
      ]}
    >
      <Delete size={18} color={theme.textSecondary} />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  keycap: {
    borderWidth: 1,
    borderBottomWidth: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  backspaceBtn: {
    padding: 6,
    minWidth: 32,
    minHeight: 32,
    alignItems: "center",
    justifyContent: "center",
  },
});
