import React from "react";
import {
  DimensionValue,
  Modal,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { useKeyboardHeight } from "@/hooks/useKeyboardHeight";
import { useSuryoyeTheme } from "@/theme/colors";
import { RADII } from "@/theme/tokens";

export type BottomSheetTone = "elevated" | "canvas";

export interface BottomSheetContentMetrics {
  bottomPadding: number;
  isKeyboardVisible: boolean;
}

export type BottomSheetChildren =
  React.ReactNode | ((metrics: BottomSheetContentMetrics) => React.ReactNode);

function renderSheetChildren(
  children: BottomSheetChildren,
  metrics: BottomSheetContentMetrics
): React.ReactNode {
  return typeof children === "function" ? children(metrics) : children;
}

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  children: BottomSheetChildren;
  /** Optional sticky header rendered below the handle and above the scrollable body. */
  header?: React.ReactNode;
  /** When true, wraps children in a nested-scroll-safe ScrollView with visible scrollbar. */
  scrollable?: boolean;
  /**
   * When true (with `scrollable={false}`), omits bottom safe-area padding from the outer
   * sheet container so a custom inner ScrollView/FlatList can apply `metrics.bottomPadding`
   * via render-prop children and scroll cleanly behind the bottom inset.
   */
  ownBottomPadding?: boolean;
  /** Optional contentContainerStyle applied to the built-in ScrollView (before safe-area paddingBottom). */
  scrollContentContainerStyle?: StyleProp<ViewStyle>;
  /** When true, blocks backdrop taps and Android hardware back dismissal. */
  dismissDisabled?: boolean;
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
  dismissDisabled: boolean;
  backdropColor: string;
  backdropAccessibilityLabel: string;
  rootSafeStyle: ViewStyle;
  sheetBaseStyle: StyleProp<ViewStyle>[];
  baseBottomPadding: number;
  bottomInsetExtra: number;
  scrollable: boolean;
  ownBottomPadding: boolean;
  scrollContentContainerStyle?: StyleProp<ViewStyle>;
  header?: React.ReactNode;
  showHandle: boolean;
  handleColor: string;
  children: BottomSheetChildren;
}

/**
 * Module-level keyboard-aware sheet shell for Android/iOS `<Modal>` windows.
 * Keeps `onLayout` on `rootRef` (never on the animated `containerRef`) and owns
 * `paddingBottom` solely in `useAnimatedStyle` without double-counting `insets.bottom`.
 */
const KeyboardAwareSheetShell: React.FC<SheetShellProps> = ({
  onClose,
  dismissDisabled,
  backdropColor,
  backdropAccessibilityLabel,
  rootSafeStyle,
  sheetBaseStyle,
  baseBottomPadding,
  bottomInsetExtra,
  scrollable,
  ownBottomPadding,
  scrollContentContainerStyle,
  header,
  showHandle,
  handleColor,
  children,
}) => {
  const { keyboardHeightSv, isKeyboardVisible, onContainerLayout, containerRef, rootRef } =
    useKeyboardHeight({
      insideModal: true,
    });

  const delegateBottomPadding = scrollable || ownBottomPadding;

  const animatedBottomStyle = useAnimatedStyle(() => {
    if (delegateBottomPadding) {
      return { paddingBottom: keyboardHeightSv.value };
    }
    const base = isKeyboardVisible ? bottomInsetExtra : baseBottomPadding;
    return {
      paddingBottom: Math.max(base, keyboardHeightSv.value + bottomInsetExtra),
    };
  }, [baseBottomPadding, bottomInsetExtra, delegateBottomPadding, isKeyboardVisible]);

  const innerBottomPadding = isKeyboardVisible ? bottomInsetExtra : baseBottomPadding;
  const effectiveMaxHeight: DimensionValue | undefined = isKeyboardVisible ? "100%" : undefined;
  const metrics: BottomSheetContentMetrics = {
    bottomPadding: innerBottomPadding,
    isKeyboardVisible,
  };

  return (
    <View
      ref={rootRef}
      collapsable={false}
      style={[styles.root, rootSafeStyle]}
      onLayout={onContainerLayout}
    >
      <Pressable
        style={[StyleSheet.absoluteFill, { backgroundColor: backdropColor }]}
        onPress={onClose}
        disabled={dismissDisabled}
        accessibilityRole="button"
        accessibilityLabel={backdropAccessibilityLabel}
        accessibilityState={{ disabled: dismissDisabled }}
      />

      <Animated.View
        ref={containerRef}
        collapsable={false}
        style={[
          ...sheetBaseStyle,
          effectiveMaxHeight !== undefined && { maxHeight: effectiveMaxHeight },
          animatedBottomStyle,
        ]}
      >
        {showHandle && (
          <View style={styles.handleWrap}>
            <View style={[styles.handleBar, { backgroundColor: handleColor }]} />
          </View>
        )}
        {header}
        {scrollable ? (
          <ScrollView
            style={styles.scrollBody}
            contentContainerStyle={[
              scrollContentContainerStyle,
              { paddingBottom: innerBottomPadding },
            ]}
            showsVerticalScrollIndicator
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {renderSheetChildren(children, metrics)}
          </ScrollView>
        ) : (
          renderSheetChildren(children, metrics)
        )}
      </Animated.View>
    </View>
  );
};

interface BottomSheetContentProps {
  onClose: () => void;
  dismissDisabled: boolean;
  header?: React.ReactNode;
  scrollable: boolean;
  ownBottomPadding: boolean;
  scrollContentContainerStyle?: StyleProp<ViewStyle>;
  maxHeight: DimensionValue;
  tone: BottomSheetTone;
  showHandle: boolean;
  backdropAccessibilityLabel: string;
  contentPaddingHorizontal: number;
  contentPaddingTop?: number;
  bottomInsetExtra: number;
  minBottomPadding: number;
  maxWidth?: number;
  sheetStyle?: StyleProp<ViewStyle>;
  keyboardAware: boolean;
  children: BottomSheetChildren;
}

/**
 * Rendered inside a modal-local SafeAreaProvider so Android `<Modal>` dialogs
 * read their own WindowInsets (3-button nav bar, cutouts, landscape edges).
 */
const BottomSheetContent: React.FC<BottomSheetContentProps> = ({
  onClose,
  dismissDisabled,
  header,
  scrollable,
  ownBottomPadding,
  scrollContentContainerStyle,
  maxHeight,
  tone,
  showHandle,
  backdropAccessibilityLabel,
  contentPaddingHorizontal,
  contentPaddingTop,
  bottomInsetExtra,
  minBottomPadding,
  maxWidth,
  sheetStyle,
  keyboardAware,
  children,
}) => {
  const theme = useSuryoyeTheme();
  const insets = useSafeAreaInsets();

  const backgroundColor = tone === "canvas" ? theme.background : theme.surfaceElevated;
  const topPadding = contentPaddingTop ?? (showHandle ? 10 : 16);
  const baseBottomPadding = Math.max(insets.bottom + bottomInsetExtra, minBottomPadding);
  const delegateBottomPadding = scrollable || ownBottomPadding;

  const rootSafeStyle: ViewStyle = {
    paddingTop: Math.max(insets.top + 12, 24),
    paddingLeft: insets.left,
    paddingRight: insets.right,
  };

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

  if (keyboardAware) {
    return (
      <KeyboardAwareSheetShell
        onClose={onClose}
        dismissDisabled={dismissDisabled}
        backdropColor={theme.sheetBackdrop}
        backdropAccessibilityLabel={backdropAccessibilityLabel}
        rootSafeStyle={rootSafeStyle}
        sheetBaseStyle={sheetBaseStyle}
        baseBottomPadding={baseBottomPadding}
        bottomInsetExtra={bottomInsetExtra}
        scrollable={scrollable}
        ownBottomPadding={ownBottomPadding}
        scrollContentContainerStyle={scrollContentContainerStyle}
        header={header}
        showHandle={showHandle}
        handleColor={theme.sheetHandle}
      >
        {children}
      </KeyboardAwareSheetShell>
    );
  }

  const metrics: BottomSheetContentMetrics = {
    bottomPadding: baseBottomPadding,
    isKeyboardVisible: false,
  };

  return (
    <View style={[styles.root, rootSafeStyle]}>
      <Pressable
        style={[StyleSheet.absoluteFill, { backgroundColor: theme.sheetBackdrop }]}
        onPress={onClose}
        disabled={dismissDisabled}
        accessibilityRole="button"
        accessibilityLabel={backdropAccessibilityLabel}
        accessibilityState={{ disabled: dismissDisabled }}
      />

      <View
        style={[
          ...sheetBaseStyle,
          delegateBottomPadding ? { paddingBottom: 0 } : { paddingBottom: baseBottomPadding },
        ]}
      >
        {showHandle && (
          <View style={styles.handleWrap}>
            <View style={[styles.handleBar, { backgroundColor: theme.sheetHandle }]} />
          </View>
        )}
        {header}
        {scrollable ? (
          <ScrollView
            style={styles.scrollBody}
            contentContainerStyle={[
              scrollContentContainerStyle,
              { paddingBottom: baseBottomPadding },
            ]}
            showsVerticalScrollIndicator
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {renderSheetChildren(children, metrics)}
          </ScrollView>
        ) : (
          renderSheetChildren(children, metrics)
        )}
      </View>
    </View>
  );
};

/**
 * Shared bottom-sheet modal shell with a modal-local SafeAreaProvider, a
 * detached sibling backdrop (preventing Android touch interception on inner
 * ScrollViews and FlatLists), unified translucent Android system bars, 4-sided
 * safe-area padding, and exact flex shrinkage on Android and iOS.
 */
export const BottomSheet: React.FC<BottomSheetProps> = ({
  visible,
  onClose,
  children,
  header,
  scrollable = false,
  ownBottomPadding = false,
  scrollContentContainerStyle,
  dismissDisabled = false,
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
  if (!visible) return null;

  const handleRequestClose = () => {
    if (dismissDisabled) return;
    onClose();
  };

  return (
    <Modal
      testID={testID}
      visible
      transparent
      animationType={animationType}
      onRequestClose={handleRequestClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <SafeAreaProvider>
        <BottomSheetContent
          onClose={handleRequestClose}
          dismissDisabled={dismissDisabled}
          header={header}
          scrollable={scrollable}
          ownBottomPadding={ownBottomPadding}
          scrollContentContainerStyle={scrollContentContainerStyle}
          maxHeight={maxHeight}
          tone={tone}
          showHandle={showHandle}
          backdropAccessibilityLabel={backdropAccessibilityLabel}
          contentPaddingHorizontal={contentPaddingHorizontal}
          contentPaddingTop={contentPaddingTop}
          bottomInsetExtra={bottomInsetExtra}
          minBottomPadding={minBottomPadding}
          maxWidth={maxWidth}
          sheetStyle={sheetStyle}
          keyboardAware={keyboardAware}
        >
          {children}
        </BottomSheetContent>
      </SafeAreaProvider>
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
  scrollBody: {
    flexGrow: 0,
    flexShrink: 1,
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
