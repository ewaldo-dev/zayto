import {
  computeUserPlaybackFallbackMs,
  DEFAULT_LETTER_MIN_RECORD_MS,
  DEFAULT_WORD_MIN_RECORD_MS,
  NATIVE_PLAYBACK_FALLBACK_MS,
  resolveMinRecordMs,
} from "../../../src/features/quiz/model/shadowPrompt";

describe("shadowPrompt timing helpers", () => {
  test("uses word default when prompt does not override minRecordMs", () => {
    const prompt = { id: "w_1", audioUrl: "https://example.com/a.mp3" };
    expect(resolveMinRecordMs(prompt)).toBe(DEFAULT_WORD_MIN_RECORD_MS);
  });

  test("honors shorter letter recording override", () => {
    const prompt = {
      id: "speak_letter_01",
      audioUrl: "https://example.com/olaf.mp3",
      minRecordMs: DEFAULT_LETTER_MIN_RECORD_MS,
    };
    expect(resolveMinRecordMs(prompt)).toBe(160);
  });

  test("falls back to safe default if invalid tiny override is passed", () => {
    const prompt = {
      id: "bad",
      audioUrl: null,
      minRecordMs: 10,
    };
    expect(resolveMinRecordMs(prompt)).toBe(DEFAULT_WORD_MIN_RECORD_MS);
  });

  test("exposes generous native playback fallback watchdog", () => {
    expect(NATIVE_PLAYBACK_FALLBACK_MS).toBe(15_000);
  });

  test("bounds user playback fallback watchdog between 4000ms and 30000ms", () => {
    expect(computeUserPlaybackFallbackMs(200)).toBe(4000);
    expect(computeUserPlaybackFallbackMs(4000)).toBe(7000);
    expect(computeUserPlaybackFallbackMs(40_000)).toBe(30_000);
    expect(computeUserPlaybackFallbackMs(Number.NaN)).toBe(4000);
    expect(computeUserPlaybackFallbackMs(-500)).toBe(4000);
  });
});
