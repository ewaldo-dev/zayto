import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { AudioErrorBanner } from "../../../src/components/suryoye-ui/AudioErrorBanner";
import type { AudioPlaybackSnapshot } from "../../../src/engine/audio";

const mockUseAudioPlaybackState = jest.fn<AudioPlaybackSnapshot, []>();

jest.mock("../../../src/engine/useAudioPlaybackState", () => ({
  useAudioPlaybackState: () => mockUseAudioPlaybackState(),
}));

jest.mock("../../../src/engine/audio", () => ({
  isRemoteAudioFallbackAllowed: jest.fn(() => false),
}));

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
});
