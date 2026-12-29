import React, { Profiler } from "react";
import { act, fireEvent, render } from "@testing-library/react-native";
import { AudioErrorBanner } from "../../../src/components/shell/AudioErrorBanner";
import { suraytAudio } from "../../../src/engine/audio";

const mockResolveSource = jest.fn<Promise<string | null>, []>(async () => null);

jest.mock("expo-router", () => ({ useSegments: () => ["(tabs)"] }));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("lucide-react-native", () => ({ VolumeX: () => null, X: () => null }));
jest.mock("../../../src/engine/audioSourceResolver", () => ({
  ...jest.requireActual("../../../src/engine/audioSourceResolver"),
  ensureAudioCacheDir: () => null,
  resolveAudioSourceUri: () => mockResolveSource(),
}));

const TITLE = "Audio kan niet worden afgespeeld";

describe("AudioErrorBanner with the real audio manager", () => {
  afterEach(async () => {
    await act(async () => suraytAudio.stop());
  });

  it("does not re-render while other audio loads and stops", async () => {
    const onRender = jest.fn();
    await render(
      <Profiler id="banner" onRender={onRender}>
        <AudioErrorBanner />
      </Profiler>
    );
    onRender.mockClear();
    let release!: (uri: string | null) => void;
    mockResolveSource.mockImplementationOnce(() => new Promise((resolve) => (release = resolve)));
    await act(async () => {
      void suraytAudio.playPronunciation("w_loading", null);
    });
    expect(suraytAudio.getPlaybackState().status).toBe("loading");
    await act(async () => {
      suraytAudio.stop();
      release(null);
    });
    expect(onRender).not.toHaveBeenCalled();
  });

  it("shows the banner again when the same item fails right after dismissing it", async () => {
    const view = await render(<AudioErrorBanner />);
    await act(async () => {
      await suraytAudio.playPronunciation("w_missing", null);
    });
    await fireEvent.press(view.getByLabelText("Sluit audiomelding"));
    expect(view.queryByText(TITLE)).toBeNull();

    // act() batches store updates, so run this retry with React's real scheduling.
    const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const previous = env.IS_REACT_ACT_ENVIRONMENT;
    env.IS_REACT_ACT_ENVIRONMENT = false;
    try {
      await suraytAudio.playPronunciation("w_missing", null);
      await new Promise((resolve) => setTimeout(resolve, 20));
    } finally {
      env.IS_REACT_ACT_ENVIRONMENT = previous;
    }
    expect(view.queryByText(TITLE)).toBeTruthy();
  });
});
