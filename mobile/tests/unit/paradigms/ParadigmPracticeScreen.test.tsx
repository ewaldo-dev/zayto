import React from "react";
import { act, fireEvent, render } from "@testing-library/react-native";
import type {
  ParadigmEntry,
  ParadigmFormEntry,
  ParadigmGroup,
} from "../../../src/core/db/repositories/ParadigmRepository";
import ParadigmPracticeScreen from "../../../src/features/paradigms/ParadigmPracticeScreen";

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockRecordParadigmTurn = jest.fn((..._args: unknown[]) =>
  Promise.resolve({ xpEarned: 25, rating: 3 })
);
const mockEndSession = jest.fn();
const mockPlayPronunciation = jest.fn();
const mockGetParadigmGroupById = jest.fn();
const mockGetAllParadigmsWithForms = jest.fn();
const mockGetTranslatedAudioSentences = jest.fn();

jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ id: "par_adj_goed" }),
  useRouter: () => ({ push: mockPush, back: mockBack, replace: mockReplace }),
  useNavigation: () => ({ addListener: jest.fn(() => jest.fn()), dispatch: jest.fn() }),
  useFocusEffect: jest.fn(),
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
  SafeAreaInsetsContext: {
    Consumer: ({ children }: any) => children({ top: 0, bottom: 0, left: 0, right: 0 }),
  },
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    togglePronunciation: jest.fn(),
    playPronunciation: (...args: unknown[]) => mockPlayPronunciation(...args),
    stop: jest.fn(),
    stopOwned: jest.fn(),
  },
}));

jest.mock("../../../src/engine/useAudioPlaybackState", () => ({
  useAudioPlaybackState: () => ({ status: "idle", activeItemId: null, errorItemId: null }),
  useAudioItemPlaybackStatus: () => "idle",
}));

jest.mock("../../../src/engine/tracker", () => ({
  recordParadigmTurn: (...args: unknown[]) => mockRecordParadigmTurn(...args),
}));

jest.mock("../../../src/engine/sessionFeedback", () => ({
  endSession: (...args: unknown[]) => mockEndSession(...args),
  leaveSession: jest.fn(),
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));

jest.mock("../../../src/hooks/useKeyboardHeight", () => ({
  useKeyboardHeight: () => ({
    keyboardLiftStyle: {},
    isKeyboardVisible: false,
    onContainerLayout: jest.fn(),
    containerRef: { current: null },
  }),
}));

jest.mock("../../../src/hooks/useAnswerFeedback", () => ({
  useAnswerFeedback: () => ({
    answered: jest.fn(),
    checked: jest.fn(),
    completed: jest.fn(),
    reset: jest.fn(),
    hasRightAnswer: true,
  }),
}));

const ADJ_FORMS: ParadigmFormEntry[] = [
  {
    paradigmId: "par_adj_goed",
    person: "m",
    suraytLat: "ṭawwo",
    suraytSerto: "ܛܰܘܘܐ",
    translationNl: "goed (m.)",
    origin: "source",
    wordId: null,
    orderIndex: 1,
    audioUrl: null,
    audioAltUrl: null,
  },
  {
    paradigmId: "par_adj_goed",
    person: "f",
    suraytLat: "ṭawto",
    suraytSerto: "ܛܰܘܬܐ",
    translationNl: "goed (v.)",
    origin: "source",
    wordId: null,
    orderIndex: 2,
    audioUrl: null,
    audioAltUrl: null,
  },
  {
    paradigmId: "par_adj_goed",
    person: "pl",
    suraytLat: "ṭawwe",
    suraytSerto: "ܛܰܘܘܶܐ",
    translationNl: "goed (mv.)",
    origin: "source",
    wordId: "w_tawwe",
    orderIndex: 3,
    audioUrl: "audio/tawwe.mp3",
    audioAltUrl: null,
  },
];

const ADJ_ENTRY: ParadigmEntry = {
  paradigm: {
    id: "par_adj_goed",
    kind: "adjective",
    nameNl: "goed",
    root: null,
    stem: null,
    tense: null,
    noteNl: null,
    orderIndex: 1,
  },
  forms: ADJ_FORMS,
};

const OTHER_ADJ_ENTRY: ParadigmEntry = {
  paradigm: {
    id: "par_adj_groot",
    kind: "adjective",
    nameNl: "groot",
    root: null,
    stem: null,
    tense: null,
    noteNl: null,
    orderIndex: 2,
  },
  forms: [
    {
      paradigmId: "par_adj_groot",
      person: "m",
      suraytLat: "rabo",
      suraytSerto: "ܪܰܒܐ",
      translationNl: "groot (m.)",
      origin: "source",
      wordId: null,
      orderIndex: 1,
      audioUrl: null,
      audioAltUrl: null,
    },
  ],
};

const GROUP: ParadigmGroup = {
  id: "par_adj_goed",
  initialParadigmId: "par_adj_goed",
  paradigms: [ADJ_ENTRY],
};

const mockGetFormProgress = jest.fn();
const mockGetNextReviewAt = jest.fn();

jest.mock("../../../src/core/db/repositories", () => ({
  paradigmProgressRepository: {
    getFormProgress: (...args: unknown[]) => mockGetFormProgress(...args),
    getNextReviewAt: (...args: unknown[]) => mockGetNextReviewAt(...args),
  },
  paradigmRepository: {
    getParadigmGroupById: (...args: unknown[]) => mockGetParadigmGroupById(...args),
    getAllParadigmsWithForms: (...args: unknown[]) => mockGetAllParadigmsWithForms(...args),
    getTranslatedAudioSentences: (...args: unknown[]) => mockGetTranslatedAudioSentences(...args),
  },
}));

jest.mock("../../../src/features/paradigms/components/ParadigmSpeakStage", () => ({
  ParadigmSpeakStage: ({ onComplete }: { onComplete: (outcome: string) => void }) => {
    const { Pressable, Text } = require("react-native");
    return (
      <Pressable testID="mock-speak-done" onPress={() => onComplete("confident")}>
        <Text>Spreek uit en luister terug</Text>
      </Pressable>
    );
  },
}));

describe("ParadigmPracticeScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    mockGetParadigmGroupById.mockReturnValue(GROUP);
    mockGetAllParadigmsWithForms.mockReturnValue([ADJ_ENTRY, OTHER_ADJ_ENTRY]);
    mockGetTranslatedAudioSentences.mockReturnValue([]);
  });

  afterEach(() => jest.useRealTimers());

  const playAnimation = () => act(async () => jest.advanceTimersByTime(1700));

  test("keeps the button off until the animation and the audio of a form have finished", async () => {
    const { getByText, getByTestId, queryByText } = await render(<ParadigmPracticeScreen />);
    const button = () => getByTestId("paradigm-grammar-next-btn");
    const isOff = () => button().props.accessibilityState.disabled;

    expect(getByText("Alle vormen")).toBeTruthy();
    expect(getByText("Dit woord verandert mee met wat het beschrijft.")).toBeTruthy();
    expect(getByText("Het einde is hier -o.")).toBeTruthy();
    expect(isOff()).toBe(true);
    await fireEvent.press(button());
    await fireEvent.press(getByTestId("paradigm-grammar-step-pl"));
    expect(getByText("Het einde is hier -o.")).toBeTruthy();

    await playAnimation();
    expect(isOff()).toBe(false);
    await fireEvent.press(button());
    expect(getByText("De w valt weg.\nHet einde wordt -to.")).toBeTruthy();
    expect(isOff()).toBe(true);
    await playAnimation();
    await fireEvent.press(button());

    // The plural has a recording: the button waits for its end
    expect(getByText("Oefen deze vormen")).toBeTruthy();
    await playAnimation();
    expect(mockPlayPronunciation).toHaveBeenCalledTimes(1);
    expect(mockPlayPronunciation.mock.calls[0][0]).toBe("w_tawwe");
    expect(isOff()).toBe(true);
    await act(async () => mockPlayPronunciation.mock.calls[0][4].onSettled("finished"));
    expect(isOff()).toBe(false);

    await fireEvent.press(button());
    expect(getByText("Spreek uit en luister terug")).toBeTruthy();
    expect(queryByText("Oefen deze vormen")).toBeNull();

    await fireEvent.press(getByTestId("mock-speak-done"));
    expect(getByText("Wie of wat staat hier?")).toBeTruthy();
    await fireEvent.press(getByText("Bekijk patroon"));
    expect(getByTestId("paradigm-grammar-sheet")).toBeTruthy();
  });
});
