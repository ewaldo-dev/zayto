import { createAudioPlayer } from "expo-audio";
import { Platform } from "react-native";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";
import { suraytAudio } from "../../../src/engine/audio";
import { setVoiceActive, stopCue } from "../../../src/engine/cueClock";
import { FEEDBACK_CUE_DURATION_MS, FeedbackCue } from "../../../src/engine/feedbackCueModel";
import { playCue } from "../../../src/engine/feedbackSounds";
import { signalSessionEnd } from "../../../src/engine/sessionFeedback";
import { useAppStore } from "../../../src/store/useAppStore";

const mockResolveSource = jest.fn(async (_dir: unknown, _id: string, url?: string | null) => url);

jest.mock("../../../src/engine/audioSourceResolver", () => ({
  ensureAudioCacheDir: () => null,
  resolveAudioSourceUri: (dir: unknown, id: string, url?: string | null) =>
    mockResolveSource(dir, id, url),
}));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
  triggerSelectionHaptic: jest.fn(),
}));

const VOICE_MS = 400;
/** Real players start a little late, so a cue sounds past the end that its clock predicts. */
const CUE_LATENCY_MS = 40;

type Kind = "voice" | "cue";
const sounding = new Map<object, Kind>();
let timeline: string[] = [];
let overlaps: string[] = [];

function startSound(owner: object, kind: Kind): void {
  for (const [other, otherKind] of sounding) {
    if (other !== owner && otherKind !== kind) overlaps.push(`${kind} over ${otherKind}`);
  }
  sounding.set(owner, kind);
  timeline.push(`${kind}@${Date.now()}`);
}

/** A string source is spoken Surayt; bundled cues are module references. */
function buildTimedPlayer(source: unknown) {
  const kind: Kind = typeof source === "string" ? "voice" : "cue";
  const listeners: ((status: { didJustFinish: boolean }) => void)[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  const player = {
    play: () => {
      startSound(player, kind);
      clearTimeout(timer);
      const cueMs = FEEDBACK_CUE_DURATION_MS["correct-1"] + CUE_LATENCY_MS;
      timer = setTimeout(
        () => {
          sounding.delete(player);
          listeners.forEach((cb) => cb({ didJustFinish: true }));
        },
        kind === "voice" ? VOICE_MS : cueMs
      );
    },
    pause: () => {
      clearTimeout(timer);
      sounding.delete(player);
    },
    remove: () => player.pause(),
    seekTo: async () => undefined,
    setPlaybackRate: jest.fn(),
    addListener: (_event: string, cb: (typeof listeners)[number]) => {
      listeners.push(cb);
      return { remove: () => listeners.splice(listeners.indexOf(cb), 1) };
    },
  };
  return player;
}

const pass = (ms: number) => jest.advanceTimersByTimeAsync(ms);
const say = (id = "word") => void suraytAudio.playPronunciation(id, `file:///${id}.mp3`);
const soundsNow = () => [...sounding.values()];

const START = new Date("2026-12-30T12:00:00Z").getTime();
const originalOs = Platform.OS;

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(START);
  (Platform as { OS: string }).OS = "android";
  jest.mocked(createAudioPlayer).mockImplementation(buildTimedPlayer as never);
  mockResolveSource.mockImplementation(async (_dir, _id, url) => url);
  useAppStore.setState({ soundEffects: true, reviewSilentMode: false, pendingLevelUp: null });
  timeline = [];
  overlaps = [];
});

afterEach(async () => {
  suraytAudio.stop();
  stopCue();
  await pass(2_000);
  sounding.clear();
  jest.clearAllMocks();
  jest.useRealTimers();
  (Platform as { OS: string }).OS = originalOs;
});

describe("a cue and spoken Surayt never overlap", () => {
  test("a word without a cue starts at once", async () => {
    say();
    await pass(0);
    expect(timeline).toEqual([`voice@${START}`]);
  });

  test("autoplay right after an answer waits for the cue", async () => {
    playCue("correct-1");
    say();
    await pass(179);
    expect(soundsNow()).toEqual(["cue"]);
    await pass(1);
    expect(timeline).toEqual([`cue@${START}`, `voice@${START + 180}`]);
    expect(overlaps).toEqual([]);
  });

  test("a word asked for halfway waits only for the rest", async () => {
    playCue("correct-1");
    await pass(50);
    say();
    await pass(130);
    expect(timeline).toEqual([`cue@${START}`, `voice@${START + 180}`]);
  });

  test("stopping during the wait keeps the word silent", async () => {
    playCue("correct-1");
    say();
    await pass(100);
    suraytAudio.stop();
    await pass(1_000);
    expect(timeline).toEqual([`cue@${START}`]);
  });

  test("only the last word plays when another is chosen during the wait", async () => {
    playCue("correct-1");
    say("first");
    await pass(60);
    say("second");
    await pass(1_000);
    expect(timeline).toEqual([`cue@${START}`, `voice@${START + 180}`]);
    expect(createAudioPlayer).not.toHaveBeenCalledWith("file:///first.mp3");
  });

  test("a cue is skipped while a word loads, plays or is previewed", async () => {
    mockResolveSource.mockImplementationOnce(
      (_dir, _id, url) => new Promise((resolve) => setTimeout(() => resolve(url), 300))
    );
    say();
    await pass(100);
    playCue("wrong");
    await pass(300);
    playCue("wrong");
    await pass(VOICE_MS);
    void suraytAudio.playPreview("gloss", "file:///gloss.mp3");
    playCue("wrong");
    await pass(100);
    playCue("wrong");
    await pass(VOICE_MS);
    expect(timeline.filter((entry) => entry.startsWith("cue"))).toEqual([]);

    playCue("wrong");
    await pass(0);
    expect(soundsNow()).toEqual(["cue"]);
  });

  test("a preview without a recording does not keep cues silent", async () => {
    await suraytAudio.playPreview("gloss", null);
    playCue("wrong");
    await pass(0);
    expect(soundsNow()).toEqual(["cue"]);
  });

  test("a paused word lets a cue through and cuts it on resume", async () => {
    say();
    await pass(100);
    suraytAudio.pause();
    playCue("complete");
    await pass(10);
    expect(soundsNow()).toEqual(["cue"]);
    await suraytAudio.resume();
    expect(soundsNow()).toEqual(["voice"]);
    expect(overlaps).toEqual([]);
  });

  test("the session end stops the word and then sounds complete", async () => {
    say();
    await pass(100);
    signalSessionEnd(true);
    await pass(0);
    expect(soundsNow()).toEqual(["cue"]);
    expect(overlaps).toEqual([]);
  });

  test("autoplay keeps the selection haptic to itself when told to", async () => {
    void suraytAudio.playPronunciation("word", "file:///word.mp3", 1, null, { haptic: false });
    await pass(VOICE_MS);
    expect(triggerSelectionHaptic).not.toHaveBeenCalled();
    say();
    await pass(0);
    expect(triggerSelectionHaptic).toHaveBeenCalledTimes(1);
  });

  test("4,000 random actions in quick succession stay free of overlap", async () => {
    let seed = 45;
    const random = () => {
      seed = (seed * 48_271) % 2_147_483_647;
      return seed / 2_147_483_647;
    };
    mockResolveSource.mockImplementation(async (_dir, _id, url) => {
      if (random() < 0.5) await new Promise((resolve) => setTimeout(resolve, random() * 250));
      return url;
    });
    const recording = Symbol("recording");
    const names = Object.keys(FEEDBACK_CUE_DURATION_MS) as FeedbackCue[];
    const actions: (() => void)[] = [
      () => playCue(names[Math.floor(random() * names.length)]),
      () => {
        playCue("correct-2");
        say("after-answer");
      },
      () => {
        suraytAudio.stop();
        say("next-step");
      },
      () => say(`word-${Math.floor(random() * 3)}`),
      () => void suraytAudio.playPreview("gloss", "file:///gloss.mp3"),
      () => suraytAudio.pause(),
      () => void suraytAudio.resume(),
      () => signalSessionEnd(random() < 0.8),
      () => {
        suraytAudio.stop();
        stopCue();
        setVoiceActive(recording, true);
      },
      () => setVoiceActive(recording, false),
    ];
    for (let step = 0; step < 4_000; step += 1) {
      actions[Math.floor(random() * actions.length)]();
      await pass(Math.floor(random() * 220));
    }
    setVoiceActive(recording, false);
    expect(timeline.filter((entry) => entry.startsWith("cue")).length).toBeGreaterThan(200);
    expect(timeline.filter((entry) => entry.startsWith("voice")).length).toBeGreaterThan(200);
    expect(overlaps).toEqual([]);
  });
});
