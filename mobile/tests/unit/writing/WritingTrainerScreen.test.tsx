import React from "react";
import { Text } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import type { AudioPlaybackSnapshot } from "../../../src/engine/audio";
import { WritingTrainerScreen } from "../../../src/features/writing/components/WritingTrainerScreen";
import { useWritingTrainer } from "../../../src/features/writing/hooks/useWritingTrainer";
import type { WritingTarget } from "../../../src/features/writing/model/writingTypes";

const mockSafeAreaEdges = jest.fn();
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children, edges }: { children: React.ReactNode; edges?: string[] }) => {
    mockSafeAreaEdges(edges);
    return children;
  },
}));

jest.mock("expo-router", () => ({
  useNavigation: () => ({ setOptions: jest.fn() }),
  useRouter: () => ({ canGoBack: () => true }),
  useFocusEffect: () => {},
}));

const mockUseAudioPlaybackState = jest.fn<AudioPlaybackSnapshot, []>();

jest.mock("../../../src/engine/useAudioPlaybackState", () => ({
  useAudioPlaybackState: () => mockUseAudioPlaybackState(),
  useAudioItemPlaybackStatus: (itemId: string | null | undefined) => {
    const state = mockUseAudioPlaybackState();
    if (!itemId) return "idle";
    if (state.status === "error" && state.errorItemId === itemId) return "error";
    if (state.activeItemId !== itemId) return "idle";
    return state.status === "playing" || state.status === "loading" ? state.status : "idle";
  },
}));

jest.mock("lucide-react-native", () => ({
  ArrowLeft: () => null,
  Check: () => null,
  RotateCcw: () => null,
  Square: () => null,
  Volume2: () => null,
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
  triggerImpactHaptic: jest.fn(),
}));

jest.mock("../../../src/engine/tracker", () => ({
  recordExerciseAttempt: jest.fn(() => Promise.resolve({ xpEarned: 10 })),
}));

jest.mock("../../../src/features/feedback/model/breadcrumbTracker", () => ({
  setActiveStudyContext: jest.fn(),
  clearActiveStudyContext: jest.fn(),
}));

jest.mock("../../../src/features/writing/components/WritingCanvas", () => ({
  WritingCanvas: () => null,
}));

jest.mock("../../../src/features/writing/components/WritingStageStepper", () => ({
  WritingStageStepper: () => null,
}));

const MOCK_TARGET: WritingTarget = {
  id: "target_olaf",
  kind: "letter",
  displayText: "ܐ",
  paths: [],
  diacritics: [],
  baselineY: 0.68,
} as unknown as WritingTarget;

function Harness({
  target,
  onBack,
  onAudio,
}: {
  target: WritingTarget | null;
  onBack: () => void;
  onAudio?: () => void;
}) {
  const trainer = useWritingTrainer({
    target,
    trackedItemId: target?.id ?? null,
    stepType: "letter_write",
    stageHints: {
      guided: "Hint guided",
      copy: "Hint copy",
      freehand: "Hint freehand",
    },
    recordConfig: target
      ? {
          itemId: "letter_olaf",
          itemType: "letter",
          skillPillar: "serto_reading",
          recordKey: "letter_olaf:isolated",
          shouldRecord: true,
        }
      : null,
    completedPrimaryLabel: "Klaar",
    onCompletedPrimaryPress: onBack,
  });

  return (
    <WritingTrainerScreen
      hasTarget={target !== null}
      emptyMessageNl="Niet gevonden."
      onBack={onBack}
      title="Schrijf: Olaf"
      subtitle="Klank: a"
      audio={
        onAudio
          ? { itemId: "letter_olaf", accessibilityLabel: "Beluister", onPress: onAudio }
          : null
      }
      promptSlot={<Text>Prompt</Text>}
      trainer={trainer}
      target={target}
    />
  );
}

describe("WritingTrainerScreen", () => {
  beforeEach(() => {
    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: null,
      status: "idle",
      errorItemId: null,
    });
  });

  test("renders EmptyStateView when target is missing and triggers onBack", async () => {
    const onBack = jest.fn();
    const { getByText } = await render(<Harness target={null} onBack={onBack} />);

    expect(getByText("Niet gevonden.")).toBeTruthy();
    // Side insets come from the root stack; repeating them here would double the margin.
    expect(mockSafeAreaEdges).toHaveBeenLastCalledWith(["top", "bottom"]);
    await fireEvent.press(getByText("Terug"));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  test("renders top bar, prompt slot, guided hint, and triggers audio action", async () => {
    const onBack = jest.fn();
    const onAudio = jest.fn();
    const { getByText, getByLabelText } = await render(
      <Harness target={MOCK_TARGET} onBack={onBack} onAudio={onAudio} />
    );

    expect(getByText("Schrijf: Olaf")).toBeTruthy();
    expect(getByText("Klank: a")).toBeTruthy();
    expect(getByText("Prompt")).toBeTruthy();
    expect(getByText("Hint guided")).toBeTruthy();

    await fireEvent.press(getByLabelText("Beluister"));
    expect(onAudio).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByLabelText("Terug"));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  test("reflects loading and playing playback state only for the matching itemId", async () => {
    const onAudio = jest.fn();
    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: "letter_olaf",
      status: "loading",
      errorItemId: null,
    });

    const { getByLabelText, rerender } = await render(
      <Harness target={MOCK_TARGET} onBack={jest.fn()} onAudio={onAudio} />
    );

    const loadingBtn = getByLabelText("Beluister");
    expect(loadingBtn.props.accessibilityState).toMatchObject({ disabled: true, busy: true });
    await fireEvent.press(loadingBtn);
    expect(onAudio).not.toHaveBeenCalled();

    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: "letter_olaf",
      status: "playing",
      errorItemId: null,
    });
    await rerender(<Harness target={MOCK_TARGET} onBack={jest.fn()} onAudio={onAudio} />);

    const playingBtn = getByLabelText("Stop audio");
    expect(playingBtn.props.accessibilityState).toMatchObject({ disabled: false, busy: false });
    await fireEvent.press(playingBtn);
    expect(onAudio).toHaveBeenCalledTimes(1);

    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: "other_item",
      status: "playing",
      errorItemId: null,
    });
    await rerender(<Harness target={MOCK_TARGET} onBack={jest.fn()} onAudio={onAudio} />);
    expect(getByLabelText("Beluister")).toBeTruthy();
  });
});
