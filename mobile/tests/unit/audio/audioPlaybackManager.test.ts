import { createAudioPlayer } from "expo-audio";
import Constants from "expo-constants";
import { File } from "expo-file-system";
import { SuraytAudioManager } from "../../../src/engine/audio";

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
      release: jest.fn(),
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
      release: jest.fn(),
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
      release: jest.fn(),
      addListener: jest.fn(() => ({ remove: jest.fn() })),
    };
    const secondPlayer = {
      play: jest.fn(),
      pause: jest.fn(),
      release: jest.fn(),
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
      release: jest.fn(),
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

    // Pause keeps the player alive without calling release()
    expect(manager.pause()).toBe(true);
    expect(mockPlayer.pause).toHaveBeenCalledTimes(1);
    expect(mockPlayer.release).not.toHaveBeenCalled();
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
      release: jest.fn(),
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
      release: jest.fn(),
      setPlaybackRate: jest.fn(),
      addListener: jest.fn(() => ({ remove: jest.fn() })),
    };
    const glossPlayer = {
      play: jest.fn(),
      pause: jest.fn(),
      release: jest.fn(),
      setPlaybackRate: jest.fn(),
      addListener: jest.fn(() => ({ remove: jest.fn() })),
    };
    (createAudioPlayer as jest.Mock)
      .mockReturnValueOnce(pausedPlayer)
      .mockReturnValueOnce(glossPlayer);

    const manager = new SuraytAudioManager();
    await manager.playPronunciation("story_sent_5", "https://textbook.surayt.com/ok5.mp3");
    manager.pause();
    expect(pausedPlayer.release).not.toHaveBeenCalled();

    await manager.playPronunciation("story_gloss_w1", "https://textbook.surayt.com/ok1.mp3");
    expect(pausedPlayer.release).toHaveBeenCalledTimes(1);
    expect(glossPlayer.play).toHaveBeenCalledTimes(1);
    expect(manager.getPlaybackState()).toEqual({
      activeItemId: "story_gloss_w1",
      status: "playing",
      errorItemId: null,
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
        release: jest.fn(),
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
        release: jest.fn(),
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
        release: jest.fn(),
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
        release: jest.fn(),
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
  });
});
