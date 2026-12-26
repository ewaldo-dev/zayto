import React from "react";
import { FlatList, Pressable, Text } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { BottomSheet } from "../../../src/components/suryoye-ui/BottomSheet";
import { SheetHeader } from "../../../src/components/suryoye-ui/SheetHeader";
import { SheetOptionRow } from "../../../src/components/suryoye-ui/SheetRows";

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 12, left: 0, right: 0 }),
}));

jest.mock("lucide-react-native", () => ({
  Check: () => null,
  X: () => null,
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
}));

describe("BottomSheet family", () => {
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
    expect(switchRow.props.accessibilityState).toEqual({ checked: true });
    await fireEvent.press(switchRow);
    expect(onToggle).toHaveBeenCalledTimes(1);

    const radioRow = getByRole("radio");
    expect(radioRow.props.accessibilityState).toEqual({ selected: false });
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
});
