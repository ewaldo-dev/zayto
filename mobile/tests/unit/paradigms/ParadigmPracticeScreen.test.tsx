import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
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
  SafeAreaInsetsContext: { Consumer: ({ children }: any) => children({ top: 0, bottom: 0, left: 0, right: 0 }) },
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    togglePronunciation: jest.fn(),
    playPronunciation: jest.fn(),
    stop: jest.fn(),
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

jest.mock("../../../src/core/db/repositories", () => ({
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
    mockGetParadigmGroupById.mockReturnValue(GROUP);
    mockGetAllParadigmsWithForms.mockReturnValue([ADJ_ENTRY, OTHER_ADJ_ENTRY]);
    mockGetTranslatedAudioSentences.mockReturnValue([]);
  });

  test("renders canonical overview without disclaimer, shows full labels + clean NL, then advances through A/B speak step into recognition question", async () => {
    const { getAllByText, getByText, getByTestId, queryByText } = await render(
      <ParadigmPracticeScreen />
    );
    await fireEvent.press(getByTestId("paradigm-grammar-skip-btn"));

    expect(getAllByText("goed").length).toBeGreaterThanOrEqual(4);
    expect(getByText("Eerst horen (klankanker)")).toBeTruthy();
    expect(getByText("mannelijk")).toBeTruthy();
    expect(getByText("vrouwelijk")).toBeTruthy();
    expect(getByText("meervoud")).toBeTruthy();
    expect(getByText("ṭawwo")).toBeTruthy();
    expect(getByText("ṭawto")).toBeTruthy();
    expect(getByText("ṭawwe")).toBeTruthy();
    expect(queryByText(/malfono/i)).toBeNull();

    // Advances to the A/B speaking step first
    await fireEvent.press(getByTestId("paradigm-practice-next-btn"));
    expect(getByText("Spreek uit en luister terug")).toBeTruthy();

    // Completing the speak step advances to the recognition question with Bekijk patroon
    await fireEvent.press(getByTestId("mock-speak-done"));
    expect(getByText("Wie of wat staat hier?")).toBeTruthy();
    expect(getByText("Bekijk patroon")).toBeTruthy();
    await fireEvent.press(getByText("Bekijk patroon"));
    expect(getByTestId("paradigm-grammar-sheet")).toBeTruthy();
  });

  test("opens with the grammar steps at the learner's own pace, then shows the forms", async () => {
    const { getByText, getByTestId, queryByTestId } = await render(<ParadigmPracticeScreen />);

    expect(getByText("Dit woord verandert mee met wat het beschrijft.")).toBeTruthy();
    expect(getByText("Het einde is hier -o.")).toBeTruthy();

    await fireEvent.press(getByText("Volgende"));
    expect(getByText("De w valt weg. Het einde wordt -to.")).toBeTruthy();

    // A tapped person jumps to that step without leaving the screen
    await fireEvent.press(getByTestId("paradigm-grammar-step-m"));
    expect(getByText("Het einde is hier -o.")).toBeTruthy();

    await fireEvent.press(getByText("Volgende"));
    await fireEvent.press(getByText("Volgende"));
    expect(getByText("Net als mannelijk, maar met -e aan het einde.")).toBeTruthy();
    expect(queryByTestId("paradigm-grammar-skip-btn")).toBeNull();

    await fireEvent.press(getByText("Bekijk de vormen"));
    expect(queryByTestId("paradigm-grammar-stage")).toBeNull();
    expect(getByTestId("paradigm-practice-next-btn")).toBeTruthy();
  });
});
