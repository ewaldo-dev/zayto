import React from "react";
import {
  DimensionValue,
  Modal,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useKeyboardHeight } from "../../hooks/useKeyboardHeight";
import { useSuryoyeTheme } from "../../theme/colors";
import { RADII } from "../../theme/tokens";

export type BottomSheetTone = "elevated" | "canvas";

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxHeight?: DimensionValue;
  tone?: BottomSheetTone;
  showHandle?: boolean;
  animationType?: "fade" | "slide" | "none";
  backdropAccessibilityLabel?: string;
  contentPaddingHorizontal?: number;
  contentPaddingTop?: number;
  bottomInsetExtra?: number;
  minBottomPadding?: number;
  maxWidth?: number;
  sheetStyle?: StyleProp<ViewStyle>;
  /**
   * Set to true for modal sheets containing a TextInput so Android and iOS
   * lift the sheet above the soft keyboard using `useKeyboardHeight({ insideModal: true })`.
   */
  keyboardAware?: boolean;
  testID?: string;
}

interface SheetShellProps {
  onClose: () => void;
  backdropColor: string;
  backdropAccessibilityLabel: string;
  sheetBaseStyle: StyleProp<ViewStyle>[];
  baseBottomPadding: number;
  showHandle: boolean;
  handleColor: string;
  children: React.ReactNode;
}

/**
 * Module-level keyboard-aware sheet shell for Android/iOS `<Modal>` windows.
 * Keeps `onLayout` on `rootRef` (never on the animated `containerRef`) and owns
 * `paddingBottom` solely in `useAnimatedStyle` so base padding is never doubled.
 */
const KeyboardAwareSheetShell: React.FC<SheetShellProps> = ({
  onClose,
  backdropColor,
  backdropAccessibilityLabel,
  sheetBaseStyle,
  baseBottomPadding,
  showHandle,
  handleColor,
  children,
}) => {
  const { keyboardHeightSv, onContainerLayout, containerRef, rootRef } = useKeyboardHeight({
    insideModal: true,
  });

  const animatedBottomStyle = useAnimatedStyle(
    () => ({
      paddingBottom: baseBottomPadding + keyboardHeightSv.value,
    }),
    [baseBottomPadding]
  );

  return (
    <View ref={rootRef} collapsable={false} style={styles.root} onLayout={onContainerLayout}>
      <Pressable
        style={[StyleSheet.absoluteFill, { backgroundColor: backdropColor }]}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={backdropAccessibilityLabel}
      />

      <Animated.View
        ref={containerRef}
        collapsable={false}
        style={[...sheetBaseStyle, animatedBottomStyle]}
      >
        {showHandle && (
          <View style={styles.handleWrap}>
            <View style={[styles.handleBar, { backgroundColor: handleColor }]} />
          </View>
        )}
        {children}
      </Animated.View>
    </View>
  );
};

/**
 * Shared bottom-sheet modal shell with a detached sibling backdrop (preventing
 * Android touch interception on inner ScrollViews and FlatLists), unified
 * translucent Android system bars, safe-area bottom padding, and exact flex
 * shrinkage so inner FlatLists never collapse on Android or iOS.
 */
export const BottomSheet: React.FC<BottomSheetProps> = ({
  visible,
  onClose,
  children,
  maxHeight = "84%",
  tone = "elevated",
  showHandle = true,
  animationType = "fade",
  backdropAccessibilityLabel = "Sluit venster",
  contentPaddingHorizontal = 18,
  contentPaddingTop,
  bottomInsetExtra = 18,
  minBottomPadding = 24,
  maxWidth,
  sheetStyle,
  keyboardAware = false,
  testID,
}) => {
  const theme = useSuryoyeTheme();
  const insets = useSafeAreaInsets();

  if (!visible) return null;

  const backgroundColor = tone === "canvas" ? theme.background : theme.surfaceElevated;
  const topPadding = contentPaddingTop ?? (showHandle ? 10 : 16);
  const baseBottomPadding = Math.max(insets.bottom + bottomInsetExtra, minBottomPadding);

  const sheetBaseStyle: StyleProp<ViewStyle>[] = [
    styles.sheet,
    {
      backgroundColor,
      borderColor: theme.border,
      maxHeight,
      paddingHorizontal: contentPaddingHorizontal,
      paddingTop: topPadding,
    },
    maxWidth !== undefined && {
      width: "100%",
      maxWidth,
      alignSelf: "center",
    },
    sheetStyle,
  ];

  return (
    <Modal
      testID={testID}
      visible
      transparent
      animationType={animationType}
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      {keyboardAware ? (
        <KeyboardAwareSheetShell
          onClose={onClose}
          backdropColor={theme.sheetBackdrop}
          backdropAccessibilityLabel={backdropAccessibilityLabel}
          sheetBaseStyle={sheetBaseStyle}
          baseBottomPadding={baseBottomPadding}
          showHandle={showHandle}
          handleColor={theme.sheetHandle}
        >
          {children}
        </KeyboardAwareSheetShell>
      ) : (
        <View style={styles.root}>
          <Pressable
            style={[StyleSheet.absoluteFill, { backgroundColor: theme.sheetBackdrop }]}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={backdropAccessibilityLabel}
          />

          <View style={[...sheetBaseStyle, { paddingBottom: baseBottomPadding }]}>
            {showHandle && (
              <View style={styles.handleWrap}>
                <View style={[styles.handleBar, { backgroundColor: theme.sheetHandle }]} />
              </View>
            )}
            {children}
          </View>
        </View>
      )}
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sheet: {
    flexShrink: 1,
    borderTopLeftRadius: RADII.sheetTop,
    borderTopRightRadius: RADII.sheetTop,
    borderTopWidth: 1,
    overflow: "hidden",
  },
  handleWrap: {
    alignItems: "center",
    paddingBottom: 10,
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: RADII.pill,
  },
});
