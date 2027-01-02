import React, { useEffect, useRef } from "react";
import {
  LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import Animated, { AnimatedStyle, useAnimatedStyle } from "react-native-reanimated";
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

export const SHEET_BOTTOM_INSET_EXTRA = 16;

function renderSheetChildren(
  children: BottomSheetChildren,
  metrics: BottomSheetContentMetrics
): React.ReactNode {
  return typeof children === "function" ? children(metrics) : children;
}

interface SheetScrollBodyProps {
  tone: BottomSheetTone;
  hintBottomInset: number;
  scrollResetKey?: string | number | null;
  scrollViewRef?: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
  testID?: string;
  children: BottomSheetChildren;
  metrics: BottomSheetContentMetrics;
}

/** Nested-scroll-safe body with a layout-stable overflow hint, hidden above the keyboard. */
const SheetScrollBody: React.FC<SheetScrollBodyProps> = ({
  tone,
  hintBottomInset,
  scrollResetKey,
  scrollViewRef,
  testID,
  children,
  metrics,
}) => {
  const { bottomPadding, isKeyboardVisible } = metrics;
  const internalScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const activeScrollRef = scrollViewRef ?? internalScrollRef;
  const { isHintVisible, onLayout, onContentSizeChange, onScroll, reset } = useScrollOverflowHint({
    enabled: !isKeyboardVisible,
  });

  const prevResetKeyRef = useRef(scrollResetKey);

  useEffect(() => {
    if (prevResetKeyRef.current !== scrollResetKey) {
      prevResetKeyRef.current = scrollResetKey;
      activeScrollRef.current?.scrollTo({ y: 0, animated: false });
      reset();
    }
  }, [scrollResetKey, reset, activeScrollRef]);

  return (
    <View style={styles.scrollHintWrap}>
      <ScrollView
        ref={activeScrollRef}
        testID={testID ? `${testID}-scroll` : undefined}
        style={styles.scrollBody}
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        showsVerticalScrollIndicator
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onLayout={onLayout}
        onContentSizeChange={onContentSizeChange}
        onScroll={onScroll}
        onMomentumScrollEnd={onScroll}
        onScrollEndDrag={onScroll}
        scrollEventThrottle={64}
      >
        {renderSheetChildren(children, metrics)}
      </ScrollView>
      <ScrollOverflowHint
        visible={isHintVisible && !isKeyboardVisible}
        tone={tone}
        bottomInset={hintBottomInset}
        testID={testID ? `${testID}-scroll-hint` : undefined}
      />
    </View>
  );
};

interface SheetFrameSharedProps {
  tone: BottomSheetTone;
  onClose: () => void;
  dismissDisabled: boolean;
  rootSafeStyle: ViewStyle;
  hintBottomInset: number;
  scrollable: boolean;
  scrollResetKey?: string | number | null;
  scrollViewRef?: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
  header?: React.ReactNode;
  testID?: string;
  children: BottomSheetChildren;
}

interface SheetFrameProps extends SheetFrameSharedProps {
  metrics: BottomSheetContentMetrics;
  staticBottomPadding?: number;
  /** Set together with the refs below, only when the sheet lifts above the keyboard. */
  animatedBottomStyle?: AnimatedStyle<ViewStyle>;
  rootRef?: React.RefObject<React.ComponentRef<typeof View> | null>;
  containerRef?: React.RefObject<React.ComponentRef<typeof View> | null>;
  onRootLayout?: (event: LayoutChangeEvent) => void;
}

/** Backdrop, sheet surface, handle, and body shared by every sheet. */
export const SheetFrame: React.FC<SheetFrameProps> = ({
  tone,
  onClose,
  dismissDisabled,
  rootSafeStyle,
  hintBottomInset,
  scrollable,
  scrollResetKey,
  scrollViewRef,
  header,
  testID,
  children,
  metrics,
  staticBottomPadding = 0,
  animatedBottomStyle,
  rootRef,
  containerRef,
  onRootLayout,
}) => {
  const theme = useSuryoyeTheme();
  const sheetStyle: StyleProp<ViewStyle> = [
    styles.sheet,
    {
      backgroundColor: tone === "canvas" ? theme.background : theme.surfaceElevated,
      borderColor: theme.border,
    },
  ];

  const content = (
    <>
      <View style={styles.handleWrap}>
        <View style={[styles.handleBar, { backgroundColor: theme.sheetHandle }]} />
      </View>
      {header}
      {scrollable ? (
        <SheetScrollBody
          tone={tone}
          hintBottomInset={hintBottomInset}
          scrollResetKey={scrollResetKey}
          scrollViewRef={scrollViewRef}
          testID={testID}
          metrics={metrics}
        >
          {children}
        </SheetScrollBody>
      ) : (
        renderSheetChildren(children, metrics)
      )}
    </>
  );

  return (
    <View
      ref={rootRef}
      collapsable={animatedBottomStyle ? false : undefined}
      style={[styles.root, rootSafeStyle]}
      onLayout={onRootLayout}
    >
      <Pressable
        style={[StyleSheet.absoluteFill, { backgroundColor: theme.sheetBackdrop }]}
        onPress={onClose}
        disabled={dismissDisabled}
        accessibilityRole="button"
        accessibilityLabel="Sluit venster"
        accessibilityState={{ disabled: dismissDisabled }}
      />

      {animatedBottomStyle ? (
        <Animated.View
          ref={containerRef}
          collapsable={false}
          style={[
            sheetStyle,
            metrics.isKeyboardVisible && styles.sheetAboveKeyboard,
            animatedBottomStyle,
          ]}
        >
          {content}
        </Animated.View>
      ) : (
        <View style={[sheetStyle, { paddingBottom: staticBottomPadding }]}>{content}</View>
      )}
    </View>
  );
};

interface KeyboardAwareSheetFrameProps extends SheetFrameSharedProps {
  baseBottomPadding: number;
  /** The scrolling content applies the safe bottom padding instead of the sheet. */
  delegateBottomPadding: boolean;
}

/**
 * Keyboard-aware frame for Android/iOS `<Modal>` windows. Keeps `onLayout` on `rootRef` (never on
 * the animated `containerRef`) and owns `paddingBottom` solely in `useAnimatedStyle` without
 * double-counting `insets.bottom`.
 */
export const KeyboardAwareSheetFrame: React.FC<KeyboardAwareSheetFrameProps> = ({
  baseBottomPadding,
  delegateBottomPadding,
  ...frameProps
}) => {
  const { keyboardHeightSv, isKeyboardVisible, onContainerLayout, containerRef, rootRef } =
    useKeyboardHeight({ insideModal: true });
  const bottomPadding = isKeyboardVisible ? SHEET_BOTTOM_INSET_EXTRA : baseBottomPadding;

  const animatedBottomStyle = useAnimatedStyle(() => {
    if (delegateBottomPadding) {
      return { paddingBottom: keyboardHeightSv.value };
    }
    return {
      paddingBottom: Math.max(bottomPadding, keyboardHeightSv.value + SHEET_BOTTOM_INSET_EXTRA),
    };
  }, [bottomPadding, delegateBottomPadding]);

  return (
    <SheetFrame
      {...frameProps}
      metrics={{ bottomPadding, isKeyboardVisible }}
      animatedBottomStyle={animatedBottomStyle}
      rootRef={rootRef}
      containerRef={containerRef}
      onRootLayout={onContainerLayout}
    />
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sheet: {
    flexShrink: 1,
    width: "100%",
    maxWidth: 600,
    maxHeight: "86%",
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 10,
    borderTopLeftRadius: RADII.sheetTop,
    borderTopRightRadius: RADII.sheetTop,
    borderTopWidth: 1,
    overflow: "hidden",
  },
  sheetAboveKeyboard: {
    maxHeight: "100%",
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
