import React from "react";
import { StyleSheet } from "react-native";
import { act, fireEvent, render } from "@testing-library/react-native";
import {
  AudioPlaybackControls,
  BoundAudioPlaybackControls,
} from "../../../src/components/audio/AudioPlaybackControls";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";

const mockListeners = new Set<() => void>();
let mockState = { activeItemId: null as string | null, status: "idle", errorItemId: null };
let mockRate = 1;

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    subscribe: (listener: () => void) => {
      mockListeners.add(listener);
      return () => mockListeners.delete(listener);
    },
    getPlaybackState: () => mockState,
    getPlaybackRate: () => mockRate,
  },
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
}));

const PLAY = "Beluister uitspraak";
const SLOW = "Langzaam afspelen";

async function emit(activeItemId: string | null, status: string, rate: number) {
  await act(async () => {
    mockState = { activeItemId, status, errorItemId: null };
    mockRate = rate;
    mockListeners.forEach((listener) => listener());
  });
}

describe("AudioPlaybackControls", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockListeners.clear();
    mockState = { activeItemId: null, status: "idle", errorItemId: null };
    mockRate = 1;
  });

  test.each(["compact", "hero"] as const)(
    "B1/B2: %s controls call their own handler once without a haptic",
    async (size) => {
      const onPlay = jest.fn();
      const onPlaySlow = jest.fn();
      const { getByLabelText } = await render(
        <AudioPlaybackControls size={size} onPlay={onPlay} onPlaySlow={onPlaySlow} />
      );

      await fireEvent.press(getByLabelText(PLAY));
      await fireEvent.press(getByLabelText(SLOW));

      expect(onPlay).toHaveBeenCalledTimes(1);
      expect(onPlaySlow).toHaveBeenCalledTimes(1);
      expect(triggerSelectionHaptic).not.toHaveBeenCalled();
    }
  );

  test("renders no slow control without a slow handler", async () => {
    const { queryByLabelText } = await render(
      <AudioPlaybackControls size="compact" onPlay={jest.fn()} />
    );

    expect(queryByLabelText(SLOW)).toBeNull();
  });

  test("B3/B4: marks only the control of the playing rate for its own item", async () => {
    const onPlay = jest.fn();
    const { getByLabelText, queryByLabelText } = await render(
      <BoundAudioPlaybackControls itemId="a" size="hero" onPlay={onPlay} onPlaySlow={jest.fn()} />
    );
    const idleBackground = () =>
      StyleSheet.flatten(getByLabelText(PLAY).props.style).backgroundColor;
    const idle = idleBackground();

    await emit("a", "playing", 1);
    expect(idleBackground()).not.toBe(idle);
    expect(getByLabelText(SLOW).props.accessibilityState.selected).toBe(false);

    await emit("a", "playing", 0.75);
    expect(idleBackground()).toBe(idle);
    expect(getByLabelText(SLOW).props.accessibilityState.selected).toBe(true);

    // Slow, then normal straight away: the slow choice does not stay.
    await emit("a", "playing", 1);
    expect(idleBackground()).not.toBe(idle);
    expect(getByLabelText(SLOW).props.accessibilityState.selected).toBe(false);

    await emit("other", "playing", 0.75);
    expect(idleBackground()).toBe(idle);
    expect(getByLabelText(SLOW).props.accessibilityState.selected).toBe(false);

    expect(queryByLabelText("Stop audio")).toBeNull();
    await fireEvent.press(getByLabelText(PLAY));
    expect(onPlay).toHaveBeenCalledTimes(1);
  });

  test("B11: a loading 1.0x blocks only the listen button", async () => {
    const onPlay = jest.fn();
    const onPlaySlow = jest.fn();
    const { getByLabelText } = await render(
      <BoundAudioPlaybackControls
        itemId="a"
        size="compact"
        onPlay={onPlay}
        onPlaySlow={onPlaySlow}
      />
    );
    await emit("a", "loading", 1);

    expect(getByLabelText(PLAY).props.accessibilityState).toMatchObject({
      disabled: true,
      busy: true,
    });
    await fireEvent.press(getByLabelText(PLAY));
    await fireEvent.press(getByLabelText(SLOW));
    expect(onPlay).not.toHaveBeenCalled();
    expect(onPlaySlow).toHaveBeenCalledTimes(1);
  });

  test("B11: a loading slow clip blocks only the slow pill", async () => {
    const onPlay = jest.fn();
    const onPlaySlow = jest.fn();
    const { getByLabelText, getByTestId } = await render(
      <BoundAudioPlaybackControls
        itemId="a"
        size="compact"
        onPlay={onPlay}
        onPlaySlow={onPlaySlow}
      />
    );
    await emit("a", "loading", 0.75);

    expect(getByLabelText(SLOW).props.accessibilityState).toMatchObject({
      disabled: true,
      selected: true,
      busy: true,
    });
    expect(getByTestId("pill-loading")).toBeTruthy();
    expect(getByLabelText(PLAY).props.accessibilityState).toMatchObject({
      disabled: false,
      busy: false,
    });
    await fireEvent.press(getByLabelText(SLOW));
    await fireEvent.press(getByLabelText(PLAY));
    expect(onPlaySlow).not.toHaveBeenCalled();
    expect(onPlay).toHaveBeenCalledTimes(1);
  });

  test("disabled blocks both controls", async () => {
    const onPlay = jest.fn();
    const onPlaySlow = jest.fn();
    const { getByLabelText } = await render(
      <AudioPlaybackControls size="compact" onPlay={onPlay} onPlaySlow={onPlaySlow} disabled />
    );

    for (const label of [PLAY, SLOW]) {
      expect(getByLabelText(label).props.accessibilityState.disabled).toBe(true);
      await fireEvent.press(getByLabelText(label));
    }
    expect(onPlay).not.toHaveBeenCalled();
    expect(onPlaySlow).not.toHaveBeenCalled();
  });
});
