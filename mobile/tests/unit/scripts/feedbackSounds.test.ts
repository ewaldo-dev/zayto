import { readFileSync } from "fs";
import { join } from "path";
import { FEEDBACK_CUE_DURATION_MS, FeedbackCue } from "../../../src/engine/feedbackCueModel";

const SAMPLE_RATE = 44_100;
const HEADER_BYTES = 44;
const cues = Object.keys(FEEDBACK_CUE_DURATION_MS) as FeedbackCue[];
const correctCues: FeedbackCue[] = ["correct-1", "correct-2", "correct-3", "correct-4"];
const completionCues: FeedbackCue[] = [
  "completion-1",
  "completion-2",
  "completion-3",
  "completion-4",
];

function readWav(cue: FeedbackCue) {
  const bytes = readFileSync(join(__dirname, "../../../assets/sounds", `${cue}.wav`));
  const samples = Array.from(
    { length: (bytes.length - HEADER_BYTES) / 2 },
    (_, idx) => bytes.readInt16LE(HEADER_BYTES + idx * 2) / 32_768
  );
  return { bytes, samples, peak: Math.max(...samples.map(Math.abs)) };
}

/** Level in dB between two moments of a cue. */
function levelBetween(cue: FeedbackCue, fromMs: number, toMs: number): number {
  const range = readWav(cue).samples.slice(
    Math.round((fromMs * SAMPLE_RATE) / 1000),
    Math.round((toMs * SAMPLE_RATE) / 1000)
  );
  const power = range.reduce((sum, sample) => sum + sample * sample, 0) / range.length;
  return 10 * Math.log10(power + 1e-12);
}

/** Loudest 200 ms, close to how loud a short sound seems. */
function loudness(cue: FeedbackCue): number {
  const starts = Array.from(
    { length: Math.floor((FEEDBACK_CUE_DURATION_MS[cue] - 200) / 20) + 1 },
    (_, idx) => idx * 20
  );
  return Math.max(...starts.map((startMs) => levelBetween(cue, startMs, startMs + 200)));
}

/** Strength of one pitch in the first 60 ms. */
function pitchStrength(cue: FeedbackCue, frequency: number): number {
  let [real, imaginary] = [0, 0];
  readWav(cue)
    .samples.slice(0, Math.round(SAMPLE_RATE * 0.06))
    .forEach((sample, idx) => {
      const phase = (2 * Math.PI * frequency * idx) / SAMPLE_RATE;
      real += sample * Math.cos(phase);
      imaginary += sample * Math.sin(phase);
    });
  return Math.hypot(real, imaginary);
}

describe("bundled feedback sounds", () => {
  test.each(cues)("%s is a mono WAV of the stated length without clicks or clipping", (cue) => {
    const { bytes, samples, peak } = readWav(cue);
    expect(bytes.toString("ascii", 0, 4)).toBe("RIFF");
    expect(bytes.toString("ascii", 8, 12)).toBe("WAVE");
    expect(bytes.readUInt16LE(20)).toBe(1);
    expect(bytes.readUInt16LE(22)).toBe(1);
    expect(bytes.readUInt32LE(24)).toBe(SAMPLE_RATE);
    expect(bytes.readUInt16LE(34)).toBe(16);

    const fileMs = (samples.length / SAMPLE_RATE) * 1000;
    const soundMs = (samples.findLastIndex((sample) => sample !== 0) / SAMPLE_RATE) * 1000;
    expect(Math.abs(soundMs - FEEDBACK_CUE_DURATION_MS[cue])).toBeLessThanOrEqual(10);
    // Android buffers at most 750 ms. A file that fits in there can stay silent on its first play.
    expect(fileMs).toBeGreaterThanOrEqual(800);
    expect(Math.abs(samples[0])).toBeLessThan(0.005);
    expect(Math.abs(samples.at(-1)!)).toBeLessThan(0.005);
    expect(20 * Math.log10(peak)).toBeLessThanOrEqual(-6);
  });

  test.each(cues)("%s rings out instead of being cut off", (cue) => {
    const lengthMs = FEEDBACK_CUE_DURATION_MS[cue];
    expect(levelBetween(cue, lengthMs - 100, lengthMs - 50)).toBeLessThan(loudness(cue) - 12);
  });

  test("the four correct tones rise by a semitone and are equally loud", () => {
    const semitones = correctCues.map((cue) => {
      const strengths = Array.from({ length: 6 }, (_, step) =>
        pitchStrength(cue, 523.25 * 2 ** ((step - 1) / 12))
      );
      return strengths.indexOf(Math.max(...strengths)) - 1;
    });
    expect(semitones).toEqual([0, 1, 2, 3]);

    const levels = correctCues.map(loudness);
    expect(Math.max(...levels) - Math.min(...levels)).toBeLessThan(1);
  });

  test("the four completion tones are C5, D5, E5 and G5 and equally loud", () => {
    const pitches = [523.25, 587.33, 659.25, 783.99];
    const heard = completionCues.map((cue) => {
      const strengths = pitches.map((pitch) => pitchStrength(cue, pitch));
      return strengths.indexOf(Math.max(...strengths));
    });
    expect(heard).toEqual([0, 1, 2, 3]);

    const levels = completionCues.map(loudness);
    expect(Math.max(...levels) - Math.min(...levels)).toBeLessThan(1);
  });

  test("a completion touches its note twice and is as loud as a correct answer", () => {
    for (const cue of completionCues) {
      expect(levelBetween(cue, 82, 100) - levelBetween(cue, 62, 80)).toBeGreaterThan(6);
      expect(Math.abs(loudness("correct-1") - loudness(cue))).toBeLessThan(1.5);
    }
  });

  test("the notes start where the celebration animations expect them", () => {
    const starts: [FeedbackCue, number][] = [
      ["complete", 110],
      ["complete", 220],
      ["complete", 420],
      ["level-up", 130],
      ["level-up", 260],
      ["level-up", 390],
    ];
    for (const [cue, startMs] of starts) {
      const rise =
        levelBetween(cue, startMs + 2, startMs + 20) - levelBetween(cue, startMs - 18, startMs);
      expect(rise).toBeGreaterThan(2);
    }
  });

  test("a wrong answer is clearly quieter than a correct one, but not lost", () => {
    const difference = loudness("correct-1") - loudness("wrong");
    expect(difference).toBeGreaterThan(3);
    expect(difference).toBeLessThan(8);
  });

  test("rare moments are louder than a daily answer, within 6 dB", () => {
    for (const cue of ["complete", "level-up"] as const) {
      const difference = loudness(cue) - loudness("correct-1");
      expect(difference).toBeGreaterThan(1);
      expect(difference).toBeLessThan(6);
    }
  });

  test("all files together stay under 900 kB", () => {
    const total = cues.reduce((sum, cue) => sum + readWav(cue).bytes.length, 0);
    expect(total).toBeLessThan(900_000);
  });
});
