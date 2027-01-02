import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import WordWritingScreen from "../../../src/features/writing/WordWritingScreen";
import type { WritingTrainerScreen } from "../../../src/features/writing/components/WritingTrainerScreen";

type TrainerProps = React.ComponentProps<typeof WritingTrainerScreen>;

const mockMarkAssisted = jest.fn();
const mockUseWritingTrainer = jest.fn();
let mockStage = "freehand";
let mockProps: TrainerProps;
let mockParams: { wordId?: string; paradigmId?: string; person?: string } = { wordId: "w_1" };

jest.mock("expo-router", () => ({
  useRouter: () => ({}),
  useLocalSearchParams: () => mockParams,
}));
jest.mock("lucide-react-native", () => ({ Eye: () => null, EyeOff: () => null }));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({ triggerSelectionHaptic: jest.fn() }));
jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: { togglePronunciation: jest.fn() },
}));
jest.mock("../../../src/core/db/repositories", () => ({
  paradigmRepository: {
    getParadigmForm: jest.fn((paradigmId: string, person: string) =>
      paradigmId === "par_a1bc_i_past" && person === "3sg_m"
        ? {
            paradigmId: "par_a1bc_i_past",
            person: "3sg_m",
            suraytLat: "abëc",
            suraytSerto: "ܐܰܒܷܥ",
            translationNl: "hij wilde",
            origin: "source",
            wordId: null,
            orderIndex: 4,
            audioUrl: null,
            audioAltUrl: null,
          }
        : null
    ),
  },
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
  useWritingTrainer: (args: unknown) => {
    mockUseWritingTrainer(args);
    return {
      ctrl: { stage: mockStage, evaluation: null },
      markAssisted: mockMarkAssisted,
    };
  },
}));
jest.mock("../../../src/features/writing/components/WritingTrainerScreen", () => ({
  WritingTrainerScreen: (props: TrainerProps) => {
    mockProps = props;
    return props.promptSlot;
  },
}));

beforeEach(() => {
  mockMarkAssisted.mockClear();
  mockUseWritingTrainer.mockClear();
  mockParams = { wordId: "w_1" };
});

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

test("loads an unlinked paradigm form by paradigmId and person without recording SRS progress", async () => {
  mockStage = "guided";
  mockParams = { paradigmId: "par_a1bc_i_past", person: "3sg_m" };
  await render(<WordWritingScreen />);
  expect(mockProps.hasTarget).toBe(true);
  expect(mockProps.title).toBe("Schrijf: abëc");
  expect(mockProps.subtitle).toBe("hij wilde");
  expect(mockProps.audio).toBeNull();
  expect(mockUseWritingTrainer).toHaveBeenCalledWith(
    expect.objectContaining({
      recordConfig: null,
    })
  );
});
