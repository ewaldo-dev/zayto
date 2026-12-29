import { createAudioPlayer } from "expo-audio";
import Constants from "expo-constants";
import { File } from "expo-file-system";
import * as hapticsUtils from "../../../src/core/utils/hapticsUtils";
import { AudioSettlementReason, SuraytAudioManager } from "../../../src/engine/audio";
import { disposeManagedAudioPlayer } from "../../../src/engine/audioPlayerAdapter";

jest.mock("expo-constants", () => ({
  __esModule: true,
  default: {
    expoConfig: {
      hostUri: "192.168.1.42:8081",
    },
  },
}));

jest.mock("expo-file-system", () => {
  class MockFile {
    public uri: string;
    public exists = false;
    public size = 0;
    public delete = jest.fn(() => {
      this.exists = false;
    });
    public move = jest.fn((dest: MockFile) => {
      dest.exists = this.exists;
      dest.size = this.size;
      this.exists = false;
    });
    public info = jest.fn(() => ({ size: this.size }));

    constructor(base: { uri?: string } | string, name?: string) {
      const baseUri = typeof base === "string" ? base : (base?.uri ?? "file:///cache");
      this.uri = name ? `${baseUri}/${name}` : baseUri;
    }

    static downloadFileAsync = jest.fn();
  }

  class MockDirectory {
    public uri: string;
    public exists = true;
    public create = jest.fn();

    constructor(base: { uri?: string } | string, name?: string) {
      const baseUri = typeof base === "string" ? base : (base?.uri ?? "file:///cache");
      this.uri = name ? `${baseUri}/${name}` : baseUri;
    }
  }

  return {
    File: MockFile,
    Directory: MockDirectory,
    Paths: {
      cache: { uri: "file:///cache" },
      bundle: { uri: "file:///bundle" },
    },
  };
});

jest.mock("../../../src/engine/offlineAudioResolver", () => ({
  ...jest.requireActual("../../../src/engine/offlineAudioResolver"),
  resolveBundledAudioUri: jest.fn((url: string) =>
    url.startsWith("https://textbook.surayt.com/ok") ? `file:///bundled/${url.slice(-6)}` : null
  ),
}));

describe("SuraytAudioManager playback state and race-condition safety", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (createAudioPlayer as jest.Mock).mockReset();
  });

  test("transitions through loading -> playing -> idle when playback finishes", async () => {
    const capture: { cb: ((status: { didJustFinish?: boolean }) => void) | null } = { cb: null };
    const mockPlayer = {
      play: jest.fn(),
      pause: jest.fn(),
      remove: jest.fn(),
      setPlaybackRate: jest.fn(),
      addListener: jest.fn((_event: string, cb: (status: { didJustFinish?: boolean }) => void) => {
        capture.cb = cb;
        return { remove: jest.fn() };
      }),
    };
    (createAudioPlayer as jest.Mock).mockReturnValueOnce(mockPlayer);

    const manager = new SuraytAudioManager();
    const statuses: string[] = [];
    const unsubscribe = manager.subscribe(() => {
      statuses.push(
        `${manager.getPlaybackState().status}:${manager.getPlaybackState().activeItemId}`
      );
    });

    const ok = await manager.playPronunciation("w_1", "https://textbook.surayt.com/ok1.mp3");
    expect(ok).toBe(true);
    expect(mockPlayer.play).toHaveBeenCalledTimes(1);
    expect(manager.getPlaybackState()).toEqual({
      activeItemId: "w_1",
      status: "playing",
      errorItemId: null,
    });

    // Simulate playback completion event from expo-audio
    capture.cb?.({ didJustFinish: true });
    expect(manager.getPlaybackState()).toEqual({
      activeItemId: null,
      status: "idle",
      errorItemId: null,
    });
    expect(statuses).toEqual(["loading:w_1", "playing:w_1", "idle:null"]);
    unsubscribe();
  });

  test("togglePronunciation stops active item when tapped a second time", async () => {
    const mockPlayer = {
      play: jest.fn(),
      pause: jest.fn(),
      remove: jest.fn(),
      addListener: jest.fn(() => ({ remove: jest.fn() })),
    };
    (createAudioPlayer as jest.Mock).mockReturnValueOnce(mockPlayer);

    const manager = new SuraytAudioManager();
    await manager.togglePronunciation("w_toggle", "https://textbook.surayt.com/ok2.mp3");
    expect(manager.getPlaybackState().status).toBe("playing");

    const toggled = await manager.togglePronunciation(
      "w_toggle",
      "https://textbook.surayt.com/ok2.mp3"
    );
    expect(toggled).toBe(false);
    expect(mockPlayer.pause).toHaveBeenCalledTimes(1);
    expect(manager.getPlaybackState()).toEqual({
      activeItemId: null,
      status: "idle",
      errorItemId: null,
    });
  });

  test("cancels stale overlapping play requests so only the latest request plays", async () => {
    const firstPlayer = {
      play: jest.fn(),
      pause: jest.fn(),
      remove: jest.fn(),
      addListener: jest.fn(() => ({ remove: jest.fn() })),
    };
    const secondPlayer = {
      play: jest.fn(),
      pause: jest.fn(),
      remove: jest.fn(),
      addListener: jest.fn(() => ({ remove: jest.fn() })),
    };
    (createAudioPlayer as jest.Mock)
      .mockReturnValueOnce(secondPlayer)
      .mockReturnValueOnce(firstPlayer);

    const manager = new SuraytAudioManager();

    // Launch two overlapping requests without awaiting the first
    const p1 = manager.playPronunciation("w_first", "https://textbook.surayt.com/ok1.mp3");
    const p2 = manager.playPronunciation("w_second", "https://textbook.surayt.com/ok2.mp3");

    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1).toBe(false);
    expect(r2).toBe(true);
    expect(manager.getPlaybackState()).toEqual({
      activeItemId: "w_second",
      status: "playing",
      errorItemId: null,
    });
    expect(createAudioPlayer).toHaveBeenCalledTimes(1);
    expect(secondPlayer.play).toHaveBeenCalledTimes(1);
  });

  test("records error state when no audio source is available", async () => {
    const manager = new SuraytAudioManager();
    const ok = await manager.playPronunciation("w_missing", null);
    expect(ok).toBe(false);
    expect(manager.getPlaybackState()).toEqual({
      activeItemId: null,
      status: "error",
      errorItemId: "w_missing",
    });
  });

  test("blocks unbundled remote textbook.surayt.com playback in production (__DEV__ = false)", async () => {
    const g = globalThis as { __DEV__?: boolean };
    const previousDev = g.__DEV__;
    g.__DEV__ = false;

    try {
      const manager = new SuraytAudioManager();
      const ok = await manager.playPronunciation(
        "w_unbundled",
        "https://textbook.surayt.com/unbundled.mp3"
      );
      expect(ok).toBe(false);
      expect(createAudioPlayer).not.toHaveBeenCalled();
      expect(manager.getPlaybackState()).toEqual({
        activeItemId: null,
        status: "error",
        errorItemId: "w_unbundled",
      });
    } finally {
      g.__DEV__ = previousDev;
    }
  });

  test("pauses and resumes active clip without recreating player and preserves onFinished", async () => {
    const capture: { cb: ((status: { didJustFinish?: boolean }) => void) | null } = { cb: null };
    const onFinished = jest.fn();
    const mockPlayer = {
      play: jest.fn(),
      pause: jest.fn(),
      remove: jest.fn(),
      setPlaybackRate: jest.fn(),
      addListener: jest.fn((_event: string, cb: (status: { didJustFinish?: boolean }) => void) => {
        capture.cb = cb;
        return { remove: jest.fn() };
      }),
    };
    (createAudioPlayer as jest.Mock).mockReturnValueOnce(mockPlayer);

    const manager = new SuraytAudioManager();
    await manager.playPronunciation(
      "story_sent_5",
      "https://textbook.surayt.com/ok5.mp3",
      1.0,
      null,
      onFinished
    );
    expect(mockPlayer.play).toHaveBeenCalledTimes(1);

    // Pause keeps the player alive without calling remove()
    expect(manager.pause()).toBe(true);
    expect(mockPlayer.pause).toHaveBeenCalledTimes(1);
    expect(mockPlayer.remove).not.toHaveBeenCalled();
    expect(manager.getPlaybackState()).toEqual({
      activeItemId: "story_sent_5",
      status: "paused",
      errorItemId: null,
    });

    // Resume continues the exact same player instance
    expect(await manager.resume()).toBe(true);
    expect(createAudioPlayer).toHaveBeenCalledTimes(1);
    expect(mockPlayer.play).toHaveBeenCalledTimes(2);
    expect(manager.getPlaybackState().status).toBe("playing");

    // Completion callback still fires on the resumed player
    capture.cb?.({ didJustFinish: true });
    expect(onFinished).toHaveBeenCalledTimes(1);
    expect(manager.getPlaybackState().status).toBe("idle");
  });

  test("defers setPlaybackRate while paused to prevent iOS AVPlayer auto-play and applies on resume", async () => {
    const mockPlayer = {
      play: jest.fn(),
      pause: jest.fn(),
      remove: jest.fn(),
      setPlaybackRate: jest.fn(),
      addListener: jest.fn(() => ({ remove: jest.fn() })),
    };
    (createAudioPlayer as jest.Mock).mockReturnValueOnce(mockPlayer);

    const manager = new SuraytAudioManager();
    await manager.playPronunciation("para_1", "https://textbook.surayt.com/ok1.mp3", 1.0);
    expect(mockPlayer.setPlaybackRate).not.toHaveBeenCalled();

    // Switching speed while paused must NOT touch the native player
    manager.pause();
    manager.setPlaybackRate(0.75);
    expect(mockPlayer.setPlaybackRate).not.toHaveBeenCalled();

    // New rate is applied only when resume() runs
    await manager.resume();
    expect(mockPlayer.setPlaybackRate).toHaveBeenCalledTimes(1);
    expect(mockPlayer.setPlaybackRate).toHaveBeenCalledWith(0.75);
    expect(mockPlayer.play).toHaveBeenCalledTimes(2);
  });

  test("releases paused player cleanly when a different URL starts playing", async () => {
    const pausedPlayer = {
      play: jest.fn(),
      pause: jest.fn(),
      remove: jest.fn(),
      setPlaybackRate: jest.fn(),
      addListener: jest.fn(() => ({ remove: jest.fn() })),
    };
    const glossPlayer = {
      play: jest.fn(),
      pause: jest.fn(),
      remove: jest.fn(),
      setPlaybackRate: jest.fn(),
      addListener: jest.fn(() => ({ remove: jest.fn() })),
    };
    (createAudioPlayer as jest.Mock)
      .mockReturnValueOnce(pausedPlayer)
      .mockReturnValueOnce(glossPlayer);

    const manager = new SuraytAudioManager();
    await manager.playPronunciation("story_sent_5", "https://textbook.surayt.com/ok5.mp3");
    manager.pause();
    expect(pausedPlayer.remove).not.toHaveBeenCalled();

    await manager.playPronunciation("story_gloss_w1", "https://textbook.surayt.com/ok1.mp3");
    expect(pausedPlayer.remove).toHaveBeenCalledTimes(1);
    expect(glossPlayer.play).toHaveBeenCalledTimes(1);
    expect(manager.getPlaybackState()).toEqual({
      activeItemId: "story_gloss_w1",
      status: "playing",
      errorItemId: null,
    });
  });

  describe("settlement lifecycle and ownership-scoped stop", () => {
    test("settles finished once on duplicate didJustFinish events and invokes legacy onFinished", async () => {
      const capture: {
        cb:
          | ((status: {
              didJustFinish?: boolean;
              error?: string | null;
              playbackState?: string;
              mediaServicesDidReset?: boolean;
            }) => void)
          | null;
      } = { cb: null };
      const mockPlayer = {
        play: jest.fn(),
        pause: jest.fn(),
        remove: jest.fn(),
        setPlaybackRate: jest.fn(),
        addListener: jest.fn((_event: string, cb: NonNullable<typeof capture.cb>) => {
          capture.cb = cb;
          return { remove: jest.fn() };
        }),
      };
      (createAudioPlayer as jest.Mock).mockReturnValueOnce(mockPlayer);

      const onFinished = jest.fn();
      const onSettled = jest.fn<void, [AudioSettlementReason]>();
      const manager = new SuraytAudioManager();

      await manager.playPronunciation("w_dup", "https://textbook.surayt.com/ok1.mp3", 1.0, null, {
        onFinished,
        onSettled,
      });

      capture.cb?.({ didJustFinish: true });
      capture.cb?.({ didJustFinish: true });

      expect(onFinished).toHaveBeenCalledTimes(1);
      expect(onSettled).toHaveBeenCalledTimes(1);
      expect(onSettled).toHaveBeenCalledWith("finished");
      expect(mockPlayer.remove).toHaveBeenCalledTimes(1);
    });

    test.each([
      { name: "status.error", status: { error: "codec error" } },
      { name: "playbackState failed", status: { playbackState: "failed" } },
      { name: "mediaServicesDidReset", status: { mediaServicesDidReset: true } },
    ])("settles error on mid-playback $name", async ({ status }) => {
      const capture: { cb: ((s: typeof status) => void) | null } = { cb: null };
      const mockPlayer = {
        play: jest.fn(),
        pause: jest.fn(),
        remove: jest.fn(),
        setPlaybackRate: jest.fn(),
        addListener: jest.fn((_event: string, cb: (s: typeof status) => void) => {
          capture.cb = cb;
          return { remove: jest.fn() };
        }),
      };
      (createAudioPlayer as jest.Mock).mockReturnValueOnce(mockPlayer);

      const onSettled = jest.fn<void, [AudioSettlementReason]>();
      const manager = new SuraytAudioManager();
      await manager.playPronunciation("w_err", "https://textbook.surayt.com/ok1.mp3", 1.0, null, {
        onSettled,
      });

      capture.cb?.(status);

      expect(onSettled).toHaveBeenCalledTimes(1);
      expect(onSettled).toHaveBeenCalledWith("error");
      expect(manager.getPlaybackState()).toEqual({
        activeItemId: null,
        status: "error",
        errorItemId: "w_err",
      });
    });

    test("settles error when no audio source is available", async () => {
      const onSettled = jest.fn<void, [AudioSettlementReason]>();
      const manager = new SuraytAudioManager();

      const ok = await manager.playPronunciation("w_none", null, 1.0, null, { onSettled });
      expect(ok).toBe(false);
      expect(onSettled).toHaveBeenCalledTimes(1);
      expect(onSettled).toHaveBeenCalledWith("error");
    });

    test("settles stopped on stop() and preempted when a new request starts", async () => {
      const firstPlayer = {
        play: jest.fn(),
        pause: jest.fn(),
        remove: jest.fn(),
        setPlaybackRate: jest.fn(),
        addListener: jest.fn(() => ({ remove: jest.fn() })),
      };
      const secondPlayer = {
        play: jest.fn(),
        pause: jest.fn(),
        remove: jest.fn(),
        setPlaybackRate: jest.fn(),
        addListener: jest.fn(() => ({ remove: jest.fn() })),
      };
      (createAudioPlayer as jest.Mock)
        .mockReturnValueOnce(firstPlayer)
        .mockReturnValueOnce(secondPlayer);

      const firstSettled = jest.fn<void, [AudioSettlementReason]>();
      const secondSettled = jest.fn<void, [AudioSettlementReason]>();
      const manager = new SuraytAudioManager();

      await manager.playPronunciation("w_1", "https://textbook.surayt.com/ok1.mp3", 1.0, null, {
        onSettled: firstSettled,
      });
      await manager.playPronunciation("w_2", "https://textbook.surayt.com/ok2.mp3", 1.0, null, {
        onSettled: secondSettled,
      });

      expect(firstSettled).toHaveBeenCalledTimes(1);
      expect(firstSettled).toHaveBeenCalledWith("preempted");
      expect(secondSettled).not.toHaveBeenCalled();

      manager.stop();
      expect(secondSettled).toHaveBeenCalledTimes(1);
      expect(secondSettled).toHaveBeenCalledWith("stopped");
    });

    test("stopOwned stops matching owner (including while loading) and ignores foreign owner", async () => {
      const mockPlayer = {
        play: jest.fn(),
        pause: jest.fn(),
        remove: jest.fn(),
        setPlaybackRate: jest.fn(),
        addListener: jest.fn(() => ({ remove: jest.fn() })),
      };
      (createAudioPlayer as jest.Mock).mockReturnValueOnce(mockPlayer);

      const ownerA = Symbol("ownerA");
      const ownerB = Symbol("ownerB");
      const settledA = jest.fn<void, [AudioSettlementReason]>();
      const manager = new SuraytAudioManager();

      // Call stopOwned synchronously while loading (before awaiting playPronunciation)
      const pending = manager.playPronunciation(
        "w_owned",
        "https://textbook.surayt.com/ok1.mp3",
        1.0,
        null,
        { ownerToken: ownerA, onSettled: settledA }
      );
      expect(manager.stopOwned(ownerB)).toBe(false);
      expect(manager.stopOwned(ownerA)).toBe(true);
      expect(await pending).toBe(false);
      expect(settledA).toHaveBeenCalledTimes(1);
      expect(settledA).toHaveBeenCalledWith("stopped");
      expect(createAudioPlayer).not.toHaveBeenCalled();
    });

    test("stale request throwing during playback does not clobber newer request", async () => {
      const manager = new SuraytAudioManager();
      const firstSettled = jest.fn<void, [AudioSettlementReason]>();
      const secondSettled = jest.fn<void, [AudioSettlementReason]>();
      const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});

      const goodPlayer = {
        play: jest.fn(),
        pause: jest.fn(),
        remove: jest.fn(),
        setPlaybackRate: jest.fn(),
        addListener: jest.fn(() => ({ remove: jest.fn() })),
      };
      const firstPlayer = {
        play: jest.fn(() => {
          // Simulate preemption happening right before play() throws.
          void manager.playPronunciation("w_ok", "https://textbook.surayt.com/ok2.mp3", 1.0, null, {
            onSettled: secondSettled,
          });
          throw new Error("boom");
        }),
        pause: jest.fn(),
        remove: jest.fn(),
        setPlaybackRate: jest.fn(),
        addListener: jest.fn(() => ({ remove: jest.fn() })),
      };
      (createAudioPlayer as jest.Mock)
        .mockReturnValueOnce(firstPlayer)
        .mockReturnValueOnce(goodPlayer);

      const r1 = await manager.playPronunciation(
        "w_bad",
        "https://textbook.surayt.com/ok1.mp3",
        1.0,
        null,
        { onSettled: firstSettled }
      );
      await Promise.resolve();
      await Promise.resolve();

      expect(r1).toBe(false);
      expect(firstSettled).toHaveBeenCalledTimes(1);
      expect(firstSettled).toHaveBeenCalledWith("preempted");
      expect(secondSettled).not.toHaveBeenCalled();
      expect(manager.getPlaybackState().activeItemId).toBe("w_ok");
      expect(manager.getPlaybackState().status).not.toBe("error");
      warnSpy.mockRestore();
    });
  });

  describe("dev local audio and remote download fallbacks", () => {
    const mockDownload = File.downloadFileAsync as jest.Mock;
    const originalHostUri = Constants.expoConfig?.hostUri;
    const originalDevAudioEnv = process.env.EXPO_PUBLIC_DEV_AUDIO;

    beforeEach(() => {
      mockDownload.mockReset();
      process.env.EXPO_PUBLIC_DEV_AUDIO = "1";
      if (Constants.expoConfig) {
        Constants.expoConfig.hostUri = "192.168.1.42:8081";
      }
    });

    afterEach(() => {
      jest.useRealTimers();
      if (originalDevAudioEnv === undefined) {
        delete process.env.EXPO_PUBLIC_DEV_AUDIO;
      } else {
        process.env.EXPO_PUBLIC_DEV_AUDIO = originalDevAudioEnv;
      }
      if (Constants.expoConfig) {
        Constants.expoConfig.hostUri = originalHostUri;
      }
    });

    test("tries dev local server before remote URL and moves validated temp file to cache", async () => {
      const mockPlayer = {
        play: jest.fn(),
        pause: jest.fn(),
        remove: jest.fn(),
        addListener: jest.fn(() => ({ remove: jest.fn() })),
      };
      (createAudioPlayer as jest.Mock).mockReturnValueOnce(mockPlayer);

      mockDownload.mockImplementationOnce(async (_url: string, dest: File & { size: number }) => {
        dest.exists = true;
        dest.size = 4096;
        return dest;
      });

      const manager = new SuraytAudioManager();
      const ok = await manager.playPronunciation(
        "w_dev_ok",
        "https://textbook.surayt.com/files/14186.mp3"
      );

      expect(ok).toBe(true);
      expect(mockDownload).toHaveBeenCalledTimes(1);
      expect(mockDownload.mock.calls[0][0]).toBe("http://192.168.1.42:8765/14186.mp3");
      expect(mockDownload.mock.calls[0][1].uri).toMatch(/\.tmp$/);
      expect(createAudioPlayer).toHaveBeenCalledWith(
        "file:///cache/surayt_audio_cache/url_14186.mp3"
      );
    });

    test("discards timed-out dev temp file and falls back to remote download without path collision", async () => {
      jest.useFakeTimers();
      const mockPlayer = {
        play: jest.fn(),
        pause: jest.fn(),
        remove: jest.fn(),
        addListener: jest.fn(() => ({ remove: jest.fn() })),
      };
      (createAudioPlayer as jest.Mock).mockReturnValueOnce(mockPlayer);

      const stale: {
        resolve: ((value: unknown) => void) | null;
        dest: (File & { size: number }) | null;
      } = { resolve: null, dest: null };

      mockDownload
        .mockImplementationOnce((_url: string, dest: File & { size: number }) => {
          stale.dest = dest;
          return new Promise((resolve) => {
            stale.resolve = resolve;
          });
        })
        .mockImplementationOnce(async (_url: string, dest: File & { size: number }) => {
          dest.exists = true;
          dest.size = 4096;
          return dest;
        });

      const manager = new SuraytAudioManager();
      const playPromise = manager.playPronunciation(
        "w_timeout",
        "https://textbook.surayt.com/files/14187.mp3"
      );

      await jest.advanceTimersByTimeAsync(1500);
      const ok = await playPromise;

      expect(ok).toBe(true);
      expect(mockDownload).toHaveBeenCalledTimes(2);
      const devDest = mockDownload.mock.calls[0][1];
      const remoteDest = mockDownload.mock.calls[1][1];
      expect(devDest.uri).not.toBe(remoteDest.uri);

      // Late completion of timed-out dev download deletes its own temp file
      stale.dest!.exists = true;
      stale.dest!.size = 4096;
      stale.resolve?.(stale.dest);
      await Promise.resolve();
      expect(stale.dest!.delete).toHaveBeenCalledTimes(1);
    });

    test("deletes undersized downloads and restores remote streaming fallback when all downloads fail", async () => {
      const mockPlayer = {
        play: jest.fn(),
        pause: jest.fn(),
        remove: jest.fn(),
        addListener: jest.fn(() => ({ remove: jest.fn() })),
      };
      (createAudioPlayer as jest.Mock).mockReturnValueOnce(mockPlayer);

      mockDownload
        .mockImplementationOnce(async (_url: string, dest: File & { size: number }) => {
          dest.exists = true;
          dest.size = 128;
          return dest;
        })
        .mockRejectedValueOnce(new Error("network down"));

      const remoteUrl = "https://textbook.surayt.com/files/14188.mp3";
      const manager = new SuraytAudioManager();
      const ok = await manager.playPronunciation("w_stream_fallback", remoteUrl);

      expect(ok).toBe(true);
      expect(mockDownload).toHaveBeenCalledTimes(2);
      expect(mockDownload.mock.calls[0][1].delete).toHaveBeenCalledTimes(1);
      expect(createAudioPlayer).toHaveBeenCalledWith(remoteUrl);
    });

    test("skips local dev server completely when EXPO_PUBLIC_DEV_AUDIO is unset", async () => {
      delete process.env.EXPO_PUBLIC_DEV_AUDIO;
      const mockPlayer = {
        play: jest.fn(),
        pause: jest.fn(),
        remove: jest.fn(),
        addListener: jest.fn(() => ({ remove: jest.fn() })),
      };
      (createAudioPlayer as jest.Mock).mockReturnValueOnce(mockPlayer);

      mockDownload.mockImplementationOnce(async (_url: string, dest: File & { size: number }) => {
        dest.exists = true;
        dest.size = 4096;
        return dest;
      });

      const remoteUrl = "https://textbook.surayt.com/files/14189.mp3";
      const manager = new SuraytAudioManager();
      const ok = await manager.playPronunciation("w_no_dev_env", remoteUrl);

      expect(ok).toBe(true);
      expect(mockDownload).toHaveBeenCalledTimes(1);
      expect(mockDownload.mock.calls[0][0]).toBe(remoteUrl);
    });

    test("handles synchronous re-entry inside onSettled('preempted') without clobbering the winning request", async () => {
      const p1 = {
        play: jest.fn(),
        pause: jest.fn(),
        remove: jest.fn(),
        setPlaybackRate: jest.fn(),
        addListener: jest.fn(() => ({ remove: jest.fn() })),
      };
      const p3 = {
        play: jest.fn(),
        pause: jest.fn(),
        remove: jest.fn(),
        setPlaybackRate: jest.fn(),
        addListener: jest.fn(() => ({ remove: jest.fn() })),
      };
      (createAudioPlayer as jest.Mock).mockReturnValueOnce(p1).mockReturnValueOnce(p3);

      const manager = new SuraytAudioManager();
      const events: string[] = [];
      const owner1 = Symbol("owner_1");
      const owner2 = Symbol("owner_2");
      const owner3 = Symbol("owner_3");

      await manager.playPronunciation("w_1", "https://textbook.surayt.com/ok1.mp3", 1.0, null, {
        ownerToken: owner1,
        onSettled: (reason) => {
          events.push(`w_1:${reason}`);
          void manager.playPronunciation("w_3", "https://textbook.surayt.com/ok3.mp3", 1.0, null, {
            ownerToken: owner3,
            onSettled: (r3) => events.push(`w_3:${r3}`),
          });
        },
      });

      const ok2 = await manager.playPronunciation(
        "w_2",
        "https://textbook.surayt.com/ok2.mp3",
        1.0,
        null,
        {
          ownerToken: owner2,
          onSettled: (r2) => events.push(`w_2:${r2}`),
        }
      );

      expect(ok2).toBe(false);
      expect(events).toEqual(["w_1:preempted", "w_2:preempted"]);
      expect(manager.getPlaybackState().activeItemId).toBe("w_3");
      expect(manager.stopOwned(owner2)).toBe(false);
      expect(manager.stopOwned(owner3)).toBe(true);
      expect(events).toEqual(["w_1:preempted", "w_2:preempted", "w_3:stopped"]);
    });

    test("isolates exceptions thrown by onSettled('preempted') and 'stopped'", async () => {
      const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
      const p1 = {
        play: jest.fn(),
        pause: jest.fn(),
        remove: jest.fn(),
        setPlaybackRate: jest.fn(),
        addListener: jest.fn(() => ({ remove: jest.fn() })),
      };
      const p2 = {
        play: jest.fn(),
        pause: jest.fn(),
        remove: jest.fn(),
        setPlaybackRate: jest.fn(),
        addListener: jest.fn(() => ({ remove: jest.fn() })),
      };
      (createAudioPlayer as jest.Mock).mockReturnValueOnce(p1).mockReturnValueOnce(p2);

      const manager = new SuraytAudioManager();
      await manager.playPronunciation("w_1", "https://textbook.surayt.com/ok1.mp3", 1.0, null, {
        onSettled: () => {
          throw new Error("boom preempt");
        },
      });

      const ok2 = await manager.playPronunciation(
        "w_2",
        "https://textbook.surayt.com/ok2.mp3",
        1.0,
        null,
        {
          onSettled: () => {
            throw new Error("boom stop");
          },
        }
      );

      expect(ok2).toBe(true);
      expect(manager.getPlaybackState().activeItemId).toBe("w_2");
      expect(() => manager.stop()).not.toThrow();
      expect(manager.getPlaybackState().status).toBe("idle");
      warnSpy.mockRestore();
    });

    test("togglePronunciation forwards ownerToken and fires symmetric selection haptic on stop", async () => {
      const hapticSpy = jest
        .spyOn(hapticsUtils, "triggerSelectionHaptic")
        .mockImplementation(() => {});

      const mockPlayer = {
        play: jest.fn(),
        pause: jest.fn(),
        remove: jest.fn(),
        setPlaybackRate: jest.fn(),
        addListener: jest.fn(() => ({ remove: jest.fn() })),
      };
      (createAudioPlayer as jest.Mock).mockReturnValueOnce(mockPlayer);

      const manager = new SuraytAudioManager();
      const owner = Symbol("toggle_owner");
      await manager.togglePronunciation("w_tog", "https://textbook.surayt.com/ok1.mp3", 1.0, null, {
        ownerToken: owner,
      });
      expect(hapticSpy).toHaveBeenCalledTimes(1);

      const stoppedByToggle = await manager.togglePronunciation(
        "w_tog",
        "https://textbook.surayt.com/ok1.mp3",
        1.0,
        null,
        { ownerToken: owner }
      );
      expect(stoppedByToggle).toBe(false);
      expect(hapticSpy).toHaveBeenCalledTimes(2);
      expect(manager.getPlaybackState().status).toBe("idle");
      hapticSpy.mockRestore();
    });

    test("rejects empty itemId cleanly without leaving dangling owner state", async () => {
      const manager = new SuraytAudioManager();
      const owner = Symbol("empty_owner");
      const onSettled = jest.fn<void, [AudioSettlementReason]>();

      const ok = await manager.playPronunciation(
        "",
        "https://textbook.surayt.com/ok1.mp3",
        1.0,
        null,
        {
          ownerToken: owner,
          onSettled,
        }
      );

      expect(ok).toBe(false);
      expect(onSettled).toHaveBeenCalledWith("error");
      expect(manager.stopOwned(owner)).toBe(false);
    });
  });

  describe("start races and cleanup", () => {
    const OK_URL = "https://textbook.surayt.com/ok1.mp3";
    const buildPlayer = () => {
      const subRemove = jest.fn();
      return {
        play: jest.fn(),
        pause: jest.fn(),
        remove: jest.fn(),
        setPlaybackRate: jest.fn(),
        addListener: jest.fn(() => ({ remove: subRemove })),
        subRemove,
      };
    };

    test("applies a rate change made while loading or starting", async () => {
      const manager = new SuraytAudioManager();
      const loading = buildPlayer();
      (createAudioPlayer as jest.Mock).mockReturnValueOnce(loading);
      const pending = manager.playPronunciation("w_loading", OK_URL, 1.0);
      manager.setPlaybackRate(0.75);
      await pending;
      expect(loading.setPlaybackRate).toHaveBeenCalledTimes(1);
      expect(loading.setPlaybackRate).toHaveBeenCalledWith(0.75);

      const starting = buildPlayer();
      starting.play.mockImplementation(() => manager.setPlaybackRate(0.75));
      (createAudioPlayer as jest.Mock).mockReturnValueOnce(starting);
      await manager.playPronunciation("w_starting", OK_URL, 1.0);
      expect(starting.setPlaybackRate).toHaveBeenLastCalledWith(0.75);
      expect(manager.getPlaybackState().status).toBe("playing");
    });

    test("releases a player that was stopped while it was starting", async () => {
      const manager = new SuraytAudioManager();
      const player = buildPlayer();
      player.play.mockImplementation(() => manager.stop());
      (createAudioPlayer as jest.Mock).mockReturnValueOnce(player);
      expect(await manager.playPronunciation("w_stop", OK_URL)).toBe(false);
      expect(player.remove).toHaveBeenCalledTimes(1);
      expect(player.subRemove).toHaveBeenCalledTimes(1);
      expect(manager.getPlaybackState().status).toBe("idle");

      const preview = buildPlayer();
      preview.play.mockImplementation(() => manager.stopPreview());
      (createAudioPlayer as jest.Mock).mockReturnValueOnce(preview);
      expect(await manager.playPreview("w_preview", OK_URL)).toBe(false);
      expect(preview.remove).toHaveBeenCalledTimes(1);
      expect(preview.subRemove).toHaveBeenCalledTimes(1);
    });

    test("releases the listener and player once when play() throws", async () => {
      const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
      const manager = new SuraytAudioManager();
      const player = buildPlayer();
      player.play.mockImplementation(() => {
        throw new Error("play failed");
      });
      (createAudioPlayer as jest.Mock).mockReturnValueOnce(player);
      expect(await manager.playPronunciation("w_throw", OK_URL)).toBe(false);
      manager.stop();
      expect(player.remove).toHaveBeenCalledTimes(1);
      expect(player.subRemove).toHaveBeenCalledTimes(1);
      warnSpy.mockRestore();
    });

    test("disposes a managed player once and still removes it when pause() throws", () => {
      const player = buildPlayer();
      player.pause.mockImplementation(() => {
        throw new Error("already released");
      });
      const managed = { kind: "native", player } as unknown as Parameters<
        typeof disposeManagedAudioPlayer
      >[0];
      disposeManagedAudioPlayer(managed);
      disposeManagedAudioPlayer(managed);
      expect(player.remove).toHaveBeenCalledTimes(1);
    });
  });
});
