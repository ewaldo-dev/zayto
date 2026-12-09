import {
  computeUserPlaybackMs,
  DEFAULT_LETTER_MIN_RECORD_MS,
  DEFAULT_LETTER_NATIVE_MS,
  DEFAULT_WORD_MIN_RECORD_MS,
  DEFAULT_WORD_NATIVE_MS,
  resolveMinRecordMs,
  resolveNativePlaybackMs,
} from "../../../src/features/quiz/model/shadowPrompt";

describe("shadowPrompt timing helpers", () => {
  test("uses word defaults when prompt does not override durations", () => {
    const prompt = { id: "w_1", audioUrl: "https://example.com/a.mp3" };
    expect(resolveMinRecordMs(prompt)).toBe(DEFAULT_WORD_MIN_RECORD_MS);
    expect(resolveNativePlaybackMs(prompt)).toBe(DEFAULT_WORD_NATIVE_MS);
  });

  test("honors shorter letter recording and playback overrides", () => {
    const prompt = {
      id: "speak_letter_01",
      audioUrl: "https://example.com/olaf.mp3",
      minRecordMs: DEFAULT_LETTER_MIN_RECORD_MS,
      nativePlaybackMs: DEFAULT_LETTER_NATIVE_MS,
    };
    expect(resolveMinRecordMs(prompt)).toBe(160);
    expect(resolveNativePlaybackMs(prompt)).toBe(1050);
  });

  test("falls back to safe defaults if invalid tiny overrides are passed", () => {
    const prompt = {
      id: "bad",
      audioUrl: null,
      minRecordMs: 10,
      nativePlaybackMs: 50,
    };
    expect(resolveMinRecordMs(prompt)).toBe(DEFAULT_WORD_MIN_RECORD_MS);
    expect(resolveNativePlaybackMs(prompt)).toBe(DEFAULT_WORD_NATIVE_MS);
  });

  test("bounds user playback window between 850ms and 2600ms", () => {
    expect(computeUserPlaybackMs(200)).toBe(850);
    expect(computeUserPlaybackMs(1000)).toBe(1350);
    expect(computeUserPlaybackMs(5000)).toBe(2600);
    expect(computeUserPlaybackMs(Number.NaN)).toBe(850);
  });
});
