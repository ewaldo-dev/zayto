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
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
  testID?: string;
}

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
  testID,
}) => {
  const theme = useSuryoyeTheme();
  const insets = useSafeAreaInsets();

  if (!visible) return null;

  const backgroundColor = tone === "canvas" ? theme.background : theme.surfaceElevated;
  const topPadding = contentPaddingTop ?? (showHandle ? 10 : 16);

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
      <View style={styles.root}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.sheetBackdrop }]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={backdropAccessibilityLabel}
        />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor,
              borderColor: theme.border,
              maxHeight,
              paddingHorizontal: contentPaddingHorizontal,
              paddingTop: topPadding,
              paddingBottom: Math.max(insets.bottom + bottomInsetExtra, minBottomPadding),
            },
            maxWidth !== undefined && {
              width: "100%",
              maxWidth,
              alignSelf: "center",
            },
            sheetStyle,
          ]}
        >
          {showHandle && (
            <View style={styles.handleWrap}>
              <View style={[styles.handleBar, { backgroundColor: theme.sheetHandle }]} />
            </View>
          )}
          {children}
        </View>
      </View>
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
