import React from "react";
import { Dimensions, StyleSheet } from "react-native";
import { act, fireEvent, render } from "@testing-library/react-native";
import { AudioErrorBanner } from "../../../src/components/shell/AudioErrorBanner";
import {
  isRemoteAudioFallbackAllowed,
  type AudioPlaybackSnapshot,
} from "../../../src/engine/audio";
import { NAV_RAIL_WIDTH, NAV_SIDEBAR_WIDTH } from "../../../src/theme/layout";

const mockUseAudioPlaybackState = jest.fn<AudioPlaybackSnapshot, []>();
const mockUseSegments = jest.fn<string[], []>(() => ["(tabs)", "learn"]);
const mockUseSafeAreaInsets = jest.fn(() => ({ top: 0, bottom: 0, left: 0, right: 0 }));

jest.mock("expo-router", () => ({
  useSegments: () => mockUseSegments(),
}));

jest.mock("../../../src/engine/useAudioPlaybackState", () => ({
  useAudioErrorItemId: () => {
    const state = mockUseAudioPlaybackState();
    return state.status === "error" ? state.errorItemId : null;
  },
}));

jest.mock("../../../src/engine/audio", () => ({
  isRemoteAudioFallbackAllowed: jest.fn(() => false),
}));

const mockIsRemoteAudioFallbackAllowed = jest.mocked(isRemoteAudioFallbackAllowed);

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => mockUseSafeAreaInsets(),
}));

jest.mock("lucide-react-native", () => ({
  VolumeX: () => null,
  X: () => null,
}));

describe("AudioErrorBanner", () => {
  const initialWindow = Dimensions.get("window");

  beforeEach(() => {
    jest.useFakeTimers();
    mockUseAudioPlaybackState.mockReset();
    mockIsRemoteAudioFallbackAllowed.mockReturnValue(false);
    mockUseSegments.mockReturnValue(["(tabs)", "learn"]);
    mockUseSafeAreaInsets.mockReturnValue({ top: 0, bottom: 0, left: 0, right: 0 });
    Dimensions.set({ window: { width: 390, height: 844, scale: 2, fontScale: 1 } });
  });

  afterEach(async () => {
    await act(async () => {
      Dimensions.set({ window: initialWindow });
    });
    jest.useRealTimers();
  });

  it("renders nothing when audio status is idle, loading, or playing", async () => {
    for (const status of ["idle", "loading", "playing"] as const) {
      mockUseAudioPlaybackState.mockReturnValue({
        activeItemId: status === "idle" ? null : "word_1",
        status,
        errorItemId: null,
      });

      const { queryByText } = await render(<AudioErrorBanner />);
      expect(queryByText("Audio kan niet worden afgespeeld")).toBeNull();
    }
  });

  it("shows a Dutch error message on status='error' and dismisses on tap", async () => {
    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: null,
      status: "error",
      errorItemId: "word_missing",
    });

    const { getByText, getByLabelText, queryByText } = await render(<AudioErrorBanner />);
    expect(getByText("Audio kan niet worden afgespeeld")).toBeTruthy();
    expect(getByText("Dit geluidsbestand is niet lokaal beschikbaar op je apparaat.")).toBeTruthy();

    await fireEvent.press(getByLabelText("Sluit audiomelding"));
    expect(queryByText("Audio kan niet worden afgespeeld")).toBeNull();
  });

  it("auto-dismisses after 4500ms", async () => {
    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: null,
      status: "error",
      errorItemId: "word_timeout",
    });

    const { getByText, queryByText } = await render(<AudioErrorBanner />);
    expect(getByText("Audio kan niet worden afgespeeld")).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(4499);
    });
    expect(queryByText("Audio kan niet worden afgespeeld")).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(queryByText("Audio kan niet worden afgespeeld")).toBeNull();
  });

  it("re-shows the banner when the same item fails again after returning to loading", async () => {
    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: null,
      status: "error",
      errorItemId: "word_retry",
    });

    const { getByLabelText, queryByText, rerender } = await render(<AudioErrorBanner />);
    await fireEvent.press(getByLabelText("Sluit audiomelding"));
    expect(queryByText("Audio kan niet worden afgespeeld")).toBeNull();

    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: "word_retry",
      status: "loading",
      errorItemId: null,
    });
    await rerender(<AudioErrorBanner />);
    expect(queryByText("Audio kan niet worden afgespeeld")).toBeNull();

    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: null,
      status: "error",
      errorItemId: "word_retry",
    });
    await rerender(<AudioErrorBanner />);
    expect(queryByText("Audio kan niet worden afgespeeld")).toBeTruthy();
  });

  it("shows remote connectivity copy when remote audio fallback is allowed", async () => {
    mockIsRemoteAudioFallbackAllowed.mockReturnValue(true);
    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: null,
      status: "error",
      errorItemId: "word_remote",
    });

    const { getByText } = await render(<AudioErrorBanner />);
    expect(getByText("Controleer je internetverbinding en probeer het opnieuw.")).toBeTruthy();
  });

  it("offsets left by side nav width on tab routes in rail and sidebar modes", async () => {
    mockUseSafeAreaInsets.mockReturnValue({ top: 24, bottom: 16, left: 10, right: 48 });
    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: null,
      status: "error",
      errorItemId: "word_side",
    });

    Dimensions.set({ window: { width: 844, height: 390, scale: 2, fontScale: 1 } });
    const railView = await render(<AudioErrorBanner />);
    const railOverlayStyle = StyleSheet.flatten(railView.toJSON()?.props.style);
    expect(railOverlayStyle.left).toBe(NAV_RAIL_WIDTH + 10 + 16);
    expect(railOverlayStyle.right).toBe(48 + 12);
    expect(railOverlayStyle.bottom).toBe(16 + 12);
    await railView.unmount();

    Dimensions.set({ window: { width: 1280, height: 800, scale: 2, fontScale: 1 } });
    const sidebarView = await render(<AudioErrorBanner />);
    const sidebarOverlayStyle = StyleSheet.flatten(sidebarView.toJSON()?.props.style);
    expect(sidebarOverlayStyle.left).toBe(NAV_SIDEBAR_WIDTH + 10 + 16);
    expect(sidebarOverlayStyle.right).toBe(48 + 12);
    expect(sidebarOverlayStyle.bottom).toBe(16 + 12);
  });

  it("omits side-nav left offset and bottom tab height on fullscreen non-tab routes", async () => {
    mockUseSegments.mockReturnValue(["lesson", "[id]"]);
    mockUseSafeAreaInsets.mockReturnValue({ top: 24, bottom: 16, left: 10, right: 48 });
    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: null,
      status: "error",
      errorItemId: "word_fullscreen",
    });
    Dimensions.set({ window: { width: 1280, height: 800, scale: 2, fontScale: 1 } });

    const view = await render(<AudioErrorBanner />);
    const overlayStyle = StyleSheet.flatten(view.toJSON()?.props.style);
    expect(overlayStyle.left).toBe(10 + 12);
    expect(overlayStyle.right).toBe(48 + 12);
    expect(overlayStyle.bottom).toBe(16 + 12);
  });
});
