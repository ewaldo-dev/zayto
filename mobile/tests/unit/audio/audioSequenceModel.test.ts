import {
  findNextPlayableAudioIndex,
  hasPlayableAudio,
  resolveExternalPlaybackSync,
  resolveSequenceToggleAction,
  resolveSingleItemToggleAction,
} from "../../../src/engine/audioSequenceModel";

describe("audioSequenceModel", () => {
  test("pauses active sequence playback and cancels pending loads", () => {
    expect(
      resolveSequenceToggleAction({
        isAutoPlaying: true,
        audioStatus: "playing",
        activeAudioItemId: "story_sent_5",
        pausedIndex: null,
        pausedItemId: null,
        fallbackStartIndex: 4,
        itemCount: 10,
      })
    ).toEqual({ type: "pause" });

    expect(
      resolveSequenceToggleAction({
        isAutoPlaying: true,
        audioStatus: "loading",
        activeAudioItemId: "story_sent_5",
        pausedIndex: null,
        pausedItemId: null,
        fallbackStartIndex: 4,
        itemCount: 10,
      })
    ).toEqual({ type: "stop_loading" });
  });

  test("resumes exact timestamp when paused player still matches pausedItemId", () => {
    expect(
      resolveSequenceToggleAction({
        isAutoPlaying: false,
        audioStatus: "paused",
        activeAudioItemId: "story_sent_5",
        pausedIndex: 4,
        pausedItemId: "story_sent_5",
        fallbackStartIndex: 0,
        itemCount: 10,
      })
    ).toEqual({ type: "resume_exact" });
  });

  test("restarts cleanly from pausedIndex after modal/glossary word playback interrupts audio", () => {
    expect(
      resolveSequenceToggleAction({
        isAutoPlaying: false,
        audioStatus: "idle",
        activeAudioItemId: null,
        pausedIndex: 4,
        pausedItemId: "story_sent_5",
        fallbackStartIndex: 0,
        itemCount: 10,
      })
    ).toEqual({ type: "play_from_index", index: 4 });

    expect(
      resolveSequenceToggleAction({
        isAutoPlaying: false,
        audioStatus: "playing",
        activeAudioItemId: "story_gloss_bayto",
        pausedIndex: 4,
        pausedItemId: "story_sent_5",
        fallbackStartIndex: 0,
        itemCount: 10,
      })
    ).toEqual({ type: "play_from_index", index: 4 });
  });

  test("starts at index 0 after sequence completes and pausedIndex resets to null", () => {
    expect(
      resolveSequenceToggleAction({
        isAutoPlaying: false,
        audioStatus: "idle",
        activeAudioItemId: null,
        pausedIndex: null,
        pausedItemId: null,
        fallbackStartIndex: 0,
        itemCount: 10,
      })
    ).toEqual({ type: "play_from_index", index: 0 });
  });

  test("handles single sentence/paragraph card pause, resume, and switch cleanly", () => {
    expect(
      resolveSingleItemToggleAction({
        targetItemId: "story_1_para_2",
        activeAudioItemId: "story_1_para_2",
        audioStatus: "playing",
      })
    ).toBe("pause");

    expect(
      resolveSingleItemToggleAction({
        targetItemId: "story_1_para_2",
        activeAudioItemId: "story_1_para_2",
        audioStatus: "paused",
      })
    ).toBe("resume_exact");

    expect(
      resolveSingleItemToggleAction({
        targetItemId: "story_1_para_2",
        activeAudioItemId: "story_1_para_2",
        audioStatus: "loading",
      })
    ).toBe("stop_loading");

    // Different paragraph or interrupted by glossary audio starts fresh
    expect(
      resolveSingleItemToggleAction({
        targetItemId: "story_1_para_3",
        activeAudioItemId: "story_1_para_2",
        audioStatus: "paused",
      })
    ).toBe("play_fresh");

    expect(
      resolveSingleItemToggleAction({
        targetItemId: "story_1_para_2",
        activeAudioItemId: "story_1_gloss_4",
        audioStatus: "playing",
      })
    ).toBe("play_fresh");
  });

  test("T1: hasPlayableAudio and findNextPlayableAudioIndex handle primary, alt, empty, and whitespace URLs", () => {
    expect(hasPlayableAudio({ audioUrl: "https://example.com/a.mp3" })).toBe(true);
    expect(hasPlayableAudio({ audioUrl: null, audioAltUrl: "https://example.com/alt.mp3" })).toBe(
      true
    );
    expect(hasPlayableAudio({ audioUrl: "   ", audioAltUrl: "https://example.com/alt.mp3" })).toBe(
      true
    );
    expect(hasPlayableAudio({ audioUrl: "   ", audioAltUrl: "  \t " })).toBe(false);
    expect(hasPlayableAudio({ audioUrl: "", audioAltUrl: null })).toBe(false);
    expect(hasPlayableAudio(null)).toBe(false);
    expect(hasPlayableAudio(undefined)).toBe(false);

    const list = [
      { audioUrl: "https://example.com/0.mp3" },
      { audioUrl: "   ", audioAltUrl: null },
      { audioUrl: null, audioAltUrl: "https://example.com/2-alt.mp3" },
      { audioUrl: null, audioAltUrl: "" },
    ];
    expect(findNextPlayableAudioIndex(list, 0)).toBe(2);
    expect(findNextPlayableAudioIndex(list, 2)).toBeNull();
  });

  test("T2: resolveSequenceToggleAction promotes already-playing sequence item without restarting", () => {
    expect(
      resolveSequenceToggleAction({
        isAutoPlaying: false,
        audioStatus: "playing",
        activeAudioItemId: "story_sent_2",
        activeIndex: 2,
        activeItemId: "story_sent_2",
        pausedIndex: null,
        pausedItemId: null,
        fallbackStartIndex: 2,
        itemCount: 5,
      })
    ).toEqual({ type: "continue_playing", index: 2 });

    // Foreign audio clip must NOT be adopted
    expect(
      resolveSequenceToggleAction({
        isAutoPlaying: false,
        audioStatus: "playing",
        activeAudioItemId: "story_gloss_bayto",
        activeIndex: 2,
        activeItemId: "story_sent_2",
        pausedIndex: null,
        pausedItemId: null,
        fallbackStartIndex: 2,
        itemCount: 5,
      })
    ).toEqual({ type: "play_from_index", index: 2 });

    // Out-of-bounds activeIndex must NOT be adopted
    expect(
      resolveSequenceToggleAction({
        isAutoPlaying: false,
        audioStatus: "playing",
        activeAudioItemId: "story_sent_5",
        activeIndex: 5,
        activeItemId: "story_sent_5",
        pausedIndex: null,
        pausedItemId: null,
        fallbackStartIndex: 0,
        itemCount: 5,
      })
    ).toEqual({ type: "play_from_index", index: 0 });
  });

  test("resolveExternalPlaybackSync flags orphan teardown when indices exceed shrunk itemCount", () => {
    expect(
      resolveExternalPlaybackSync({
        itemCount: 1,
        activeIndex: 2,
        activeItemId: null,
        pausedIndex: null,
        pausedItemId: null,
        audioStatus: "playing",
        activeAudioItemId: "item_2",
        errorItemId: null,
      })
    ).toEqual({ stopOrphaned: true, clearPaused: true, clearActive: true });
  });

  test("resolveExternalPlaybackSync clears the active item on any playback error", () => {
    expect(
      resolveExternalPlaybackSync({
        itemCount: 3,
        activeIndex: 0,
        activeItemId: "item_0",
        pausedIndex: null,
        pausedItemId: null,
        audioStatus: "error",
        activeAudioItemId: null,
        errorItemId: "other_item",
      })
    ).toEqual({ stopOrphaned: false, clearPaused: false, clearActive: true });
  });
});
