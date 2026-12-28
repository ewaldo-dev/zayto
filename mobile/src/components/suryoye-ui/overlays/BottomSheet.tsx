import React, { useEffect, useRef } from "react";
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
import Animated, { AnimatedStyle, useAnimatedStyle } from "react-native-reanimated";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { useKeyboardHeight } from "@/hooks/useKeyboardHeight";
import { useSuryoyeTheme } from "@/theme/colors";
import { RADII } from "@/theme/tokens";
import { ScrollOverflowHint, useScrollOverflowHint } from "../layout/ScrollOverflowHint";

export type BottomSheetTone = "elevated" | "canvas";

export interface BottomSheetContentMetrics {
  bottomPadding: number;
  isKeyboardVisible: boolean;
}

export type BottomSheetChildren =
  React.ReactNode | ((metrics: BottomSheetContentMetrics) => React.ReactNode);

const DEFAULT_BOTTOM_INSET_EXTRA = 16;
const DEFAULT_MIN_BOTTOM_PADDING = 24;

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
  /**
   * When true (with `scrollable`), renders a layout-stable bottom scroll-overflow
   * hint overlay with hysteresis. Automatically suppressed while the keyboard is open.
   */
  scrollHint?: boolean;
  /**
   * When this key changes (with `scrollable`), scrolls the built-in ScrollView
   * back to y=0 and resets the scroll-overflow hint offset without clearing contentHeight.
   */
  scrollResetKey?: string | number | null;
  /** When true, blocks backdrop taps and Android hardware back dismissal. */
  dismissDisabled?: boolean;
  maxHeight?: DimensionValue;
  tone?: BottomSheetTone;
  showHandle?: boolean;
  backdropAccessibilityLabel?: string;
  contentPaddingHorizontal?: number;
  contentPaddingTop?: number;
  maxWidth?: number;
  /**
   * Set to true for modal sheets containing a TextInput so Android and iOS
   * lift the sheet above the soft keyboard using `useKeyboardHeight({ insideModal: true })`.
   */
  keyboardAware?: boolean;
  testID?: string;
}

interface BottomSheetScrollBodyProps {
  tone: BottomSheetTone;
  bottomPadding: number;
  hintBottomInset: number;
  isKeyboardVisible: boolean;
  scrollHint: boolean;
  scrollResetKey?: string | number | null;
  scrollContentContainerStyle?: StyleProp<ViewStyle>;
  testID?: string;
  children: BottomSheetChildren;
  metrics: BottomSheetContentMetrics;
}

const BottomSheetScrollBody: React.FC<BottomSheetScrollBodyProps> = ({
  tone,
  bottomPadding,
  hintBottomInset,
  isKeyboardVisible,
  scrollHint,
  scrollResetKey,
  scrollContentContainerStyle,
  testID,
  children,
  metrics,
}) => {
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { isHintVisible, onLayout, onContentSizeChange, onScroll, reset } = useScrollOverflowHint({
    enabled: scrollHint && !isKeyboardVisible,
  });

  const prevResetKeyRef = useRef(scrollResetKey);

  useEffect(() => {
    if (prevResetKeyRef.current !== scrollResetKey) {
      prevResetKeyRef.current = scrollResetKey;
      scrollViewRef.current?.scrollTo({ y: 0, animated: false });
      reset();
    }
  }, [scrollResetKey, reset]);

  const scrollView = (
    <ScrollView
      ref={scrollViewRef}
      testID={testID ? `${testID}-scroll` : undefined}
      style={styles.scrollBody}
      contentContainerStyle={[scrollContentContainerStyle, { paddingBottom: bottomPadding }]}
      showsVerticalScrollIndicator
      nestedScrollEnabled
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      onLayout={scrollHint ? onLayout : undefined}
      onContentSizeChange={scrollHint ? onContentSizeChange : undefined}
      onScroll={scrollHint ? onScroll : undefined}
      onMomentumScrollEnd={scrollHint ? onScroll : undefined}
      onScrollEndDrag={scrollHint ? onScroll : undefined}
      scrollEventThrottle={scrollHint ? 64 : undefined}
    >
      {renderSheetChildren(children, metrics)}
    </ScrollView>
  );

  if (!scrollHint) {
    return scrollView;
  }

  return (
    <View style={styles.scrollHintWrap}>
      {scrollView}
      <ScrollOverflowHint
        visible={isHintVisible && !isKeyboardVisible}
        tone={tone}
        bottomInset={hintBottomInset}
        testID={testID ? `${testID}-scroll-hint` : undefined}
      />
    </View>
  );
};

interface SheetFrameProps {
  tone: BottomSheetTone;
  onClose: () => void;
  dismissDisabled: boolean;
  backdropColor: string;
  backdropAccessibilityLabel: string;
  rootSafeStyle: ViewStyle;
  sheetBaseStyle: StyleProp<ViewStyle>[];
  innerBottomPadding: number;
  hintBottomInset: number;
  isKeyboardVisible: boolean;
  scrollable: boolean;
  scrollHint: boolean;
  scrollResetKey?: string | number | null;
  scrollContentContainerStyle?: StyleProp<ViewStyle>;
  header?: React.ReactNode;
  showHandle: boolean;
  handleColor: string;
  testID?: string;
  children: BottomSheetChildren;
  animatedBottomStyle?: AnimatedStyle<ViewStyle>;
  staticBottomStyle?: ViewStyle;
  rootRef?: React.RefObject<React.ComponentRef<typeof View> | null>;
  containerRef?: React.RefObject<React.ComponentRef<typeof View> | null>;
  onRootLayout?: (e: import("react-native").LayoutChangeEvent) => void;
  animated?: boolean;
}

const SheetFrame: React.FC<SheetFrameProps> = ({
  tone,
  onClose,
  dismissDisabled,
  backdropColor,
  backdropAccessibilityLabel,
  rootSafeStyle,
  sheetBaseStyle,
  innerBottomPadding,
  hintBottomInset,
  isKeyboardVisible,
  scrollable,
  scrollHint,
  scrollResetKey,
  scrollContentContainerStyle,
  header,
  showHandle,
  handleColor,
  testID,
  children,
  animatedBottomStyle,
  staticBottomStyle,
  rootRef,
  containerRef,
  onRootLayout,
  animated = false,
}) => {
  const metrics: BottomSheetContentMetrics = {
    bottomPadding: innerBottomPadding,
    isKeyboardVisible,
  };

  const innerContent = (
    <>
      {showHandle && (
        <View style={styles.handleWrap}>
          <View style={[styles.handleBar, { backgroundColor: handleColor }]} />
        </View>
      )}
      {header}
      {scrollable ? (
        <BottomSheetScrollBody
          tone={tone}
          bottomPadding={innerBottomPadding}
          hintBottomInset={hintBottomInset}
          isKeyboardVisible={isKeyboardVisible}
          scrollHint={scrollHint}
          scrollResetKey={scrollResetKey}
          scrollContentContainerStyle={scrollContentContainerStyle}
          testID={testID}
          metrics={metrics}
        >
          {children}
        </BottomSheetScrollBody>
      ) : (
        renderSheetChildren(children, metrics)
      )}
    </>
  );

  return (
    <View
      ref={rootRef}
      collapsable={animated ? false : undefined}
      style={[styles.root, rootSafeStyle]}
      onLayout={onRootLayout}
    >
      <Pressable
        style={[StyleSheet.absoluteFill, { backgroundColor: backdropColor }]}
        onPress={onClose}
        disabled={dismissDisabled}
        accessibilityRole="button"
        accessibilityLabel={backdropAccessibilityLabel}
        accessibilityState={{ disabled: dismissDisabled }}
      />

      {animated ? (
        <Animated.View
          ref={containerRef}
          collapsable={false}
          style={[
            ...sheetBaseStyle,
            isKeyboardVisible && { maxHeight: "100%" },
            animatedBottomStyle,
          ]}
        >
          {innerContent}
        </Animated.View>
      ) : (
        <View style={[...sheetBaseStyle, staticBottomStyle]}>{innerContent}</View>
      )}
    </View>
  );
};

interface KeyboardAwareSheetShellProps extends Omit<
  SheetFrameProps,
  | "innerBottomPadding"
  | "isKeyboardVisible"
  | "animatedBottomStyle"
  | "staticBottomStyle"
  | "rootRef"
  | "containerRef"
  | "onRootLayout"
  | "animated"
> {
  baseBottomPadding: number;
  ownBottomPadding: boolean;
}

/**
 * Module-level keyboard-aware sheet shell for Android/iOS `<Modal>` windows.
 * Keeps `onLayout` on `rootRef` (never on the animated `containerRef`) and owns
 * `paddingBottom` solely in `useAnimatedStyle` without double-counting `insets.bottom`.
 */
const KeyboardAwareSheetShell: React.FC<KeyboardAwareSheetShellProps> = ({
  baseBottomPadding,
  ownBottomPadding,
  ...frameProps
}) => {
  const { keyboardHeightSv, isKeyboardVisible, onContainerLayout, containerRef, rootRef } =
    useKeyboardHeight({ insideModal: true });

  const delegateBottomPadding = frameProps.scrollable || ownBottomPadding;

  const animatedBottomStyle = useAnimatedStyle(() => {
    if (delegateBottomPadding) {
      return { paddingBottom: keyboardHeightSv.value };
    }
    const base = isKeyboardVisible ? DEFAULT_BOTTOM_INSET_EXTRA : baseBottomPadding;
    return {
      paddingBottom: Math.max(base, keyboardHeightSv.value + DEFAULT_BOTTOM_INSET_EXTRA),
    };
  }, [baseBottomPadding, delegateBottomPadding, isKeyboardVisible]);

  const innerBottomPadding = isKeyboardVisible ? DEFAULT_BOTTOM_INSET_EXTRA : baseBottomPadding;

  return (
    <SheetFrame
      {...frameProps}
      animated
      rootRef={rootRef}
      containerRef={containerRef}
      onRootLayout={onContainerLayout}
      isKeyboardVisible={isKeyboardVisible}
      innerBottomPadding={innerBottomPadding}
      animatedBottomStyle={animatedBottomStyle}
    />
  );
};

type BottomSheetContentProps = Omit<BottomSheetProps, "visible">;

/**
 * Rendered inside a modal-local SafeAreaProvider so Android `<Modal>` dialogs
 * read their own WindowInsets (3-button nav bar, cutouts, landscape edges).
 */
const BottomSheetContent: React.FC<BottomSheetContentProps> = ({
  onClose,
  dismissDisabled = false,
  header,
  scrollable = false,
  ownBottomPadding = false,
  scrollHint = false,
  scrollResetKey,
  scrollContentContainerStyle,
  maxHeight = "84%",
  tone = "elevated",
  showHandle = true,
  backdropAccessibilityLabel = "Sluit venster",
  contentPaddingHorizontal = 18,
  contentPaddingTop,
  maxWidth,
  keyboardAware = false,
  testID,
  children,
}) => {
  const theme = useSuryoyeTheme();
  const insets = useSafeAreaInsets();

  const backgroundColor = tone === "canvas" ? theme.background : theme.surfaceElevated;
  const topPadding = contentPaddingTop ?? (showHandle ? 10 : 16);
  const baseBottomPadding = Math.max(
    insets.bottom + DEFAULT_BOTTOM_INSET_EXTRA,
    DEFAULT_MIN_BOTTOM_PADDING
  );
  const hintBottomInset = Math.max(insets.bottom, 8);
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
  ];

  const sharedFrameProps = {
    tone,
    onClose,
    dismissDisabled,
    backdropColor: theme.sheetBackdrop,
    backdropAccessibilityLabel,
    rootSafeStyle,
    sheetBaseStyle,
    hintBottomInset,
    scrollable,
    scrollHint,
    scrollResetKey,
    scrollContentContainerStyle,
    header,
    showHandle,
    handleColor: theme.sheetHandle,
    testID,
    children,
  };

  if (keyboardAware) {
    return (
      <KeyboardAwareSheetShell
        {...sharedFrameProps}
        baseBottomPadding={baseBottomPadding}
        ownBottomPadding={ownBottomPadding}
      />
    );
  }

  return (
    <SheetFrame
      {...sharedFrameProps}
      isKeyboardVisible={false}
      innerBottomPadding={baseBottomPadding}
      staticBottomStyle={{ paddingBottom: delegateBottomPadding ? 0 : baseBottomPadding }}
    />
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
  dismissDisabled = false,
  testID,
  ...contentProps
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
      animationType="fade"
      onRequestClose={handleRequestClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <SafeAreaProvider>
        <BottomSheetContent
          {...contentProps}
          onClose={handleRequestClose}
          dismissDisabled={dismissDisabled}
          testID={testID}
        />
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
  scrollHintWrap: {
    position: "relative",
    flexShrink: 1,
    minHeight: 0,
  },
  scrollBody: {
    flexGrow: 0,
    flexShrink: 1,
    minHeight: 0,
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
