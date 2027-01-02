import React from "react";
import { Modal, ScrollView } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import {
  KeyboardAwareSheetFrame,
  SheetFrame,
  SHEET_BOTTOM_INSET_EXTRA,
  type BottomSheetChildren,
  type BottomSheetTone,
} from "./BottomSheetFrame";

export type {
  BottomSheetChildren,
  BottomSheetContentMetrics,
  BottomSheetTone,
} from "./BottomSheetFrame";

const MIN_BOTTOM_PADDING = 24;

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  children: BottomSheetChildren;
  /** Optional sticky header rendered below the handle and above the scrollable body. */
  header?: React.ReactNode;
  /** Wraps children in a nested-scroll-safe ScrollView with a scroll-overflow hint. */
  scrollable?: boolean;
  /**
   * When true (with `scrollable={false}`), omits bottom safe-area padding from the outer
   * sheet container so a custom inner ScrollView/FlatList can apply `metrics.bottomPadding`
   * via render-prop children and scroll cleanly behind the bottom inset.
   */
  ownBottomPadding?: boolean;
  /**
   * When this key changes (with `scrollable`), scrolls the built-in ScrollView
   * back to y=0 and resets the scroll-overflow hint offset without clearing contentHeight.
   */
  scrollResetKey?: string | number | null;
  /** Optional ref to programmatically scroll the built-in ScrollView (with `scrollable`). */
  scrollViewRef?: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
  /** When true, blocks backdrop taps and Android hardware back dismissal. */
  dismissDisabled?: boolean;
  tone?: BottomSheetTone;
  /**
   * Set to true for modal sheets containing a TextInput so Android and iOS
   * lift the sheet above the soft keyboard using `useKeyboardHeight({ insideModal: true })`.
   */
  keyboardAware?: boolean;
  testID?: string;
}

type BottomSheetContentProps = Omit<BottomSheetProps, "visible">;

/**
 * Rendered inside a modal-local SafeAreaProvider so Android `<Modal>` dialogs
 * read their own WindowInsets (3-button nav bar, cutouts, landscape edges).
 */
const BottomSheetContent: React.FC<BottomSheetContentProps> = ({
  dismissDisabled = false,
  scrollable = false,
  ownBottomPadding = false,
  tone = "elevated",
  keyboardAware = false,
  ...frameProps
}) => {
  const insets = useSafeAreaInsets();
  const baseBottomPadding = Math.max(insets.bottom + SHEET_BOTTOM_INSET_EXTRA, MIN_BOTTOM_PADDING);
  const delegateBottomPadding = scrollable || ownBottomPadding;

  const sharedProps = {
    ...frameProps,
    dismissDisabled,
    scrollable,
    tone,
    hintBottomInset: Math.max(insets.bottom, 8),
    rootSafeStyle: {
      paddingTop: Math.max(insets.top + 12, 24),
      paddingLeft: insets.left,
      paddingRight: insets.right,
    },
  };

  if (keyboardAware) {
    return (
      <KeyboardAwareSheetFrame
        {...sharedProps}
        baseBottomPadding={baseBottomPadding}
        delegateBottomPadding={delegateBottomPadding}
      />
    );
  }

  return (
    <SheetFrame
      {...sharedProps}
      metrics={{ bottomPadding: baseBottomPadding, isKeyboardVisible: false }}
      staticBottomPadding={delegateBottomPadding ? 0 : baseBottomPadding}
    />
  );
};

/**
 * Shared bottom-sheet modal shell with a modal-local SafeAreaProvider, a
 * detached sibling backdrop (preventing Android touch interception on inner
 * ScrollViews and FlatLists), unified translucent Android system bars, 4-sided
 * safe-area padding, and exact flex shrinkage on Android and iOS. Height, width, and side
 * padding are the same for every sheet; content never adds its own side padding.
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
