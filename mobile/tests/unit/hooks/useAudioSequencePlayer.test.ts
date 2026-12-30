import { act, renderHook } from "@testing-library/react-native";
import { AudioPlaybackSnapshot, type PlayPronunciationOptions } from "../../../src/engine/audio";
import { useAudioSequencePlayer } from "../../../src/hooks/useAudioSequencePlayer";

const mockListeners = new Set<() => void>();
const mockFinishCallbacks = new Map<string, (() => void) | null>();
let mockActiveOwnerToken: symbol | null = null;

let mockState: AudioPlaybackSnapshot = {
  activeItemId: null,
  status: "idle",
  errorItemId: null,
};

const mockEmit = () => {
  for (const listener of mockListeners) {
    listener();
  }
};

const mockSetState = (next: AudioPlaybackSnapshot) => {
  mockState = next;
  mockEmit();
};

const mockPlayPronunciation = jest.fn(
  async (
    itemId: string,
    _audioUrl: string | null | undefined,
    _rate: number,
    _altUrl: string | null,
    onFinishedOrOptions?: (() => void) | PlayPronunciationOptions
  ) => {
    const onFinished =
      typeof onFinishedOrOptions === "function"
        ? onFinishedOrOptions
        : onFinishedOrOptions?.onFinished;
    mockActiveOwnerToken =
      typeof onFinishedOrOptions === "function" ? null : (onFinishedOrOptions?.ownerToken ?? null);
    mockFinishCallbacks.set(itemId, onFinished ?? null);
    mockSetState({ activeItemId: itemId, status: "playing", errorItemId: null });
    return true;
  }
);

const mockPause = jest.fn(() => {
  if (mockState.status !== "playing" || !mockState.activeItemId) return false;
  mockSetState({ activeItemId: mockState.activeItemId, status: "paused", errorItemId: null });
  return true;
});

const mockResume = jest.fn(async (_rate?: number) => {
  if (mockState.status !== "paused" || !mockState.activeItemId) return false;
  mockSetState({ activeItemId: mockState.activeItemId, status: "playing", errorItemId: null });
  return true;
});

const mockStop = jest.fn(() => {
  mockActiveOwnerToken = null;
  mockFinishCallbacks.clear();
  mockSetState({ activeItemId: null, status: "idle", errorItemId: null });
});

const mockStopOwned = jest.fn((ownerToken: symbol) => {
  if (mockActiveOwnerToken !== ownerToken) return false;
  mockStop();
  return true;
});

const mockSetPlaybackRate = jest.fn();
const mockStopPreview = jest.fn();

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    subscribe: (listener: () => void) => {
      mockListeners.add(listener);
      return () => {
        mockListeners.delete(listener);
      };
    },
    getPlaybackState: () => mockState,
    playPronunciation: (...args: Parameters<typeof mockPlayPronunciation>) =>
      mockPlayPronunciation(...args),
    pause: () => mockPause(),
    resume: (rate?: number) => mockResume(rate),
    stop: () => mockStop(),
    stopOwned: (ownerToken: symbol) => mockStopOwned(ownerToken),
    stopPreview: () => mockStopPreview(),
    setPlaybackRate: (rate: number) => mockSetPlaybackRate(rate),
  },
}));

const ITEMS = [
  { itemId: "item_0", audioUrl: "https://example.com/0.mp3" },
  { itemId: "item_1", audioUrl: null },
  { itemId: "item_2", audioUrl: "https://example.com/2.mp3" },
];

async function finishActiveItem(itemId: string) {
  const callback = mockFinishCallbacks.get(itemId);
  mockFinishCallbacks.delete(itemId);
  await act(async () => {
    mockSetState({ activeItemId: null, status: "idle", errorItemId: null });
    callback?.();
  });
}

beforeEach(() => {
  mockState = { activeItemId: null, status: "idle", errorItemId: null };
  mockActiveOwnerToken = null;
  mockFinishCallbacks.clear();
  mockListeners.clear();
  mockPlayPronunciation.mockClear();
  mockPause.mockClear();
  mockResume.mockClear();
  mockStop.mockClear();
  mockStopOwned.mockClear();
  mockSetPlaybackRate.mockClear();
  mockStopPreview.mockClear();
});

describe("useAudioSequencePlayer", () => {
  it("plays a single item, pauses it and resumes it without restarting", async () => {
    const { result } = await renderHook(() => useAudioSequencePlayer({ items: ITEMS }));

    await act(async () => {
      result.current.toggleSingle(0);
    });

    expect(mockPlayPronunciation).toHaveBeenCalledTimes(1);
    expect(mockPlayPronunciation.mock.calls[0][0]).toBe("item_0");
    expect(result.current.activeIdx).toBe(0);
    expect(result.current.pausedIdx).toBeNull();
    expect(result.current.isAutoPlaying).toBe(false);

    await act(async () => {
      result.current.toggleSingle(0);
    });

    expect(mockPause).toHaveBeenCalledTimes(1);
    expect(result.current.pausedIdx).toBe(0);
    expect(result.current.activeIdx).toBe(0);

    await act(async () => {
      result.current.toggleSingle(0);
    });

    expect(mockResume).toHaveBeenCalledTimes(1);
    expect(mockPlayPronunciation).toHaveBeenCalledTimes(1);
    expect(result.current.pausedIdx).toBeNull();
  });

  it("keeps a paused item paused while a one-shot preview plays", async () => {
    const { result, rerender } = await renderHook(() => useAudioSequencePlayer({ items: ITEMS }));

    await act(async () => {
      result.current.toggleSingle(0);
    });
    await act(async () => {
      result.current.toggleSingle(0);
    });

    expect(result.current.pausedIdx).toBe(0);

    // A preview uses a separate player and leaves the main snapshot untouched.
    await act(async () => {
      result.current.stopPreview();
      await rerender({});
    });

    expect(mockStopPreview).toHaveBeenCalledTimes(1);
    expect(result.current.pausedIdx).toBe(0);
  });

  it("applies a live rate change without restarting playback", async () => {
    const onRateChange = jest.fn();
    const { result } = await renderHook(() =>
      useAudioSequencePlayer({ items: ITEMS, initialRate: 1, onRateChange })
    );

    await act(async () => {
      result.current.toggleSingle(0);
    });

    await act(async () => {
      result.current.toggleRate();
    });

    expect(result.current.rate).toBe(0.75);
    expect(mockSetPlaybackRate).toHaveBeenCalledWith(0.75);
    expect(onRateChange).toHaveBeenCalledWith(0.75);
    expect(mockPlayPronunciation).toHaveBeenCalledTimes(1);

    await act(async () => {
      result.current.toggleRate();
    });

    expect(result.current.rate).toBe(1);
    expect(mockSetPlaybackRate).toHaveBeenLastCalledWith(1);
  });

  it("does not auto-advance after a single item finishes", async () => {
    const { result } = await renderHook(() => useAudioSequencePlayer({ items: ITEMS }));

    await act(async () => {
      result.current.toggleSingle(0);
    });

    await finishActiveItem("item_0");

    expect(mockPlayPronunciation).toHaveBeenCalledTimes(1);
    expect(result.current.activeIdx).toBeNull();
    expect(result.current.pausedIdx).toBeNull();
  });

  it("auto-advances the sequence over items without audio and ends cleanly", async () => {
    const onSequenceEnd = jest.fn();
    const { result } = await renderHook(() =>
      useAudioSequencePlayer({ items: ITEMS, onSequenceEnd })
    );

    await act(async () => {
      result.current.toggleSequence();
    });

    expect(mockPlayPronunciation).toHaveBeenCalledTimes(1);
    expect(mockPlayPronunciation.mock.calls[0][0]).toBe("item_0");
    expect(result.current.isAutoPlaying).toBe(true);

    await finishActiveItem("item_0");

    expect(mockPlayPronunciation).toHaveBeenCalledTimes(2);
    expect(mockPlayPronunciation.mock.calls[1][0]).toBe("item_2");
    // Only the tap that started the sequence is felt, not every next sentence.
    expect(mockPlayPronunciation.mock.calls.map((call) => call[4])).toEqual([
      expect.objectContaining({ haptic: true }),
      expect.objectContaining({ haptic: false }),
    ]);

    await finishActiveItem("item_2");

    expect(onSequenceEnd).toHaveBeenCalledTimes(1);
    expect(result.current.isAutoPlaying).toBe(false);
    expect(result.current.activeIdx).toBeNull();
  });

  it("stops audio when the reset key changes", async () => {
    const { result, rerender } = await renderHook(
      ({ resetKey }: { resetKey: string }) => useAudioSequencePlayer({ items: ITEMS, resetKey }),
      { initialProps: { resetKey: "story_a" } }
    );

    await act(async () => {
      result.current.toggleSingle(0);
    });
    expect(result.current.activeIdx).toBe(0);

    await act(async () => {
      await rerender({ resetKey: "story_b" });
    });

    expect(mockStop).toHaveBeenCalledTimes(1);
    expect(result.current.activeIdx).toBeNull();
    expect(result.current.pausedIdx).toBeNull();
  });

  it("stops owned audio on unmount without interrupting a foreign owner", async () => {
    const { result, unmount } = await renderHook(() => useAudioSequencePlayer({ items: ITEMS }));

    await act(async () => {
      result.current.toggleSingle(0);
    });

    await act(async () => {
      unmount();
    });

    expect(mockStopOwned).toHaveBeenCalledTimes(1);
    expect(mockStop).toHaveBeenCalledTimes(1);

    // Foreign owner active when another sequence unmounts must NOT be stopped.
    mockStop.mockClear();
    mockStopOwned.mockClear();
    const second = await renderHook(() => useAudioSequencePlayer({ items: ITEMS }));
    await act(async () => {
      second.result.current.toggleSingle(0);
    });
    mockActiveOwnerToken = Symbol("foreign_screen");
    await act(async () => {
      second.unmount();
    });

    expect(mockStopOwned).toHaveBeenCalledTimes(1);
    expect(mockStop).not.toHaveBeenCalled();
  });

  it("pauses the active clip for gloss inspection and reports its index", async () => {
    const { result } = await renderHook(() => useAudioSequencePlayer({ items: ITEMS }));

    await act(async () => {
      result.current.toggleSequence();
    });

    let pausedIndex: number | null = null;
    await act(async () => {
      pausedIndex = result.current.pauseActive();
    });

    expect(pausedIndex).toBe(0);
    expect(result.current.pausedIdx).toBe(0);
    expect(result.current.isAutoPlaying).toBe(false);
  });

  it("does not restart an old item when resume() resolves false after stop()", async () => {
    let resolveResume!: (ok: boolean) => void;
    mockResume.mockImplementationOnce(
      () =>
        new Promise<boolean>((resolve) => {
          resolveResume = resolve;
        })
    );

    const { result } = await renderHook(() => useAudioSequencePlayer({ items: ITEMS }));

    await act(async () => {
      result.current.toggleSingle(0);
    });
    await act(async () => {
      result.current.toggleSingle(0);
    });
    expect(result.current.pausedIdx).toBe(0);

    await act(async () => {
      result.current.toggleSingle(0);
    });
    expect(mockResume).toHaveBeenCalledTimes(1);

    await act(async () => {
      result.current.stop();
      resolveResume(false);
    });

    expect(mockPlayPronunciation).toHaveBeenCalledTimes(1);
    expect(result.current.activeIdx).toBeNull();
    expect(result.current.isAutoPlaying).toBe(false);
  });

  it("clears the sequence when another item takes over and fails", async () => {
    const { result } = await renderHook(() => useAudioSequencePlayer({ items: ITEMS }));

    await act(async () => {
      result.current.toggleSingle(0, true);
    });

    expect(result.current.activeIdx).toBe(0);

    // The manager always drops activeItemId when it reports an error.
    await act(async () => {
      mockSetState({ activeItemId: null, status: "error", errorItemId: "other_item" });
    });
    expect(result.current.activeIdx).toBeNull();
    expect(result.current.isAutoPlaying).toBe(false);
  });

  it("does not restart audio when a pending resume() fails after unmount", async () => {
    let resolveResume!: (ok: boolean) => void;
    mockResume.mockImplementationOnce(
      () =>
        new Promise<boolean>((resolve) => {
          resolveResume = resolve;
        })
    );
    const { result, unmount } = await renderHook(() => useAudioSequencePlayer({ items: ITEMS }));
    await act(async () => result.current.toggleSingle(0));
    await act(async () => result.current.toggleSingle(0));
    await act(async () => result.current.toggleSingle(0));
    expect(mockResume).toHaveBeenCalledTimes(1);

    await unmount();
    await act(async () => resolveResume(false));
    expect(mockPlayPronunciation).toHaveBeenCalledTimes(1);
  });

  it("clears activeIdx and isAutoPlaying on external idle or item switch", async () => {
    const { result } = await renderHook(() => useAudioSequencePlayer({ items: ITEMS }));

    await act(async () => {
      result.current.toggleSequence();
    });
    expect(result.current.activeIdx).toBe(0);
    expect(result.current.isAutoPlaying).toBe(true);

    await act(async () => {
      mockSetState({ activeItemId: null, status: "idle", errorItemId: null });
    });

    expect(result.current.activeIdx).toBeNull();
    expect(result.current.isAutoPlaying).toBe(false);
  });

  it("T3: stop() and resetKey change stop owned playback without disturbing foreign audio or previews", async () => {
    const { result, rerender } = await renderHook(
      ({ resetKey }: { resetKey: string }) => useAudioSequencePlayer({ items: ITEMS, resetKey }),
      { initialProps: { resetKey: "story_a" } }
    );

    // Owned paused playback is stopped via stopOwned
    await act(async () => {
      result.current.toggleSingle(0);
    });
    await act(async () => {
      result.current.toggleSingle(0);
    });
    expect(result.current.pausedIdx).toBe(0);

    await act(async () => {
      result.current.stop();
    });
    expect(mockStopOwned).toHaveBeenCalledTimes(1);
    expect(mockStop).toHaveBeenCalledTimes(1);
    expect(result.current.pausedIdx).toBeNull();
    expect(result.current.activeIdx).toBeNull();

    // Foreign owner active: stop() and resetKey change must NOT kill foreign audio or previews
    mockStop.mockClear();
    mockStopOwned.mockClear();
    mockStopPreview.mockClear();

    await act(async () => {
      result.current.toggleSingle(0);
    });
    mockActiveOwnerToken = Symbol("foreign_screen");

    await act(async () => {
      result.current.stop();
    });
    expect(mockStopOwned).toHaveBeenCalledTimes(1);
    expect(mockStop).not.toHaveBeenCalled();
    expect(mockStopPreview).not.toHaveBeenCalled();

    await act(async () => {
      await rerender({ resetKey: "story_b" });
    });
    expect(mockStop).not.toHaveBeenCalled();
    expect(mockStopPreview).not.toHaveBeenCalled();
  });

  it("T4: ignores stale onFinished callbacks after stop() or switching items", async () => {
    const { result } = await renderHook(() => useAudioSequencePlayer({ items: ITEMS }));

    await act(async () => {
      result.current.toggleSequence();
    });
    const staleCallback = mockFinishCallbacks.get("item_0");
    expect(staleCallback).toBeDefined();

    await act(async () => {
      result.current.stop();
    });
    mockPlayPronunciation.mockClear();

    await act(async () => {
      staleCallback?.();
    });
    expect(mockPlayPronunciation).not.toHaveBeenCalled();
    expect(result.current.activeIdx).toBeNull();
    expect(result.current.isAutoPlaying).toBe(false);
  });

  it("T5: pauseActive() invalidates in-flight resume() so audio never restarts behind a gloss modal", async () => {
    let resolveResume!: (ok: boolean) => void;
    mockResume.mockImplementationOnce(
      () =>
        new Promise<boolean>((resolve) => {
          resolveResume = resolve;
        })
    );

    const { result } = await renderHook(() => useAudioSequencePlayer({ items: ITEMS }));

    await act(async () => {
      result.current.toggleSingle(0);
    });
    await act(async () => {
      result.current.toggleSingle(0);
    });
    await act(async () => {
      result.current.toggleSingle(0);
    });

    // Simulate status already transitioning to playing when user opens gloss modal before resume settles
    mockState = { activeItemId: "item_0", status: "playing", errorItemId: null };
    await act(async () => {
      result.current.pauseActive();
      resolveResume(false);
    });

    expect(mockPlayPronunciation).toHaveBeenCalledTimes(1);
    expect(result.current.pausedIdx).toBe(0);
    expect(result.current.isAutoPlaying).toBe(false);
  });

  it("T6: plays and auto-advances over audioAltUrl-only items and trims whitespace URLs", async () => {
    const altItems = [
      { itemId: "item_0", audioUrl: "https://example.com/0.mp3" },
      { itemId: "item_blank", audioUrl: "   ", audioAltUrl: "  " },
      { itemId: "item_alt", audioUrl: "   ", audioAltUrl: "https://example.com/alt.mp3" },
    ];
    const { result } = await renderHook(() => useAudioSequencePlayer({ items: altItems }));

    await act(async () => {
      result.current.toggleSequence();
    });
    expect(mockPlayPronunciation).toHaveBeenLastCalledWith(
      "item_0",
      "https://example.com/0.mp3",
      1,
      null,
      expect.any(Object)
    );

    await finishActiveItem("item_0");
    expect(mockPlayPronunciation).toHaveBeenCalledTimes(2);
    expect(mockPlayPronunciation).toHaveBeenLastCalledWith(
      "item_alt",
      null,
      1,
      "https://example.com/alt.mp3",
      expect.any(Object)
    );
  });

  it("T7: toggleSequence() seamlessly adopts an already-playing single item without restarting", async () => {
    const onItemStart = jest.fn();
    const { result } = await renderHook(() =>
      useAudioSequencePlayer({ items: ITEMS, onItemStart })
    );

    await act(async () => {
      result.current.toggleSingle(0, false);
    });
    expect(mockPlayPronunciation).toHaveBeenCalledTimes(1);
    expect(result.current.isAutoPlaying).toBe(false);

    await act(async () => {
      result.current.toggleSequence();
    });
    expect(mockPlayPronunciation).toHaveBeenCalledTimes(1);
    expect(result.current.isAutoPlaying).toBe(true);
    expect(onItemStart).toHaveBeenLastCalledWith(0, "resume", true);

    await finishActiveItem("item_0");
    expect(mockPlayPronunciation).toHaveBeenCalledTimes(2);
    expect(mockPlayPronunciation.mock.calls[1][0]).toBe("item_2");
  });

  it("T8: stops orphaned audio and clears indices when items shrinks out of bounds", async () => {
    const { result, rerender } = await renderHook(
      ({ items }: { items: typeof ITEMS }) => useAudioSequencePlayer({ items }),
      { initialProps: { items: ITEMS } }
    );

    await act(async () => {
      result.current.toggleSingle(2, true);
    });
    const staleCallback = mockFinishCallbacks.get("item_2");
    expect(result.current.activeIdx).toBe(2);

    mockStopOwned.mockClear();
    await act(async () => {
      await rerender({ items: [ITEMS[0]] });
    });

    expect(mockStopOwned).toHaveBeenCalledTimes(1);
    expect(result.current.activeIdx).toBeNull();
    expect(result.current.pausedIdx).toBeNull();
    expect(result.current.isAutoPlaying).toBe(false);

    mockPlayPronunciation.mockClear();
    await act(async () => {
      staleCallback?.();
    });
    expect(mockPlayPronunciation).not.toHaveBeenCalled();

    // Repeat for a paused out-of-bounds item
    await act(async () => {
      await rerender({ items: ITEMS });
    });
    await act(async () => {
      result.current.toggleSingle(2);
    });
    await act(async () => {
      result.current.toggleSingle(2);
    });
    expect(result.current.pausedIdx).toBe(2);

    mockStopOwned.mockClear();
    await act(async () => {
      await rerender({ items: [ITEMS[0]] });
    });
    expect(mockStopOwned).toHaveBeenCalledTimes(1);
    expect(result.current.pausedIdx).toBeNull();
  });

  it("T9: play -> pause (and pauseActive) -> resume -> onFinished auto-advances cleanly", async () => {
    const { result } = await renderHook(() => useAudioSequencePlayer({ items: ITEMS }));

    // Case A: pause via toggleSequence(), resume via toggleSequence()
    await act(async () => {
      result.current.toggleSequence();
    });
    await act(async () => {
      result.current.toggleSequence();
    });
    expect(result.current.pausedIdx).toBe(0);

    await act(async () => {
      result.current.toggleSequence();
    });
    expect(mockResume).toHaveBeenCalledTimes(1);
    expect(mockPlayPronunciation).toHaveBeenCalledTimes(1);
    expect(result.current.isAutoPlaying).toBe(true);

    await finishActiveItem("item_0");
    expect(mockPlayPronunciation).toHaveBeenCalledTimes(2);
    expect(mockPlayPronunciation.mock.calls[1][0]).toBe("item_2");

    // Case B: pause via pauseActive(), resume via toggleSingle(0, true)
    await act(async () => {
      result.current.stop();
    });
    mockPlayPronunciation.mockClear();
    mockResume.mockClear();

    await act(async () => {
      result.current.toggleSequence();
    });
    await act(async () => {
      expect(result.current.pauseActive()).toBe(0);
    });
    await act(async () => {
      result.current.toggleSingle(0, true);
    });
    expect(mockResume).toHaveBeenCalledTimes(1);
    expect(mockPlayPronunciation).toHaveBeenCalledTimes(1);

    await finishActiveItem("item_0");
    expect(mockPlayPronunciation).toHaveBeenCalledTimes(2);
    expect(mockPlayPronunciation.mock.calls[1][0]).toBe("item_2");
  });
});
