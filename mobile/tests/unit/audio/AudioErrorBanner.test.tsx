import React from "react";
import { act, fireEvent, render } from "@testing-library/react-native";
import { AudioErrorBanner } from "../../../src/components/suryoye-ui/AudioErrorBanner";
import {
  isRemoteAudioFallbackAllowed,
  type AudioPlaybackSnapshot,
} from "../../../src/engine/audio";

const mockUseAudioPlaybackState = jest.fn<AudioPlaybackSnapshot, []>();

jest.mock("../../../src/engine/useAudioPlaybackState", () => ({
  useAudioPlaybackState: () => mockUseAudioPlaybackState(),
}));

jest.mock("../../../src/engine/audio", () => ({
  isRemoteAudioFallbackAllowed: jest.fn(() => false),
}));

const mockIsRemoteAudioFallbackAllowed = jest.mocked(isRemoteAudioFallbackAllowed);

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock("lucide-react-native", () => ({
  VolumeX: () => null,
  X: () => null,
}));

describe("AudioErrorBanner", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockUseAudioPlaybackState.mockReset();
    mockIsRemoteAudioFallbackAllowed.mockReturnValue(false);
  });

  afterEach(() => {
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
});
