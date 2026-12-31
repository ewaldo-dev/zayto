import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import { Platform as ReactNativePlatform } from "react-native";
import { useAppStore } from "../../../src/store/useAppStore";

/** Read once: react-native resolves its exports again after `jest.resetModules`. */
const Platform = ReactNativePlatform as { OS: string };

type StatusCallback = (status: Record<string, unknown>) => void;

function buildPlayer() {
  const listeners: StatusCallback[] = [];
  return {
    volume: 1,
    play: jest.fn(),
    pause: jest.fn(),
    remove: jest.fn(),
    release: jest.fn(),
    seekTo: jest.fn(async () => undefined),
    addListener: jest.fn((_event: string, cb: StatusCallback) => {
      listeners.push(cb);
      return { remove: jest.fn() };
    }),
    emit: (status: Record<string, unknown>) => listeners.forEach((cb) => cb(status)),
  };
}

const flush = () => jest.advanceTimersByTimeAsync(0);
const createPlayer = createAudioPlayer as jest.Mock;
const loadAssets = jest.fn(async (_modules: number[]) => undefined as void);

/** Players and the audio mode are module state, so every test loads the modules again. */
function loadModules() {
  jest.resetModules();
  jest.doMock("expo-asset", () => ({ Asset: { loadAsync: loadAssets } }));
  jest.doMock("expo-audio", () => ({ createAudioPlayer, setAudioModeAsync }));
  jest.doMock("../../../src/store/useAppStore", () => ({ useAppStore }));
  jest.doMock("react-native", () => ({ Platform }));
  return {
    ...(require("../../../src/engine/feedbackSounds") as typeof import("../../../src/engine/feedbackSounds")),
    ...(require("../../../src/engine/cueClock") as typeof import("../../../src/engine/cueClock")),
  };
}

describe("feedbackSounds", () => {
  let players: ReturnType<typeof buildPlayer>[];
  let warnSpy: jest.SpyInstance;
  const originalOs = Platform.OS;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    Platform.OS = "android";
    players = [];
    createPlayer.mockReset().mockImplementation(() => {
      const player = buildPlayer();
      players.push(player);
      return player;
    });
    (setAudioModeAsync as jest.Mock).mockReset().mockResolvedValue(undefined);
    useAppStore.setState({ soundEffects: true, reviewSilentMode: false });
    warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    Platform.OS = originalOs;
    warnSpy.mockRestore();
    jest.useRealTimers();
  });

  test("preloading twice creates each of the eleven players once", async () => {
    const { preloadFeedbackSounds } = loadModules();
    preloadFeedbackSounds();
    preloadFeedbackSounds();
    await flush();
    expect(createPlayer).toHaveBeenCalledTimes(11);
    expect(players.every((player) => player.play.mock.calls.length === 0)).toBe(true);
  });

  test("preloading creates nothing while sound effects are off", async () => {
    useAppStore.setState({ soundEffects: false });
    loadModules().preloadFeedbackSounds();
    await flush();
    expect(createPlayer).not.toHaveBeenCalled();
  });

  test("releasing frees every player once, and a new preload makes new ones", async () => {
    const { preloadFeedbackSounds, releaseFeedbackSounds } = loadModules();
    preloadFeedbackSounds();
    await flush();
    releaseFeedbackSounds();
    releaseFeedbackSounds();
    expect(players.map((player) => player.remove.mock.calls.length)).toEqual(Array(11).fill(1));
    preloadFeedbackSounds();
    await flush();
    expect(createPlayer).toHaveBeenCalledTimes(22);
  });

  test("a cue asked for while the players load sounds once, on its own player", async () => {
    const { playCue, preloadFeedbackSounds } = loadModules();
    playCue("wrong");
    preloadFeedbackSounds();
    await flush();
    expect(createPlayer).toHaveBeenCalledTimes(11);
    expect(players.flatMap((player) => player.play.mock.calls)).toHaveLength(1);
  });

  test.each(["before it starts", "while it rewinds", "while it sounds"])(
    "releasing stops a cue %s and leaves no player",
    async (moment) => {
      const { playCue, releaseFeedbackSounds, getRemainingCueMs } = loadModules();
      if (moment === "while it rewinds") {
        playCue("correct-1");
        await flush();
        players[0].play.mockClear();
        players[0].seekTo.mockReturnValueOnce(
          new Promise((_resolve, reject) => setTimeout(() => reject(new Error("released")), 50))
        );
      }
      playCue("correct-1");
      if (moment !== "before it starts") await flush();
      releaseFeedbackSounds();
      await jest.advanceTimersByTimeAsync(100);
      expect(getRemainingCueMs()).toBe(0);
      expect(players.every((player) => player.remove.mock.calls.length === 1)).toBe(true);
      if (moment === "while it rewinds") {
        // Paused before the rewind ends, so the rewind does not start it.
        expect(players[0].pause).toHaveBeenCalled();
      } else if (moment === "before it starts") {
        expect(players.flatMap((player) => player.play.mock.calls)).toHaveLength(0);
      }
      expect(warnSpy).not.toHaveBeenCalled();
    }
  );

  test("plays without a preload, after the audio mode is set", async () => {
    const { playCue } = loadModules();
    playCue("correct-1");
    await flush();
    expect(players[0].play).toHaveBeenCalledTimes(1);
    expect(setAudioModeAsync).toHaveBeenCalledWith({
      allowsRecording: false,
      playsInSilentMode: true,
      interruptionMode: "duckOthers",
    });
    expect((setAudioModeAsync as jest.Mock).mock.invocationCallOrder[0]).toBeLessThan(
      players[0].play.mock.invocationCallOrder[0]
    );
  });

  test.each([
    ["sound effects off", { soundEffects: false }],
    ["silent practice", { reviewSilentMode: true }],
  ])("%s keeps it quiet", async (_label, state) => {
    useAppStore.setState(state);
    loadModules().playCue("wrong");
    await flush();
    expect(createPlayer).not.toHaveBeenCalled();
  });

  test("spoken audio or a recording wins, also when it ends later", async () => {
    const { playCue, setVoiceActive } = loadModules();
    const voice = Symbol("voice");
    setVoiceActive(voice, true);
    playCue("wrong");
    await flush();
    setVoiceActive(voice, false);
    await flush();
    expect(createPlayer).not.toHaveBeenCalled();

    playCue("wrong");
    await flush();
    expect(players[0].play).toHaveBeenCalledTimes(1);
  });

  test("two voices both have to end before a cue may sound", async () => {
    const { playCue, setVoiceActive } = loadModules();
    const [word, recording] = [Symbol("word"), Symbol("recording")];
    setVoiceActive(word, true);
    setVoiceActive(recording, true);
    setVoiceActive(word, false);
    playCue("wrong");
    await flush();
    expect(createPlayer).not.toHaveBeenCalled();
  });

  test("the same cue again restarts from the beginning on the same player", async () => {
    const { playCue } = loadModules();
    playCue("correct-1");
    await flush();
    await jest.advanceTimersByTimeAsync(100);
    playCue("correct-1");
    await flush();
    expect(createPlayer).toHaveBeenCalledTimes(1);
    expect(players[0].seekTo).toHaveBeenCalledWith(0);
    expect(players[0].play).toHaveBeenCalledTimes(2);
  });

  test.each(["correct-1", "completion-1", "wrong"] as const)(
    "%s is rewound after play on Android, or a short preloaded clip stays silent",
    async (cue) => {
      const { playCue } = loadModules();
      for (let round = 0; round < 2; round += 1) {
        playCue(cue);
        await flush();
        await jest.advanceTimersByTimeAsync(2_000);
      }
      const [player] = players;
      expect(player.seekTo).toHaveBeenCalledTimes(2);
      player.play.mock.invocationCallOrder.forEach((order, i) =>
        expect(order).toBeLessThan(player.seekTo.mock.invocationCallOrder[i])
      );
    }
  );

  test("iOS rewinds only a used player, and before it plays", async () => {
    Platform.OS = "ios";
    const { playCue } = loadModules();
    playCue("wrong");
    await flush();
    expect(players[0].seekTo).not.toHaveBeenCalled();
    playCue("wrong");
    await flush();
    expect(players[0].seekTo.mock.invocationCallOrder[0]).toBeLessThan(
      players[0].play.mock.invocationCallOrder[1]
    );
  });

  test("a cue that fails while it plays frees the next word at once", async () => {
    const { playCue, fadeCueForVoice, getRemainingCueMs } = loadModules();
    playCue("wrong");
    await flush();
    let isFree = false;
    void fadeCueForVoice().then(() => {
      isFree = true;
    });
    players[0].emit({ error: "source" });
    await flush();
    expect(getRemainingCueMs()).toBe(0);
    expect(isFree).toBe(true);
  });

  test("the dev server's files are copied to the phone before the players load", async () => {
    let finish = () => {};
    loadAssets.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)));
    const { preloadFeedbackSounds } = loadModules();
    preloadFeedbackSounds();
    await flush();
    expect(createPlayer).not.toHaveBeenCalled();
    finish();
    await flush();
    expect(createPlayer).toHaveBeenCalledTimes(11);
  });

  test("a failed copy still loads the players, and switching off meanwhile does not", async () => {
    loadAssets.mockRejectedValueOnce(new Error("offline"));
    const { preloadFeedbackSounds } = loadModules();
    preloadFeedbackSounds();
    await flush();
    expect(createPlayer).toHaveBeenCalledTimes(11);

    createPlayer.mockClear();
    const next = loadModules();
    next.preloadFeedbackSounds();
    useAppStore.setState({ soundEffects: false });
    await flush();
    expect(createPlayer).not.toHaveBeenCalled();
  });

  test("a second cue silences the first", async () => {
    const { playCue } = loadModules();
    playCue("correct-1");
    await flush();
    playCue("complete");
    await flush();
    expect(players[0].pause).toHaveBeenCalledTimes(1);
    expect(players[1].play).toHaveBeenCalledTimes(1);
  });

  test("stopCue silences a running cue and cancels one that has not started", async () => {
    const { playCue, stopCue } = loadModules();
    playCue("correct-1");
    stopCue();
    await flush();
    expect(players.flatMap((player) => player.play.mock.calls)).toHaveLength(0);

    playCue("correct-1");
    await flush();
    stopCue();
    stopCue();
    expect(players[0].pause).toHaveBeenCalledTimes(1);
  });

  test("a finished cue is left alone, so the audio session is not touched again", async () => {
    const { playCue, stopCue, getRemainingCueMs } = loadModules();
    playCue("correct-1");
    await flush();
    players[0].emit({ playing: true });
    await jest.advanceTimersByTimeAsync(300);
    players[0].emit({ playing: true });
    await jest.advanceTimersByTimeAsync(130);
    players[0].emit({ didJustFinish: true });
    expect(getRemainingCueMs()).toBe(0);
    stopCue();
    expect(players[0].pause).not.toHaveBeenCalled();
  });

  test("a late finish event of the previous play does not free the running cue", async () => {
    const { playCue, stopCue } = loadModules();
    playCue("correct-1");
    await flush();
    await jest.advanceTimersByTimeAsync(175);
    playCue("correct-1");
    await flush();
    players[0].emit({ didJustFinish: true });
    players[0].pause.mockClear();
    stopCue();
    expect(players[0].pause).toHaveBeenCalledTimes(1);
  });

  test("a player that cannot be created is reported once and other cues still work", async () => {
    createPlayer.mockImplementationOnce(() => {
      throw new Error("no audio");
    });
    createPlayer.mockImplementationOnce(() => {
      throw new Error("no audio");
    });
    const { playCue } = loadModules();
    expect(() => playCue("wrong")).not.toThrow();
    await flush();
    playCue("wrong");
    await flush();
    playCue("complete");
    await flush();
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(players[0].play).toHaveBeenCalledTimes(1);
  });

  test("a throwing play and a rejected seek are caught and replaced by a new player", async () => {
    const { playCue } = loadModules();
    const broken = buildPlayer();
    broken.play.mockImplementation(() => {
      throw new Error("released");
    });
    createPlayer.mockImplementationOnce(() => broken);
    playCue("wrong");
    await flush();
    expect(broken.remove).toHaveBeenCalledTimes(1);

    playCue("wrong");
    await flush();
    players[0].seekTo.mockRejectedValueOnce(new Error("released"));
    playCue("wrong");
    await flush();
    playCue("wrong");
    await flush();
    expect(players[1].play).toHaveBeenCalledTimes(1);
  });

  test("a player that refuses the fade is replaced and does not stop the word", async () => {
    const { playCue, fadeCueForVoice } = loadModules();
    playCue("wrong");
    await flush();
    Object.defineProperty(players[0], "volume", {
      set: () => {
        throw new Error("released");
      },
    });
    players[0].emit({ playing: true });
    const faded = fadeCueForVoice();
    await jest.advanceTimersByTimeAsync(200);
    await expect(faded).resolves.toBeUndefined();
    expect(players[0].remove).toHaveBeenCalledTimes(1);
  });

  test("a media services reset gives the next cue a new player", async () => {
    const { playCue } = loadModules();
    playCue("wrong");
    await flush();
    players[0].emit({ mediaServicesDidReset: true });
    playCue("wrong");
    await flush();
    expect(createPlayer).toHaveBeenCalledTimes(2);
    expect(players[1].play).toHaveBeenCalledTimes(1);
  });

  test("the remaining time never exceeds the cue, also when the clock is set back", async () => {
    const { playCue, getRemainingCueMs } = loadModules();
    playCue("correct-1");
    expect(getRemainingCueMs()).toBe(420);
    jest.setSystemTime(Date.now() - 3_600_000);
    expect(getRemainingCueMs()).toBe(420);
  });
});
