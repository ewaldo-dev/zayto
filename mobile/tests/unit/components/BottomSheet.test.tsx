import React from "react";
import { FlatList, Pressable, StyleProp, StyleSheet, Text, ViewStyle } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { BottomSheet, SheetHeader, SheetOptionRow } from "@suryoye-ui";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

const mockInsets = { top: 0, bottom: 12, left: 0, right: 0 };
const mockSafeAreaProvider = jest.fn(({ children }: { children?: React.ReactNode }) => children);

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: (props: { children?: React.ReactNode }) => mockSafeAreaProvider(props),
  useSafeAreaInsets: () => mockInsets,
}));

const mockKeyboardState = {
  keyboardHeight: 0,
  isKeyboardVisible: false,
  keyboardHeightSv: { value: 0 },
  onContainerLayout: jest.fn(),
  containerRef: { current: null },
  rootRef: { current: null },
};

jest.mock("../../../src/hooks/useKeyboardHeight", () => ({
  useKeyboardHeight: () => mockKeyboardState,
}));

jest.mock("lucide-react-native", () => ({
  Check: () => null,
  ChevronDown: () => null,
  X: () => null,
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
}));

describe("BottomSheet family", () => {
  beforeEach(() => {
    mockSafeAreaProvider.mockClear();
    useAppStore.setState({ themeMode: "light" });
    mockInsets.top = 0;
    mockInsets.bottom = 12;
    mockInsets.left = 0;
    mockInsets.right = 0;
    mockKeyboardState.keyboardHeight = 0;
    mockKeyboardState.isKeyboardVisible = false;
    mockKeyboardState.keyboardHeightSv.value = 0;
  });

  test("renders Modal with translucent Android bars and keeps children outside Pressable ancestors", async () => {
    const onClose = jest.fn();

    const { getByTestId, getByLabelText } = await render(
      <BottomSheet
        testID="test-sheet-modal"
        visible
        onClose={onClose}
        backdropAccessibilityLabel="Sluit test"
      >
        <SheetHeader title="Testtitel" onClose={onClose} />
        <FlatList
          testID="inner-list"
          data={[{ id: "1", label: "Rij 1" }]}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <Text>{item.label}</Text>}
        />
      </BottomSheet>
    );

    const modal = getByTestId("test-sheet-modal");
    expect(modal.props.statusBarTranslucent).toBe(true);
    expect(modal.props.navigationBarTranslucent).toBe(true);
    expect(mockSafeAreaProvider).toHaveBeenCalledTimes(1);

    const list = getByTestId("inner-list");
    let ancestor = list.parent;
    while (ancestor) {
      expect(ancestor.type).not.toBe(Pressable);
      ancestor = ancestor.parent;
    }

    await fireEvent.press(getByLabelText("Sluit test"));
    expect(onClose).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByLabelText("Sluiten"));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  test("returns null when visible is false", async () => {
    const { queryByText } = await render(
      <BottomSheet visible={false} onClose={jest.fn()}>
        <Text>Verborgen</Text>
      </BottomSheet>
    );

    expect(queryByText("Verborgen")).toBeNull();
  });

  test("SheetOptionRow exposes switch and radio accessibility state and fires onPress", async () => {
    const onToggle = jest.fn();
    const onSelect = jest.fn();

    const { getByRole } = await render(
      <>
        <SheetOptionRow
          title="Automatisch geluid"
          selected
          accessibilityRole="switch"
          onPress={onToggle}
        />
        <SheetOptionRow
          title="Focus"
          selected={false}
          accessibilityRole="radio"
          onPress={onSelect}
        />
      </>
    );

    const switchRow = getByRole("switch");
    expect(switchRow.props.accessibilityState).toEqual({ checked: true, disabled: false });
    await fireEvent.press(switchRow);
    expect(onToggle).toHaveBeenCalledTimes(1);

    const radioRow = getByRole("radio");
    expect(radioRow.props.accessibilityState).toEqual({ selected: false, disabled: false });
    await fireEvent.press(radioRow);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  test("respects explicit contentPaddingTop when showHandle is false", async () => {
    const { getByTestId } = await render(
      <BottomSheet
        testID="custom-top-sheet"
        visible
        showHandle={false}
        contentPaddingHorizontal={16}
        contentPaddingTop={0}
        onClose={jest.fn()}
      >
        <Text>Inhoud</Text>
      </BottomSheet>
    );

    const modal = getByTestId("custom-top-sheet");
    const rootView = modal.children[0] as unknown as {
      children: { props: { style: unknown } }[];
    };
    const sheetView = rootView.children[1];
    expect(sheetView.props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ paddingTop: 0, paddingHorizontal: 16 })])
    );
  });

  test("applies 4-sided modal-local safe-area insets including landscape left and right", async () => {
    mockInsets.top = 28;
    mockInsets.bottom = 48;
    mockInsets.left = 48;
    mockInsets.right = 16;

    const { getByTestId } = await render(
      <BottomSheet
        testID="landscape-sheet"
        visible
        bottomInsetExtra={18}
        minBottomPadding={24}
        onClose={jest.fn()}
      >
        <Text>Landschap</Text>
      </BottomSheet>
    );

    const modal = getByTestId("landscape-sheet");
    const rootView = modal.children[0] as unknown as {
      props: { style: StyleProp<ViewStyle> };
      children: { props: { style: StyleProp<ViewStyle> } }[];
    };
    const rootFlat = StyleSheet.flatten(rootView.props.style) as ViewStyle;
    expect(rootFlat.paddingTop).toBe(40);
    expect(rootFlat.paddingLeft).toBe(48);
    expect(rootFlat.paddingRight).toBe(16);

    const sheetFlat = StyleSheet.flatten(rootView.children[1].props.style) as ViewStyle;
    expect(sheetFlat.paddingBottom).toBe(66);
  });

  test("keyboardAware attaches collapsable={false} refs, onLayout on root, and avoids double paddingBottom", async () => {
    const { getByTestId } = await render(
      <BottomSheet
        testID="keyboard-aware-sheet"
        visible
        keyboardAware
        bottomInsetExtra={14}
        minBottomPadding={24}
        onClose={jest.fn()}
      >
        <Text>Zoeklijst</Text>
      </BottomSheet>
    );

    const modal = getByTestId("keyboard-aware-sheet");
    const rootView = modal.children[0] as unknown as {
      props: { collapsable?: boolean; onLayout?: unknown };
      children: { props: { collapsable?: boolean; style: unknown } }[];
    };
    const sheetView = rootView.children[1];

    expect(rootView.props.collapsable).toBe(false);
    expect(typeof rootView.props.onLayout).toBe("function");
    expect(sheetView.props.collapsable).toBe(false);

    // Base paddingBottom (max(12 + 14, 24) = 26) is owned solely by animated style, never doubled.
    const stylesList = Array.isArray(sheetView.props.style)
      ? sheetView.props.style.flat(Infinity)
      : [sheetView.props.style];
    const paddingBottomEntries = stylesList.filter(
      (entry): entry is { paddingBottom: number } =>
        Boolean(entry) && typeof entry === "object" && "paddingBottom" in entry
    );
    expect(paddingBottomEntries).toHaveLength(1);
    expect(paddingBottomEntries[0].paddingBottom).toBe(26);
  });

  test("keyboardAware non-scrollable sheet does not double-count 3-button insets.bottom when keyboard is open", async () => {
    mockInsets.bottom = 48;
    mockKeyboardState.isKeyboardVisible = true;
    mockKeyboardState.keyboardHeight = 300;
    mockKeyboardState.keyboardHeightSv.value = 300;

    const { getByTestId } = await render(
      <BottomSheet
        testID="kb-open-flatlist-sheet"
        visible
        keyboardAware
        maxHeight="82%"
        bottomInsetExtra={14}
        minBottomPadding={24}
        onClose={jest.fn()}
      >
        <Text>Zoeklijst</Text>
      </BottomSheet>
    );

    const modal = getByTestId("kb-open-flatlist-sheet");
    const rootView = modal.children[0] as unknown as {
      children: { props: { style: StyleProp<ViewStyle> } }[];
    };
    const sheetFlat = StyleSheet.flatten(rootView.children[1].props.style) as ViewStyle;
    expect(sheetFlat.paddingBottom).toBe(314);
    expect(sheetFlat.maxHeight).toBe("100%");
  });

  test("keyboardAware scrollable sheet puts keyboard lift on shell and safe bottom padding on ScrollView without 48dp gap", async () => {
    mockInsets.bottom = 48;
    mockKeyboardState.isKeyboardVisible = true;
    mockKeyboardState.keyboardHeight = 300;
    mockKeyboardState.keyboardHeightSv.value = 300;

    const { getByTestId } = await render(
      <BottomSheet
        testID="kb-open-scroll-sheet"
        visible
        keyboardAware
        scrollable
        maxHeight="88%"
        bottomInsetExtra={18}
        minBottomPadding={24}
        scrollContentContainerStyle={{ paddingBottom: 0, gap: 12 }}
        onClose={jest.fn()}
      >
        <Text>Formulier</Text>
      </BottomSheet>
    );

    const modal = getByTestId("kb-open-scroll-sheet");
    const rootView = modal.children[0] as unknown as {
      children: {
        props: { style: StyleProp<ViewStyle> };
        children: {
          type: unknown;
          props: {
            style?: StyleProp<ViewStyle>;
            contentContainerStyle?: StyleProp<ViewStyle>;
          };
        }[];
      }[];
    };
    const sheetView = rootView.children[1];
    const sheetFlat = StyleSheet.flatten(sheetView.props.style) as ViewStyle;
    expect(sheetFlat.paddingBottom).toBe(300);
    expect(sheetFlat.maxHeight).toBe("100%");

    const scroll = sheetView.children.find((child) => child.type === "RCTScrollView");
    expect(scroll).toBeDefined();
    const contentFlat = StyleSheet.flatten(scroll!.props.contentContainerStyle) as ViewStyle;
    expect(contentFlat.gap).toBe(12);
    expect(contentFlat.paddingBottom).toBe(18);
  });

  test("scrollable renders sticky header outside ScrollView and enforces trailing safe-area paddingBottom", async () => {
    mockInsets.bottom = 48;

    const { getByTestId } = await render(
      <BottomSheet
        testID="scrollable-sheet"
        visible
        scrollable
        bottomInsetExtra={18}
        minBottomPadding={24}
        header={<SheetHeader title="Lijstopties" onClose={jest.fn()} />}
        scrollContentContainerStyle={{ paddingBottom: 4, gap: 10 }}
        onClose={jest.fn()}
      >
        <Text>Optie 1</Text>
      </BottomSheet>
    );

    const modal = getByTestId("scrollable-sheet");
    const rootView = modal.children[0] as unknown as {
      children: {
        props: { style: StyleProp<ViewStyle> };
        children: {
          type: unknown;
          props: {
            style?: StyleProp<ViewStyle>;
            contentContainerStyle?: StyleProp<ViewStyle>;
            nestedScrollEnabled?: boolean;
            showsVerticalScrollIndicator?: boolean;
            keyboardShouldPersistTaps?: string;
            keyboardDismissMode?: string;
          };
        }[];
      }[];
    };
    const sheetView = rootView.children[1];
    const sheetFlat = StyleSheet.flatten(sheetView.props.style) as ViewStyle;
    expect(sheetFlat.paddingBottom).toBe(0);

    const scroll = sheetView.children.find((child) => child.type === "RCTScrollView");
    expect(scroll).toBeDefined();
    expect(scroll!.props.nestedScrollEnabled).toBe(true);
    expect(scroll!.props.showsVerticalScrollIndicator).toBe(true);
    expect(scroll!.props.keyboardShouldPersistTaps).toBe("handled");
    expect(scroll!.props.keyboardDismissMode).toBe("on-drag");
    expect(StyleSheet.flatten(scroll!.props.style)).toMatchObject({ flexGrow: 0, flexShrink: 1 });
    expect(StyleSheet.flatten(scroll!.props.contentContainerStyle)).toMatchObject({
      gap: 10,
      paddingBottom: 66,
    });
  });

  test("scrollHint derives testIDs, keeps constant paddingBottom, and sets scrollEventThrottle=16", async () => {
    mockInsets.bottom = 16;

    const { getByTestId, rerender } = await render(
      <BottomSheet
        testID="hint-sheet"
        visible
        scrollable
        scrollHint
        scrollResetKey="item_a"
        bottomInsetExtra={18}
        minBottomPadding={24}
        onClose={jest.fn()}
      >
        <Text>Lange inhoud</Text>
      </BottomSheet>
    );

    const scroll = getByTestId("hint-sheet-scroll");
    const hint = getByTestId("hint-sheet-scroll-hint", { includeHiddenElements: true });
    expect(scroll.props.scrollEventThrottle).toBe(16);
    expect(StyleSheet.flatten(scroll.props.contentContainerStyle)).toMatchObject({
      paddingBottom: 34,
    });
    expect(StyleSheet.flatten(hint.props.style)).toMatchObject({ opacity: 0 });

    await fireEvent(scroll, "layout", { nativeEvent: { layout: { height: 200 } } });
    await fireEvent(scroll, "contentSizeChange", 320, 420);
    await rerender(
      <BottomSheet
        testID="hint-sheet"
        visible
        scrollable
        scrollHint
        scrollResetKey="item_a"
        bottomInsetExtra={18}
        minBottomPadding={24}
        onClose={jest.fn()}
      >
        <Text>Lange inhoud</Text>
      </BottomSheet>
    );
    expect(
      StyleSheet.flatten(
        getByTestId("hint-sheet-scroll-hint", { includeHiddenElements: true }).props.style
      )
    ).toMatchObject({
      opacity: 1,
    });
    expect(
      StyleSheet.flatten(getByTestId("hint-sheet-scroll").props.contentContainerStyle)
    ).toMatchObject({
      paddingBottom: 34,
    });

    // Scroll to bottom -> hides cleanly
    await fireEvent.scroll(scroll, { nativeEvent: { contentOffset: { y: 215 } } });
    await rerender(
      <BottomSheet
        testID="hint-sheet"
        visible
        scrollable
        scrollHint
        scrollResetKey="item_a"
        bottomInsetExtra={18}
        minBottomPadding={24}
        onClose={jest.fn()}
      >
        <Text>Lange inhoud</Text>
      </BottomSheet>
    );
    expect(
      StyleSheet.flatten(
        getByTestId("hint-sheet-scroll-hint", { includeHiddenElements: true }).props.style
      )
    ).toMatchObject({
      opacity: 0,
    });

    // Reopening (visible: false -> true) resets scrollOffsetY and restores hint on measure
    await rerender(
      <BottomSheet
        testID="hint-sheet"
        visible={false}
        scrollable
        scrollHint
        scrollResetKey="item_a"
        bottomInsetExtra={18}
        minBottomPadding={24}
        onClose={jest.fn()}
      >
        <Text>Lange inhoud</Text>
      </BottomSheet>
    );
    await rerender(
      <BottomSheet
        testID="hint-sheet"
        visible
        scrollable
        scrollHint
        scrollResetKey="item_a"
        bottomInsetExtra={18}
        minBottomPadding={24}
        onClose={jest.fn()}
      >
        <Text>Lange inhoud</Text>
      </BottomSheet>
    );
    const reopenedScroll = getByTestId("hint-sheet-scroll");
    await fireEvent(reopenedScroll, "layout", { nativeEvent: { layout: { height: 200 } } });
    await fireEvent(reopenedScroll, "contentSizeChange", 320, 420);
    await rerender(
      <BottomSheet
        testID="hint-sheet"
        visible
        scrollable
        scrollHint
        scrollResetKey="item_a"
        bottomInsetExtra={18}
        minBottomPadding={24}
        onClose={jest.fn()}
      >
        <Text>Lange inhoud</Text>
      </BottomSheet>
    );
    expect(
      StyleSheet.flatten(
        getByTestId("hint-sheet-scroll-hint", { includeHiddenElements: true }).props.style
      )
    ).toMatchObject({
      opacity: 1,
    });
  });

  test("keyboardAware keeps ScrollView mounted and suppresses scrollHint when keyboard opens", async () => {
    mockInsets.bottom = 16;

    const { getByTestId, rerender } = await render(
      <BottomSheet
        testID="kb-hint-sheet"
        visible
        keyboardAware
        scrollable
        scrollHint
        onClose={jest.fn()}
      >
        <Text>Formulier</Text>
      </BottomSheet>
    );

    const scrollBefore = getByTestId("kb-hint-sheet-scroll");
    await fireEvent(scrollBefore, "layout", { nativeEvent: { layout: { height: 200 } } });
    await fireEvent(scrollBefore, "contentSizeChange", 320, 420);
    await rerender(
      <BottomSheet
        testID="kb-hint-sheet"
        visible
        keyboardAware
        scrollable
        scrollHint
        onClose={jest.fn()}
      >
        <Text>Formulier</Text>
      </BottomSheet>
    );
    expect(
      StyleSheet.flatten(
        getByTestId("kb-hint-sheet-scroll-hint", { includeHiddenElements: true }).props.style
      )
    ).toMatchObject({
      opacity: 1,
    });

    mockKeyboardState.isKeyboardVisible = true;
    mockKeyboardState.keyboardHeight = 280;
    mockKeyboardState.keyboardHeightSv.value = 280;

    await rerender(
      <BottomSheet
        testID="kb-hint-sheet"
        visible
        keyboardAware
        scrollable
        scrollHint
        onClose={jest.fn()}
      >
        <Text>Formulier</Text>
      </BottomSheet>
    );
    await rerender(
      <BottomSheet
        testID="kb-hint-sheet"
        visible
        keyboardAware
        scrollable
        scrollHint
        onClose={jest.fn()}
      >
        <Text>Formulier</Text>
      </BottomSheet>
    );

    const scrollAfter = getByTestId("kb-hint-sheet-scroll");
    expect(scrollAfter.parent).toBeDefined();
    expect(
      StyleSheet.flatten(
        getByTestId("kb-hint-sheet-scroll-hint", { includeHiddenElements: true }).props.style
      )
    ).toMatchObject({
      opacity: 0,
    });
  });

  test("dismissDisabled blocks both backdrop press and onRequestClose", async () => {
    const onClose = jest.fn();

    const { getByTestId, getByLabelText } = await render(
      <BottomSheet
        testID="locked-sheet"
        visible
        dismissDisabled
        backdropAccessibilityLabel="Sluit vergrendeld"
        onClose={onClose}
      >
        <Text>Bezig...</Text>
      </BottomSheet>
    );

    await fireEvent.press(getByLabelText("Sluit vergrendeld"));
    getByTestId("locked-sheet").props.onRequestClose();
    expect(onClose).not.toHaveBeenCalled();
  });

  test("ownBottomPadding omits outer paddingBottom and injects bottomPadding via render prop", async () => {
    mockInsets.bottom = 48;
    let receivedBottom = -1;

    const { getByTestId } = await render(
      <BottomSheet
        testID="own-pad-sheet"
        visible
        ownBottomPadding
        bottomInsetExtra={18}
        minBottomPadding={24}
        onClose={jest.fn()}
      >
        {({ bottomPadding }) => {
          receivedBottom = bottomPadding;
          return <Text>Aangepaste lijst</Text>;
        }}
      </BottomSheet>
    );

    const modal = getByTestId("own-pad-sheet");
    const rootView = modal.children[0] as unknown as {
      children: { props: { style: StyleProp<ViewStyle> } }[];
    };
    const sheetFlat = StyleSheet.flatten(rootView.children[1].props.style) as ViewStyle;
    expect(sheetFlat.paddingBottom).toBe(0);
    expect(receivedBottom).toBe(66);
  });

  test("ownBottomPadding with keyboardAware shifts outer shell by keyboardHeight and passes bottomInsetExtra", async () => {
    mockInsets.bottom = 48;
    mockKeyboardState.isKeyboardVisible = true;
    mockKeyboardState.keyboardHeight = 300;
    mockKeyboardState.keyboardHeightSv.value = 300;
    let receivedMetrics = { bottomPadding: -1, isKeyboardVisible: false };

    const { getByTestId } = await render(
      <BottomSheet
        testID="own-pad-kb-sheet"
        visible
        keyboardAware
        ownBottomPadding
        bottomInsetExtra={14}
        minBottomPadding={24}
        onClose={jest.fn()}
      >
        {(metrics) => {
          receivedMetrics = metrics;
          return <Text>Zoekwoorden</Text>;
        }}
      </BottomSheet>
    );

    const modal = getByTestId("own-pad-kb-sheet");
    const rootView = modal.children[0] as unknown as {
      children: { props: { style: StyleProp<ViewStyle> } }[];
    };
    const sheetFlat = StyleSheet.flatten(rootView.children[1].props.style) as ViewStyle;
    expect(sheetFlat.paddingBottom).toBe(300);
    expect(sheetFlat.maxHeight).toBe("100%");
    expect(receivedMetrics).toEqual({ bottomPadding: 14, isKeyboardVisible: true });
  });

  test("SheetHeader closeDisabled disables the close button and sets accessibilityState", async () => {
    const onClose = jest.fn();
    const { getByLabelText } = await render(
      <SheetHeader title="Bezig" closeDisabled closeAccessibilityLabel="Sluit" onClose={onClose} />
    );

    const closeBtn = getByLabelText("Sluit");
    expect(closeBtn.props.accessibilityState).toEqual({ disabled: true });
    await fireEvent.press(closeBtn);
    expect(onClose).not.toHaveBeenCalled();
  });

  test.each(["light", "dark"] as const)(
    "SheetOptionRow disabled state uses flat disabled tokens without opacity fading (%s mode)",
    async (mode) => {
      useAppStore.setState({ themeMode: mode });
      const theme = buildSuryoyeTheme(mode);
      const onUnselectedPress = jest.fn();
      const onSelectedPress = jest.fn();

      const { getByText, getByLabelText } = await render(
        <>
          <SheetOptionRow
            title="Uit"
            subtitle="Niet gekozen"
            selected={false}
            disabled
            accessibilityRole="radio"
            accessibilityLabel="Uit"
            onPress={onUnselectedPress}
          />
          <SheetOptionRow
            title="Gekozen"
            subtitle="Wel gekozen"
            selected
            disabled
            accessibilityRole="radio"
            accessibilityLabel="Gekozen"
            onPress={onSelectedPress}
          />
        </>
      );

      const unselectedRow = getByLabelText("Uit");
      expect(unselectedRow.props.accessibilityState).toEqual({
        selected: false,
        disabled: true,
      });
      const unselectedStyle = StyleSheet.flatten(unselectedRow.props.style) as {
        backgroundColor?: string;
        borderColor?: string;
        opacity?: number;
      };
      expect(unselectedStyle.backgroundColor).toBe(theme.disabledSurface);
      expect(unselectedStyle.borderColor).toBe(theme.border);
      expect(unselectedStyle.opacity).toBe(1);
      expect((StyleSheet.flatten(getByText("Uit").props.style) as { color?: string }).color).toBe(
        theme.disabledText
      );
      expect(
        (StyleSheet.flatten(getByText("Niet gekozen").props.style) as { color?: string }).color
      ).toBe(theme.disabledText);

      await fireEvent.press(unselectedRow);
      expect(onUnselectedPress).not.toHaveBeenCalled();

      const selectedRow = getByLabelText("Gekozen");
      expect(selectedRow.props.accessibilityState).toEqual({
        selected: true,
        disabled: true,
      });
      const selectedStyle = StyleSheet.flatten(selectedRow.props.style) as {
        backgroundColor?: string;
        borderColor?: string;
        opacity?: number;
      };
      expect(selectedStyle.backgroundColor).toBe(theme.disabledSurface);
      expect(selectedStyle.borderColor).toBe(theme.borderStrong);
      expect(selectedStyle.opacity).toBe(1);
      expect(
        (StyleSheet.flatten(getByText("Gekozen").props.style) as { color?: string }).color
      ).toBe(theme.textSecondary);
      expect(
        (StyleSheet.flatten(getByText("Wel gekozen").props.style) as { color?: string }).color
      ).toBe(theme.textSecondary);

      await fireEvent.press(selectedRow);
      expect(onSelectedPress).not.toHaveBeenCalled();
    }
  );
});
