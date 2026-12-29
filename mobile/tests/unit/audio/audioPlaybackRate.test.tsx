import { act, renderHook } from "@testing-library/react-native";
import { suraytAudio } from "../../../src/engine/audio";
import { createAndStartManagedPlayer } from "../../../src/engine/audioPlayerAdapter";
import { resolveAudioSourceUri } from "../../../src/engine/audioSourceResolver";
import { useAudioItemPlaybackRate } from "../../../src/engine/useAudioPlaybackState";

jest.mock("../../../src/engine/audioSourceResolver", () => ({
  ...jest.requireActual("../../../src/engine/audioSourceResolver"),
  ensureAudioCacheDir: jest.fn(() => null),
  resolveAudioSourceUri: jest.fn(),
}));

jest.mock("../../../src/engine/audioPlayerAdapter", () => ({
  ...jest.requireActual("../../../src/engine/audioPlayerAdapter"),
  createAndStartManagedPlayer: jest.fn(),
  disposeManagedAudioPlayer: jest.fn(),
}));

type PlayerHandlers = { onFinished: () => void; onError: () => void };

describe("useAudioItemPlaybackRate", () => {
  let resolveSource: (uri: string | null) => void;
  let handlers: PlayerHandlers;

  beforeEach(() => {
    const pending = new Promise<string | null>((resolve) => {
      resolveSource = resolve;
    });
    jest.mocked(resolveAudioSourceUri).mockReturnValue(pending);
    jest.mocked(createAndStartManagedPlayer).mockImplementation(async (_uri, _rate, options) => {
      handlers = options;
      return {
        managed: { kind: "native", player: { pause: jest.fn(), setPlaybackRate: jest.fn() } },
        subscription: { remove: jest.fn() },
      } as never;
    });
  });

  afterEach(async () => {
    await act(async () => suraytAudio.stop());
  });

  async function play(itemId: string, rate: number) {
    await act(async () => {
      void suraytAudio.playPronunciation(itemId, "https://example.com/a.mp3", rate);
    });
  }

  async function load() {
    await act(async () => resolveSource("file:///a.mp3"));
  }

  test("B5: follows a new rate for the same item while it is still loading", async () => {
    const { result } = await renderHook(() => useAudioItemPlaybackRate("a"));
    expect(result.current).toBeNull();

    await play("a", 1.0);
    expect(suraytAudio.getPlaybackState().status).toBe("loading");
    expect(result.current).toBe(1);

    await play("a", 0.75);
    expect(suraytAudio.getPlaybackState().status).toBe("loading");
    expect(result.current).toBe(0.75);

    await load();
    expect(result.current).toBe(0.75);

    await act(async () => handlers.onFinished());
    expect(result.current).toBeNull();
  });

  test("returns null when paused, after an error, and for another item", async () => {
    const { result } = await renderHook(() => useAudioItemPlaybackRate("a"));
    const other = await renderHook(() => useAudioItemPlaybackRate("b"));

    await play("a", 0.75);
    await load();
    expect(other.result.current).toBeNull();

    await act(async () => {
      suraytAudio.pause();
    });
    expect(result.current).toBeNull();

    await act(async () => {
      await suraytAudio.resume();
    });
    await act(async () => handlers.onError());
    expect(suraytAudio.getPlaybackState().status).toBe("error");
    expect(result.current).toBeNull();
  });
});
