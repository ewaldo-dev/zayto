import React from "react";
import { act, fireEvent, render, renderHook, screen } from "@testing-library/react-native";
import {
  SkippedCheckSettingsRow,
  useHasSkippedChapters,
} from "../../../src/features/settings/components/SkippedCheckSettingsRow";

const mockHasSkipped = jest.fn();
const mockUpdate = jest.fn();

jest.mock("expo-router", () => ({ useFocusEffect: jest.fn() }));
jest.mock("../../../src/core/db/repositories", () => ({
  skippedCheckRepository: { hasSkippedChapters: () => mockHasSkipped() },
}));
jest.mock("../../../src/core/preferences/userPreferencesActions", () => ({
  updateUserPreferences: (patch: unknown) => mockUpdate(patch),
}));

describe("SkippedCheckSettingsRow", () => {
  beforeEach(() => jest.clearAllMocks());

  test.each([true, false])("says whether there is anything to check (%s)", async (skipped) => {
    mockHasSkipped.mockReturnValue(skipped);
    const { result } = await renderHook(() => useHasSkippedChapters());
    expect(result.current[0]).toBe(skipped);
  });

  test("refreshes immediately when triggered after a start point change", async () => {
    mockHasSkipped.mockReturnValue(false);
    const { result } = await renderHook(() => useHasSkippedChapters());
    expect(result.current[0]).toBe(false);

    mockHasSkipped.mockReturnValue(true);
    await act(async () => {
      result.current[1]();
    });
    expect(result.current[0]).toBe(true);
  });

  test("turns the check off", async () => {
    await render(<SkippedCheckSettingsRow />);

    expect(screen.getByText("Hooguit 2 per les")).toBeTruthy();
    await fireEvent(screen.getByRole("switch"), "valueChange", false);
    expect(mockUpdate).toHaveBeenCalledWith({ skippedWordCheck: false });
  });
});
