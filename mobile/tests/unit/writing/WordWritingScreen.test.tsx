import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import WordWritingScreen from "../../../src/features/writing/WordWritingScreen";
import type { WritingTrainerScreen } from "../../../src/features/writing/components/WritingTrainerScreen";

type TrainerProps = React.ComponentProps<typeof WritingTrainerScreen>;

const mockMarkAssisted = jest.fn();
let mockStage = "freehand";
let mockProps: TrainerProps;

jest.mock("expo-router", () => ({
  useRouter: () => ({}),
  useLocalSearchParams: () => ({ wordId: "w_1" }),
}));
jest.mock("lucide-react-native", () => ({ Eye: () => null, EyeOff: () => null }));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({ triggerSelectionHaptic: jest.fn() }));
jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: { togglePronunciation: jest.fn() },
}));
jest.mock("../../../src/core/db/repositories", () => ({
  wordRepository: {
    getByIds: () => [
      {
        id: "w_1",
        suraytSerto: "ܒܰܝܬܳܐ",
        suraytLat: "bayto",
        translationNl: "huis",
        audioUrl: "https://example.com/bayto.mp3",
      },
    ],
  },
}));
jest.mock("../../../src/features/writing/hooks/useWritingTrainer", () => ({
  useWritingTrainer: () => ({
    ctrl: { stage: mockStage, evaluation: null },
    markAssisted: mockMarkAssisted,
  }),
}));
jest.mock("../../../src/features/writing/components/WritingTrainerScreen", () => ({
  WritingTrainerScreen: (props: TrainerProps) => {
    mockProps = props;
    return props.promptSlot;
  },
}));

beforeEach(() => mockMarkAssisted.mockClear());

test("playing the hidden sound or showing it counts as help", async () => {
  mockStage = "freehand";
  await render(<WordWritingScreen />);
  mockProps.audio?.onPress();
  expect(mockMarkAssisted).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByText("Toon klank"));
  expect(mockMarkAssisted).toHaveBeenCalledTimes(2);
  mockProps.audio?.onPress();
  expect(mockMarkAssisted).toHaveBeenCalledTimes(2);
});

test("playing the sound while it is on screen is no help", async () => {
  mockStage = "copy";
  await render(<WordWritingScreen />);
  mockProps.audio?.onPress();
  expect(mockMarkAssisted).not.toHaveBeenCalled();
});
