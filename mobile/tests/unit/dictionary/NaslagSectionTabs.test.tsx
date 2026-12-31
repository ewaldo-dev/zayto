import mockReact from "react";
import { StyleSheet, Text as mockText } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { NaslagSectionTabs } from "../../../src/features/dictionary/components/NaslagSectionTabs";

jest.mock("lucide-react-native", () => ({
  BookOpen: () => mockReact.createElement(mockText, { testID: "icon-readings" }, "icon"),
  BookText: () => mockReact.createElement(mockText, { testID: "icon-surcofo" }, "icon"),
  Languages: () => mockReact.createElement(mockText, { testID: "icon-alphabet" }, "icon"),
  Search: () => mockReact.createElement(mockText, { testID: "icon-words" }, "icon"),
}));

const mockUseWindowDimensions = jest.fn();

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => mockUseWindowDimensions(),
}));

function mockWindow(width: number, fontScale = 1) {
  mockUseWindowDimensions.mockReturnValue({ width, height: 800, scale: 2, fontScale });
}

const TAB_KEYS = ["words", "readings", "surcofo", "alphabet"] as const;
const TAB_LABELS = ["Woorden", "Verhalen", "Regels", "Olafbeṯ"] as const;

describe("NaslagSectionTabs", () => {
  afterEach(() => {
    mockUseWindowDimensions.mockReset();
  });

  test("renders compact animated 4-tab track without icons on normal phones (width 360)", async () => {
    mockWindow(360);
    const { getByTestId, getByText, queryByTestId } = await render(
      <NaslagSectionTabs activeSection="words" onSelectSection={jest.fn()} />
    );

    const track = getByTestId("naslag-section-tabs");
    expect(queryByTestId("naslag-section-tabs-scroll")).toBeNull();
    await fireEvent(track, "layout", { nativeEvent: { layout: { width: 328 } } });
    expect(getByTestId("naslag-section-tabs-pill")).toBeTruthy();

    for (const key of TAB_KEYS) {
      const tab = getByTestId(`naslag-tab-${key}`);
      const style = StyleSheet.flatten(tab.props.style);
      expect(style.minHeight).toBe(38);
      expect(style.flexDirection).toBe("row");
      expect(tab.props.hitSlop).toEqual({ top: 3, bottom: 3, left: 0, right: 0 });
      expect(style.flex).toBe(1);
      expect(queryByTestId(`icon-${key}`)).toBeNull();
    }

    for (const label of TAB_LABELS) {
      const labelNode = getByText(label);
      expect(labelNode.props.numberOfLines).toBeUndefined();
    }

    expect(getByTestId("naslag-tab-surcofo").props.accessibilityLabel).toBe(
      "Grammatica en taalregels"
    );
    expect(getByTestId("naslag-tab-alphabet").props.accessibilityLabel).toBe(
      "Olafbeṯ, alfabet en schrijfgids"
    );
  });

  test("shows inline icons to the left of labels on wide screens (width 768)", async () => {
    mockWindow(768);
    const { getByTestId } = await render(
      <NaslagSectionTabs activeSection="words" onSelectSection={jest.fn()} />
    );

    for (const key of TAB_KEYS) {
      expect(getByTestId(`icon-${key}`)).toBeTruthy();
      const style = StyleSheet.flatten(getByTestId(`naslag-tab-${key}`).props.style);
      expect(style.flexDirection).toBe("row");
    }
  });

  test("hides icons and falls back to horizontal scroll on small screens (width 320)", async () => {
    mockWindow(320);
    const { getByTestId, queryByTestId } = await render(
      <NaslagSectionTabs activeSection="words" onSelectSection={jest.fn()} />
    );

    expect(getByTestId("naslag-section-tabs-scroll")).toBeTruthy();
    expect(queryByTestId("naslag-section-tabs-pill")).toBeNull();
    expect(queryByTestId("icon-words")).toBeNull();

    for (const key of TAB_KEYS) {
      const style = StyleSheet.flatten(getByTestId(`naslag-tab-${key}`).props.style);
      expect(style.flexShrink).toBe(0);
      expect(style.flexBasis).toBe("auto");
    }
  });

  test("hides icons and enables scroll when system font scale is enlarged", async () => {
    mockWindow(768, 1.3);
    const { getByTestId, queryByTestId } = await render(
      <NaslagSectionTabs activeSection="words" onSelectSection={jest.fn()} />
    );

    expect(getByTestId("naslag-section-tabs-scroll")).toBeTruthy();
    expect(queryByTestId("icon-words")).toBeNull();
    const style = StyleSheet.flatten(getByTestId("naslag-tab-words").props.style);
    expect(style.flexDirection).toBe("row");
  });

  test("marks the active tab selected and reports section changes on press", async () => {
    mockWindow(360);
    const onSelectSection = jest.fn();
    const { getByTestId } = await render(
      <NaslagSectionTabs activeSection="words" onSelectSection={onSelectSection} />
    );

    expect(getByTestId("naslag-tab-words").props.accessibilityState).toEqual({ selected: true });
    expect(getByTestId("naslag-tab-readings").props.accessibilityState).toEqual({
      selected: false,
    });
    expect(getByTestId("naslag-tab-alphabet").props.accessibilityState).toEqual({
      selected: false,
    });
    expect(getByTestId("naslag-tab-words").props.accessibilityRole).toBe("tab");

    await fireEvent.press(getByTestId("naslag-tab-readings"));
    expect(onSelectSection).toHaveBeenCalledWith("readings");

    await fireEvent.press(getByTestId("naslag-tab-alphabet"));
    expect(onSelectSection).toHaveBeenCalledWith("alphabet");
  });
});
