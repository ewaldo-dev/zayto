import React from "react";
import { StyleProp, StyleSheet, Text, ViewStyle } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import {
  OptionSheet,
  OptionSheetSection,
} from "../../../src/components/suryoye-ui/OptionSheet";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

jest.mock("lucide-react-native", () => ({
  Check: () => null,
  X: () => null,
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("../../../src/hooks/useKeyboardHeight", () => ({
  useKeyboardHeight: () => ({
    keyboardHeight: 0,
    isKeyboardVisible: false,
    keyboardHeightSv: { value: 0 },
    containerRef: { current: null },
    rootRef: { current: null },
    onContainerLayout: jest.fn(),
  }),
}));

describe("OptionSheet", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({ themeMode: "light" });
  });

  test("renders title, hint, sections, and children and closes via header and backdrop", async () => {
    const onClose = jest.fn();
    const { getByText, getByLabelText } = await render(
      <OptionSheet
        visible
        title="Kies optie"
        hint="Korte uitleg bij de opties."
        onClose={onClose}
      >
        <OptionSheetSection label="GROEP" hint="Sectie-uitleg">
          <Text>Kindinhoud</Text>
        </OptionSheetSection>
      </OptionSheet>
    );

    expect(getByText("Kies optie")).toBeTruthy();
    expect(getByText("Korte uitleg bij de opties.")).toBeTruthy();
    expect(getByText("GROEP")).toBeTruthy();
    expect(getByText("Sectie-uitleg")).toBeTruthy();
    expect(getByText("Kindinhoud")).toBeTruthy();

    await fireEvent.press(getByLabelText("Sluiten"));
    expect(onClose).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByLabelText("Sluit venster"));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  test("uses the standard scrollable bottom sheet shell with a sticky header", async () => {
    const theme = buildSuryoyeTheme("light");
    const onClose = jest.fn();
    const { container, getByText } = await render(
      <OptionSheet visible title="Titel" hint="Hint" onClose={onClose}>
        <Text>Inhoud</Text>
      </OptionSheet>
    );

    const modalNode = container.queryAll(
      (node) => node.props.statusBarTranslucent === true
    )[0];
    expect(modalNode).toBeDefined();
    expect(modalNode.props.transparent).toBe(true);
    expect(modalNode.props.navigationBarTranslucent).toBe(true);

    const sheetNode = container.queryAll((node) => {
      if (!node.props.style) return false;
      const flat = StyleSheet.flatten(node.props.style as StyleProp<ViewStyle>) as
        | ViewStyle
        | undefined;
      return flat?.maxWidth === 540;
    })[0];
    expect(sheetNode).toBeDefined();
    const sheetStyle = StyleSheet.flatten(sheetNode.props.style as StyleProp<ViewStyle>) as
      | (ViewStyle & { paddingHorizontal?: number })
      | undefined;
    expect(sheetStyle?.maxWidth).toBe(540);
    expect(sheetStyle?.paddingHorizontal).toBe(20);
    expect(sheetStyle?.backgroundColor).toBe(theme.surfaceElevated);

    const scrollViews = container.queryAll((node) => node.type === "RCTScrollView");
    expect(scrollViews).toHaveLength(1);
    expect(scrollViews[0].props.nestedScrollEnabled).toBe(true);
    expect(scrollViews[0].props.showsVerticalScrollIndicator).toBe(true);
    expect(scrollViews[0].props.keyboardShouldPersistTaps).toBe("handled");
    expect(scrollViews[0].props.keyboardDismissMode).toBe("on-drag");

    let headerAncestor = getByText("Titel").parent;
    while (headerAncestor) {
      expect(headerAncestor.type).not.toBe("RCTScrollView");
      headerAncestor = headerAncestor.parent;
    }

    let contentAncestor = getByText("Inhoud").parent;
    let contentInsideScrollView = false;
    while (contentAncestor) {
      if (contentAncestor.type === "RCTScrollView") contentInsideScrollView = true;
      contentAncestor = contentAncestor.parent;
    }
    expect(contentInsideScrollView).toBe(true);
  });

  test("renders nothing when visible is false", async () => {
    const { queryByText } = await render(
      <OptionSheet visible={false} title="Verborgen titel" onClose={jest.fn()}>
        <Text>Verborgen inhoud</Text>
      </OptionSheet>
    );

    expect(queryByText("Verborgen titel")).toBeNull();
    expect(queryByText("Verborgen inhoud")).toBeNull();
  });
});
