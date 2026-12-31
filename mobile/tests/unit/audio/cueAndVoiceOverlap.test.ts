import { renderHook } from "@testing-library/react-native";
import { createAudioPlayer } from "expo-audio";
import { Platform } from "react-native";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";
import { suraytAudio } from "../../../src/engine/audio";
import { setVoiceActive, stopCue } from "../../../src/engine/cueClock";
import {
  FEEDBACK_CUE_DURATION_MS,
  FEEDBACK_CUE_VOICE_WAIT_MS,
  FeedbackCue,
} from "../../../src/engine/feedbackCueModel";
import { playCue } from "../../../src/engine/feedbackSounds";
import { signalSessionEnd } from "../../../src/engine/sessionFeedback";
import { useAnswerFeedback } from "../../../src/hooks/useAnswerFeedback";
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

const CUE_NAMES = Object.keys(FEEDBACK_CUE_DURATION_MS) as FeedbackCue[];

type Kind = "voice" | "cue";
/** Bundled files look the same to Jest, so every cue lasts as long as this one. */
let cueLengthMs = FEEDBACK_CUE_DURATION_MS["correct-1"];
/** Time a phone takes to rewind a cue, and to make it audible after `play`. */
let cueRewindMs = 0;
let cueStartMs = 0;
const sounding = new Map<object, Kind>();
let timeline: string[] = [];
let overlaps: string[] = [];
/** Volume of a cue at the moment a voice cut it off. */
let cutVolumes: number[] = [];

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
  const listeners: ((status: { playing?: boolean; didJustFinish?: boolean }) => void)[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let shouldPlay = false;
  const begin = () => {
    const start = () => {
      startSound(player, kind);
      listeners.forEach((cb) => cb({ playing: true }));
      timer = setTimeout(
        () => {
          sounding.delete(player);
          listeners.forEach((cb) => cb({ playing: false, didJustFinish: true }));
        },
        kind === "voice" ? VOICE_MS : cueLengthMs + CUE_LATENCY_MS
      );
    };
    clearTimeout(timer);
    if (kind === "cue" && cueStartMs > 0) timer = setTimeout(start, cueStartMs);
    else start();
  };
  const player = {
    volume: 1,
    play: () => {
      shouldPlay = true;
      // Android leaves a short preloaded clip silent until it is rewound while it plays.
      if (kind === "voice") begin();
    },
    pause: () => {
      shouldPlay = false;
      clearTimeout(timer);
      if (sounding.get(player) === "cue") cutVolumes.push(player.volume);
      sounding.delete(player);
    },
    remove: () => player.pause(),
    release: jest.fn(),
    seekTo: async () => {
      if (cueRewindMs > 0) await new Promise((resolve) => setTimeout(resolve, cueRewindMs));
      if (shouldPlay) begin();
    },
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
  cutVolumes = [];
  cueLengthMs = FEEDBACK_CUE_DURATION_MS["correct-1"];
  cueRewindMs = 0;
  cueStartMs = 0;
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

async function openFeedback() {
  const { result } = await renderHook(() => useAnswerFeedback());
  return result.current;
}

describe("an answer or a finished step makes speech stop", () => {
  test.each([
    ["a right answer", "answered"],
    ["a finished step", "completed"],
  ] as const)(
    "%s while a word loads sounds at once, and the word never starts",
    async (_l, how) => {
      mockResolveSource.mockImplementationOnce(
        (_dir, _id, url) => new Promise((resolve) => setTimeout(() => resolve(url), 300))
      );
      const feedback = await openFeedback();
      const start = Date.now();
      say();
      await pass(100);
      if (how === "answered") feedback.answered(true);
      else feedback.completed();
      await pass(1_000);
      expect(timeline).toEqual([`cue@${start + 100}`]);
    }
  );

  test("an answer while the word plays cuts it, and a replay waits for the cue", async () => {
    const feedback = await openFeedback();
    say();
    await pass(100);
    const answeredAt = Date.now();
    feedback.answered(true);
    say();
    await pass(1_000);
    expect(timeline.slice(1)).toEqual([`cue@${answeredAt}`, `voice@${answeredAt + 280}`]);
    expect(overlaps).toEqual([]);
  });

  test.each([{ soundEffects: false }, { reviewSilentMode: true }])(
    "the word plays on when no cue can sound: %j",
    async (settings) => {
      useAppStore.setState(settings);
      const feedback = await openFeedback();
      say();
      await pass(100);
      feedback.answered(true);
      feedback.completed();
      await pass(100);
      expect(soundsNow()).toEqual(["voice"]);
      expect(timeline).toHaveLength(1);
    }
  );

  test("a recording keeps every cue silent", async () => {
    const feedback = await openFeedback();
    const recording = Symbol("recording");
    setVoiceActive(recording, true);
    feedback.answered(true);
    feedback.completed();
    await pass(500);
    setVoiceActive(recording, false);
    await pass(500);
    expect(timeline).toEqual([]);
  });
});

describe("a slow phone still lets the cue be heard before the next word", () => {
  const audibleCueMs = () => {
    const [cueAt, voiceAt] = timeline.slice(-2).map((entry) => Number(entry.split("@")[1]));
    return voiceAt - cueAt;
  };

  test.each([
    ["answered", "correct-1"],
    ["completed", "completion-1"],
  ] as const)("a step that is %s and moves on to a word at once", async (how, cue) => {
    cueStartMs = 150;
    cueRewindMs = 200;
    const feedback = await openFeedback();
    // The second time the player has to rewind as well.
    for (let round = 0; round < 2; round += 1) {
      feedback.reset();
      if (how === "answered") feedback.answered(true);
      else feedback.completed();
      say(`next-${round}`);
      await pass(2_000);
      expect(timeline.at(-2)).toMatch(/^cue/);
      expect(timeline.at(-1)).toMatch(/^voice/);
      expect(audibleCueMs()).toBeGreaterThanOrEqual(FEEDBACK_CUE_VOICE_WAIT_MS[cue] + 100);
    }
    expect(overlaps).toEqual([]);
  });

  test("a cue that never starts does not hold the word for long", async () => {
    cueStartMs = 60_000;
    playCue("completion-1");
    say();
    await pass(1_000);
    expect(timeline).toHaveLength(1);
    expect(Number(timeline[0].split("voice@")[1])).toBeLessThanOrEqual(START + 850);
  });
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
    await pass(279);
    expect(soundsNow()).toEqual(["cue"]);
    await pass(1);
    expect(timeline).toEqual([`cue@${START}`, `voice@${START + 280}`]);
    expect(overlaps).toEqual([]);
  });

  test("a word asked for halfway waits only for the rest", async () => {
    playCue("correct-1");
    await pass(50);
    say();
    await pass(230);
    expect(timeline).toEqual([`cue@${START}`, `voice@${START + 280}`]);
  });

  test("the tail of a cue rings on by itself and is faded out for a word", async () => {
    playCue("correct-1");
    await pass(FEEDBACK_CUE_DURATION_MS["correct-1"]);
    expect(soundsNow()).toEqual(["cue"]);
    await pass(1_000);
    expect(cutVolumes).toEqual([]);

    const start = Date.now();
    playCue("correct-1");
    await pass(250);
    say();
    await pass(40);
    expect(timeline.at(-1)).toBe(`voice@${start + 290}`);
    expect(cutVolumes).toEqual([0]);
    expect(overlaps).toEqual([]);
  });

  test("a faded cue sounds at full volume the next time", async () => {
    playCue("correct-1");
    say();
    await pass(1_000);
    playCue("correct-1");
    await pass(100);
    suraytAudio.stop();
    stopCue();
    expect(cutVolumes).toEqual([0, 1]);
  });

  test("a cue right after a cancelled word is not faded", async () => {
    playCue("correct-1");
    say();
    await pass(150);
    suraytAudio.stop();
    playCue("correct-1");
    await pass(100);
    stopCue();
    expect(cutVolumes.at(-1)).toBe(1);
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
    expect(timeline).toEqual([`cue@${START}`, `voice@${START + 280}`]);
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

  test.each([
    ["correct-1", 0, 0],
    ["level-up", 0, 0],
    ["correct-1", 90, 120],
  ] as const)(
    "4,000 random actions stay free of overlap with cues as long as %s, rewind %i, start %i",
    async (longest, rewindMs, startMs) => {
      cueRewindMs = rewindMs;
      cueStartMs = startMs;
      cueLengthMs = FEEDBACK_CUE_DURATION_MS[longest];
      let seed = 45;
      const random = () => {
        seed = (seed * 48_271) % 2_147_483_647;
        return seed / 2_147_483_647;
      };
      mockResolveSource.mockImplementation(async (_dir, _id, url) => {
        if (random() < 0.5) await new Promise((resolve) => setTimeout(resolve, random() * 250));
        return url;
      });
      const feedback = await openFeedback();
      const recording = Symbol("recording");
      const actions: (() => void)[] = [
        () => playCue(CUE_NAMES[Math.floor(random() * CUE_NAMES.length)]),
        () => feedback.answered(random() < 0.5),
        () => feedback.completed(),
        () => {
          feedback.answered(true);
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
    }
  );
});
