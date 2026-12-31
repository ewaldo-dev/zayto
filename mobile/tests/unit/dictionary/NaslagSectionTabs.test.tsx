import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { NaslagSectionTabs } from "../../../src/features/dictionary/components/NaslagSectionTabs";

const mockUseWindowDimensions = jest.fn();

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => mockUseWindowDimensions(),
}));

function mockWindow(width: number, fontScale = 1) {
  mockUseWindowDimensions.mockReturnValue({ width, height: 800, scale: 2, fontScale });
}

const TAB_KEYS = ["words", "readings", "surcofo", "alphabet"] as const;
const TAB_LABELS = ["Woorden", "Verhalen", "Gram.", "Olafbeṯ"] as const;

describe("NaslagSectionTabs", () => {
  afterEach(() => {
    mockUseWindowDimensions.mockReset();
  });

  test("renders 4 text-only intrinsic-width tabs on compact screens (width 360)", async () => {
    mockWindow(360);
    const { getByTestId, getByText } = await render(
      <NaslagSectionTabs activeSection="words" onSelectSection={jest.fn()} />
    );

    for (const key of TAB_KEYS) {
      const style = StyleSheet.flatten(getByTestId(`naslag-tab-${key}`).props.style);
      expect(style.flexDirection).toBe("column");
      expect(style.flexGrow).toBeGreaterThan(0);
      expect(style.flexShrink).toBe(0);
      expect(style.flexBasis).toBe("auto");
      expect(style.flex).toBeUndefined();
      expect(style.minHeight).toBeGreaterThanOrEqual(44);
    }

    for (const label of TAB_LABELS) {
      const labelNode = getByText(label);
      expect(labelNode.props.numberOfLines).toBeUndefined();
      expect(StyleSheet.flatten(labelNode.props.style).flexShrink).toBeUndefined();
    }

    expect(getByTestId("naslag-tab-surcofo").props.accessibilityLabel).toBe("Grammatica");
    expect(getByTestId("naslag-tab-alphabet").props.accessibilityLabel).toBe(
      "Olafbeṯ, alfabet en schrijfgids"
    );
  });

  test("uses inline row layout on wide screens (width 768)", async () => {
    mockWindow(768);
    const { getByTestId } = await render(
      <NaslagSectionTabs activeSection="words" onSelectSection={jest.fn()} />
    );

    for (const key of TAB_KEYS) {
      const style = StyleSheet.flatten(getByTestId(`naslag-tab-${key}`).props.style);
      expect(style.flexDirection).toBe("row");
      expect(style.flexShrink).toBe(0);
      expect(style.flexBasis).toBe("auto");
    }
  });

  test("switches to stacked layout when system font scale is enlarged on wide screens", async () => {
    mockWindow(768, 1.3);
    const { getByTestId } = await render(
      <NaslagSectionTabs activeSection="words" onSelectSection={jest.fn()} />
    );

    const style = StyleSheet.flatten(getByTestId("naslag-tab-words").props.style);
    expect(style.flexDirection).toBe("column");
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
