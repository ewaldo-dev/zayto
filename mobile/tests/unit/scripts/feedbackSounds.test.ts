import { readFileSync } from "fs";
import { join } from "path";
import { FEEDBACK_CUE_DURATION_MS, FeedbackCue } from "../../../src/engine/feedbackCueModel";

const SAMPLE_RATE = 22_050;
const HEADER_BYTES = 44;
const cues = Object.keys(FEEDBACK_CUE_DURATION_MS) as FeedbackCue[];

function readWav(cue: FeedbackCue) {
  const bytes = readFileSync(join(__dirname, "../../../assets/sounds", `${cue}.wav`));
  const samples = Array.from(
    { length: (bytes.length - HEADER_BYTES) / 2 },
    (_, idx) => bytes.readInt16LE(HEADER_BYTES + idx * 2) / 32_768
  );
  return { bytes, samples, peak: Math.max(...samples.map(Math.abs)) };
}

describe("bundled feedback sounds", () => {
  test.each(cues)("%s is a short, quiet mono WAV without clicks", (cue) => {
    const { bytes, samples, peak } = readWav(cue);
    expect(bytes.toString("ascii", 0, 4)).toBe("RIFF");
    expect(bytes.toString("ascii", 8, 12)).toBe("WAVE");
    expect(bytes.readUInt16LE(20)).toBe(1);
    expect(bytes.readUInt16LE(22)).toBe(1);
    expect(bytes.readUInt32LE(24)).toBe(SAMPLE_RATE);
    expect(bytes.readUInt16LE(34)).toBe(16);

    const durationMs = (samples.length / SAMPLE_RATE) * 1000;
    expect(Math.abs(durationMs - FEEDBACK_CUE_DURATION_MS[cue])).toBeLessThanOrEqual(5);
    expect(Math.abs(samples[0])).toBeLessThan(0.005);
    expect(Math.abs(samples.at(-1)!)).toBeLessThan(0.005);
    expect(20 * Math.log10(peak)).toBeLessThanOrEqual(-9);
    expect(peak).toBeGreaterThan(0.05);
  });

  test("a wrong answer sounds quieter than a correct one", () => {
    expect(readWav("wrong").peak).toBeLessThan(readWav("correct-1").peak * 0.75);
  });

  test("all files together stay under 120 kB", () => {
    const total = cues.reduce((sum, cue) => sum + readWav(cue).bytes.length, 0);
    expect(total).toBeLessThan(120_000);
  });
});
