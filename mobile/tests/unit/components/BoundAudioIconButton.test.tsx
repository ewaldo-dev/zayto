import { fireEvent, render } from "@testing-library/react-native";
import { BoundAudioIconButton } from "../../../src/components/audio/BoundAudioIconButton";
import type { AudioPlaybackSnapshot } from "../../../src/engine/audio";

const mockUseAudioPlaybackState = jest.fn<AudioPlaybackSnapshot, []>();

jest.mock("../../../src/engine/useAudioPlaybackState", () => ({
  useAudioPlaybackState: () => mockUseAudioPlaybackState(),
}));

jest.mock("lucide-react-native", () => ({
  Square: () => null,
  Volume2: () => null,
}));

describe("BoundAudioIconButton", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: null,
      status: "idle",
      errorItemId: null,
    });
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
    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: "word_1",
      status: "loading",
      errorItemId: null,
    });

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
    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: "word_1",
      status: "playing",
      errorItemId: null,
    });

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
    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: "word_other",
      status: "playing",
      errorItemId: null,
    });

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
});
