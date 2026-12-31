import React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { DictionaryHeader } from "../../../src/features/dictionary/components/DictionaryHeader";

jest.mock("lucide-react-native", () => ({
  Clock: () => null,
  Search: () => null,
  SlidersHorizontal: () => null,
  X: () => null,
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
}));

const baseProps = {
  query: "",
  visibleCount: 1833,
  learnedCount: 12,
  activeFilter: "all" as const,
  hasActiveOptions: false,
  recentSearches: [],
  onChangeQuery: jest.fn(),
  onSubmitSearch: jest.fn(),
  onSelectSuggestion: jest.fn(),
  onOpenOptions: jest.fn(),
  onClearLearnedFilter: jest.fn(),
};

describe("DictionaryHeader", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("omits the word count label in default browse mode and places the 44x44 options button beside search", async () => {
    const onOpenOptions = jest.fn();
    const { getByTestId, queryByTestId, queryByText } = await render(
      <DictionaryHeader {...baseProps} onOpenOptions={onOpenOptions} />
    );

    expect(queryByText(/woorden/i)).toBeNull();
    expect(queryByTestId("dictionary-search-count")).toBeNull();

    const searchRowStyle = StyleSheet.flatten(getByTestId("dictionary-search-row").props.style);
    expect(searchRowStyle.flexDirection).toBe("row");

    const optionsBtn = getByTestId("dictionary-options-btn");
    const btnStyle = StyleSheet.flatten(optionsBtn.props.style);
    expect(btnStyle.width).toBe(44);
    expect(btnStyle.height).toBe(44);
    expect(optionsBtn.props.hitSlop).toEqual({ top: 2, bottom: 2, left: 2, right: 2 });

    await fireEvent.press(optionsBtn);
    expect(onOpenOptions).toHaveBeenCalledTimes(1);
  });

  test("shows a compact result count only when actively searching with matches", async () => {
    const { getByTestId, queryByTestId, rerender } = await render(
      <DictionaryHeader {...baseProps} query="bayto" visibleCount={3} />
    );

    expect(getByTestId("dictionary-search-count").props.children).toBe("3 resultaten");

    await rerender(<DictionaryHeader {...baseProps} query="bayto" visibleCount={1} />);
    expect(getByTestId("dictionary-search-count").props.children).toBe("1 resultaat");

    await rerender(<DictionaryHeader {...baseProps} query="zzzz" visibleCount={0} />);
    expect(queryByTestId("dictionary-search-count")).toBeNull();
  });
});
