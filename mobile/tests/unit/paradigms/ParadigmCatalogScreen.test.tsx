import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import ParadigmCatalogScreen from "../../../src/features/paradigms/ParadigmCatalogScreen";

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockPush = jest.fn();
let mockGroupParam: string | undefined = "verbs";

jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ group: mockGroupParam }),
  useRouter: () => ({
    back: mockBack,
    replace: mockReplace,
    push: mockPush,
    canGoBack: () => true,
  }),
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    togglePronunciation: jest.fn(),
    stop: jest.fn(),
  },
}));

jest.mock("../../../src/engine/useAudioPlaybackState", () => ({
  useAudioPlaybackState: () => ({ activeItemId: null, status: "idle", errorItemId: null }),
  useAudioItemPlaybackStatus: () => "idle",
}));

jest.mock("../../../src/core/db/repositories", () => ({
  paradigmRepository: {
    getAllParadigmsWithForms: () => [
      {
        paradigm: {
          id: "par_zwn_i_present",
          kind: "verb",
          nameNl: "kopen",
          root: "zwn",
          stem: "I",
          tense: "present",
          noteNl: null,
          orderIndex: 1,
        },
        forms: [
          {
            paradigmId: "par_zwn_i_present",
            person: "3sg_m",
            suraytLat: "zowan",
            suraytSerto: "ܙܳܘܰܢ",
            translationNl: "hij koopt",
            origin: "learner",
            wordId: null,
            orderIndex: 1,
            audioUrl: null,
            audioAltUrl: null,
          },
        ],
      },
      {
        paradigm: {
          id: "par_zwn_i_past",
          kind: "verb",
          nameNl: "kopen",
          root: "zwn",
          stem: "I",
          tense: "past",
          noteNl: null,
          orderIndex: 2,
        },
        forms: [
          {
            paradigmId: "par_zwn_i_past",
            person: "1sg",
            suraytLat: "zwënli",
            suraytSerto: "ܙܘܷܢܠܝ",
            translationNl: "ik kocht",
            origin: "learner",
            wordId: null,
            orderIndex: 1,
            audioUrl: null,
            audioAltUrl: null,
          },
        ],
      },
      {
        paradigm: {
          id: "par_color_oranje",
          kind: "color",
          nameNl: "oranje",
          root: null,
          stem: null,
          tense: null,
          noteNl: null,
          orderIndex: 3,
        },
        forms: [
          {
            paradigmId: "par_color_oranje",
            person: "m",
            suraytLat: "burtuqoli",
            suraytSerto: "ܒܘܪܬܘܩܳܠܝ",
            translationNl: "oranje (m.)",
            origin: "learner",
            wordId: null,
            orderIndex: 1,
            audioUrl: null,
            audioAltUrl: null,
          },
        ],
      },
    ],
    getTranslatedAudioSentences: () => [],
  },
}));

describe("ParadigmCatalogScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGroupParam = "verbs";
  });

  test("renders merged verbs, filters live by form, and opens ParadigmModal on press", async () => {
    const { getByText, getByLabelText, queryByText } = await render(<ParadigmCatalogScreen />);

    expect(getByText("Werkwoorden")).toBeTruthy();
    expect(getByText("kopen")).toBeTruthy();
    expect(queryByText("oranje")).toBeNull();

    const search = getByLabelText("Zoek een rijtje of vorm...");
    await fireEvent.changeText(search, "zwenli");
    expect(getByText("kopen")).toBeTruthy();

    await fireEvent.press(getByText("kopen"));
    expect(getByText("Tegenwoordige tijd")).toBeTruthy();
    expect(getByText("Verleden tijd")).toBeTruthy();
    await fireEvent.press(getByLabelText("Schrijf zwënli"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/dictionary/write",
      params: { paradigmId: "par_zwn_i_past", person: "1sg" },
    });
  });

  test("renders empty state for an unknown group slug", async () => {
    mockGroupParam = "onbekend";
    const { getByText } = await render(<ParadigmCatalogScreen />);
    expect(getByText("Deze rijtjesgroep bestaat niet.")).toBeTruthy();
  });
});
