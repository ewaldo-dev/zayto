import React from "react";
import { Text } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { WritingTrainerScreen } from "../../../src/features/writing/components/WritingTrainerScreen";
import { useWritingTrainer } from "../../../src/features/writing/hooks/useWritingTrainer";
import type { WritingTarget } from "../../../src/features/writing/model/writingTypes";

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock("expo-router", () => ({
  useNavigation: () => ({ setOptions: jest.fn() }),
  useFocusEffect: () => {},
}));

jest.mock("lucide-react-native", () => ({
  ArrowLeft: () => null,
  Check: () => null,
  RotateCcw: () => null,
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
          explicitRating: 3,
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
      audio={onAudio ? { accessibilityLabel: "Beluister", onPress: onAudio } : null}
      promptSlot={<Text>Prompt</Text>}
      trainer={trainer}
      target={target}
    />
  );
}

describe("WritingTrainerScreen", () => {
  test("renders EmptyStateView when target is missing and triggers onBack", async () => {
    const onBack = jest.fn();
    const { getByText } = await render(<Harness target={null} onBack={onBack} />);

    expect(getByText("Niet gevonden.")).toBeTruthy();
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
});
