import React from "react";
import { View } from "react-native";
import { act, fireEvent, render } from "@testing-library/react-native";
import { BoundAudioIconButton } from "../../../src/components/audio/BoundAudioIconButton";
import type { AudioItemPlaybackStatus } from "../../../src/engine/useAudioPlaybackState";
import { useAudioItemPlaybackStatus } from "../../../src/engine/useAudioPlaybackState";

const mockListeners = new Set<() => void>();
let mockActiveItemId: string | null = null;
let mockStatus: "idle" | "loading" | "playing" | "error" = "idle";

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    subscribe: (listener: () => void) => {
      mockListeners.add(listener);
      return () => {
        mockListeners.delete(listener);
      };
    },
    getPlaybackState: () => ({
      activeItemId: mockStatus === "error" ? null : mockActiveItemId,
      status: mockStatus,
      errorItemId: mockStatus === "error" ? mockActiveItemId : null,
    }),
  },
}));

function emitAudioState(activeItemId: string | null, status: AudioItemPlaybackStatus): void {
  mockActiveItemId = activeItemId;
  mockStatus = status;
  for (const listener of mockListeners) {
    listener();
  }
}

jest.mock("lucide-react-native", () => ({
  Square: () => null,
  Volume2: () => null,
}));

describe("BoundAudioIconButton", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockListeners.clear();
    mockActiveItemId = null;
    mockStatus = "idle";
  });

  test("renders idle label and invokes onPress", async () => {
    const onPress = jest.fn();
    const { getByLabelText } = await render(
      <BoundAudioIconButton
        itemId="word_1"
        onPress={onPress}
        accessibilityLabel="Beluister woord"
      />
    );

    const btn = getByLabelText("Beluister woord");
    expect(btn.props.accessibilityState).toMatchObject({ disabled: false, busy: false });
    await fireEvent.press(btn);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test("marks button busy and blocks taps while loading matching itemId", async () => {
    const onPress = jest.fn();
    mockActiveItemId = "word_1";
    mockStatus = "loading";

    const { getByLabelText } = await render(
      <BoundAudioIconButton
        itemId="word_1"
        onPress={onPress}
        accessibilityLabel="Beluister woord"
      />
    );

    const btn = getByLabelText("Beluister woord");
    expect(btn.props.accessibilityState).toMatchObject({ disabled: true, busy: true });
    await fireEvent.press(btn);
    expect(onPress).not.toHaveBeenCalled();
  });

  test("switches to default and custom stopAccessibilityLabel while playing", async () => {
    mockActiveItemId = "word_1";
    mockStatus = "playing";

    const { getByLabelText, rerender } = await render(
      <BoundAudioIconButton
        itemId="word_1"
        onPress={jest.fn()}
        accessibilityLabel="Beluister woord"
      />
    );
    expect(getByLabelText("Stop audio")).toBeTruthy();

    await rerender(
      <BoundAudioIconButton
        itemId="word_1"
        onPress={jest.fn()}
        accessibilityLabel="Beluister woord"
        stopAccessibilityLabel="Stop opname"
      />
    );
    expect(getByLabelText("Stop opname")).toBeTruthy();
  });

  test("stays idle when a different itemId is playing or loading", async () => {
    const onPress = jest.fn();
    mockActiveItemId = "word_other";
    mockStatus = "playing";

    const { getByLabelText } = await render(
      <BoundAudioIconButton
        itemId="word_1"
        onPress={onPress}
        accessibilityLabel="Beluister woord"
      />
    );

    const btn = getByLabelText("Beluister woord");
    expect(btn.props.accessibilityState).toMatchObject({ disabled: false, busy: false });
    await fireEvent.press(btn);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test("does not re-render unaffected items when another item transitions state", async () => {
    let rendersA = 0;
    let rendersB = 0;

    const Probe: React.FC<{ itemId: string; onRender: () => void }> = ({ itemId, onRender }) => {
      useAudioItemPlaybackStatus(itemId);
      onRender();
      return <View />;
    };

    await render(
      <View>
        <Probe
          itemId="item_a"
          onRender={() => {
            rendersA += 1;
          }}
        />
        <Probe
          itemId="item_b"
          onRender={() => {
            rendersB += 1;
          }}
        />
      </View>
    );

    const initialA = rendersA;
    const initialB = rendersB;

    await act(async () => {
      emitAudioState("item_a", "loading");
    });
    await act(async () => {
      emitAudioState("item_a", "playing");
    });
    await act(async () => {
      emitAudioState(null, "idle");
    });

    expect(rendersA).toBeGreaterThan(initialA);
    expect(rendersB).toBe(initialB);
  });
});
