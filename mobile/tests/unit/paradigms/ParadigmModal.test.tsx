import React from "react";
import { ScrollView } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import type {
  ParadigmEntry,
  ParadigmFormEntry,
  ParadigmGroup,
} from "../../../src/core/db/repositories/ParadigmRepository";
import type { SentenceRow } from "../../../src/db/schema";
import type { AudioPlaybackSnapshot } from "../../../src/engine/audio";
import { ParadigmModal } from "../../../src/features/paradigms/components/ParadigmModal";

const mockUseAudioPlaybackState = jest.fn<AudioPlaybackSnapshot, []>();
const mockTogglePronunciation = jest.fn();
const mockStopAudio = jest.fn();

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

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    togglePronunciation: (...args: unknown[]) => mockTogglePronunciation(...args),
    stop: (...args: unknown[]) => mockStopAudio(...args),
  },
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

function makeForm(overrides: Partial<ParadigmFormEntry> = {}): ParadigmFormEntry {
  return {
    paradigmId: "par_a1bc_i_past",
    person: "3sg_m",
    suraytLat: "abëc",
    suraytSerto: "ܐܰܒܷܥ",
    translationNl: "hij wilde",
    origin: "source",
    wordId: null,
    orderIndex: 1,
    audioUrl: null,
    audioAltUrl: null,
    ...overrides,
  };
}

function makeSentence(id: string, lat: string, serto: string, nl: string): SentenceRow {
  return {
    id,
    lessonId: null,
    sourceSection: "1.1",
    suraytLat: lat,
    suraytSerto: serto,
    suraytSertoUnvocalized: serto,
    translationNl: nl,
    translationEn: "",
    translationDe: "",
    category: "dialoog",
    audioUrl: `https://example.com/${id}.mp3`,
    audioAltUrl: null,
    audioVerified: 1,
    audioLocal: null,
    wordTokensJson: "[]",
    sentenceKind: "conversation",
    audioBytes: null,
    buildChunksJson: null,
    sourceOrder: 0,
  };
}

const WILLEN_GROUP: ParadigmGroup = {
  id: "verb_a1bc_I",
  initialParadigmId: "par_a1bc_i_past",
  paradigms: [
    {
      paradigm: {
        id: "par_a1bc_i_present",
        kind: "verb",
        nameNl: "willen",
        root: "ʾbc",
        stem: "I",
        tense: "present",
        noteNl: "Korte opmerking voor testen.",
        orderIndex: 1,
      },
      forms: [
        makeForm({
          paradigmId: "par_a1bc_i_present",
          person: "3sg_m",
          suraytLat: "obac",
          suraytSerto: "ܐܳܒܰܥ",
          translationNl: "hij wil",
          orderIndex: 1,
        }),
      ],
    },
    {
      paradigm: {
        id: "par_a1bc_i_past",
        kind: "verb",
        nameNl: "willen",
        root: "ʾbc",
        stem: "I",
        tense: "past",
        noteNl: null,
        orderIndex: 2,
      },
      forms: [
        makeForm({
          paradigmId: "par_a1bc_i_past",
          person: "1sg_m",
          suraytLat: "abëcno",
          suraytSerto: "ܐܰܒܷܥܢܐ",
          translationNl: "ik (m.) wilde",
          orderIndex: 1,
        }),
        makeForm({
          paradigmId: "par_a1bc_i_past",
          person: "3sg_m",
          suraytLat: "abëc",
          suraytSerto: "ܐܰܒܷܥ",
          translationNl: "hij wilde",
          orderIndex: 2,
        }),
        makeForm({
          paradigmId: "par_a1bc_i_past",
          person: "3pl",
          suraytLat: "abici",
          suraytSerto: "ܐܰܒܝܥܝ",
          translationNl: "zij wilden",
          wordId: "w_abici",
          audioUrl: "https://example.com/abici.mp3",
          orderIndex: 3,
        }),
      ],
    },
  ],
};

const SAMPLE_SENTENCES: SentenceRow[] = [
  makeSentence(
    "s_abec",
    "Inaqla d aṯi l Berlin abëc d maqlab.",
    "ܐܝܢܰܩܠܰܐ ܕܐܰܬ݂ܝ ܠܒܶܪܠܝܢ ܐܰܒܷܥ ܕܡܰܩܠܰܒ.",
    "Toen hij naar Berlijn kwam, wilde hij het omzetten."
  ),
];

describe("ParadigmModal", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: null,
      status: "idle",
      errorItemId: null,
    });
  });

  test("renders Dutch tenses, anchor audio, no 'geen opname' text, and auto-scrolls on 'In zin'", async () => {
    const scrollToSpy = jest.spyOn(ScrollView.prototype, "scrollTo").mockImplementation(() => {});

    const { getByText, getByTestId, queryByText, getByLabelText } = await render(
      <ParadigmModal
        group={WILLEN_GROUP}
        candidateSentences={SAMPLE_SENTENCES}
        onClose={jest.fn()}
      />
    );

    expect(getByText("willen")).toBeTruthy();
    expect(getByText("Tegenwoordige tijd")).toBeTruthy();
    expect(getByText("Verleden tijd")).toBeTruthy();
    expect(getByText("Klinkt zoals")).toBeTruthy();
    // Never render redundant "geen opname" label
    expect(queryByText(/geen opname/i)).toBeNull();
    // Source-only paradigm omits learner disclaimer
    expect(queryByText(/leerling Surayt/i)).toBeNull();
    // Phase 3 does not render a disabled practice button
    expect(queryByText(/Oefen dit rijtje/i)).toBeNull();

    // Measure examples section y offset and tap "In zin" on abëc
    await fireEvent(getByTestId("paradigm-examples-section"), "layout", {
      nativeEvent: { layout: { y: 420 } },
    });
    await fireEvent.press(getByText("In zin"));
    expect(scrollToSpy).toHaveBeenCalledWith({ y: 420, animated: true });

    // Audio button on anchor/form triggers playback
    await fireEvent.press(getByLabelText("Beluister voorbeeld abici"));
    expect(mockTogglePronunciation).toHaveBeenCalledWith(
      "w_abici",
      "https://example.com/abici.mp3",
      1.0,
      null
    );

    // Switching tense resets scroll to y=0 via the same shared scrollViewRef and stops audio
    scrollToSpy.mockClear();
    await fireEvent.press(getByText("Tegenwoordige tijd"));
    expect(mockStopAudio).toHaveBeenCalled();
    expect(getByText("obac")).toBeTruthy();
    expect(getByText("Korte opmerking voor testen.")).toBeTruthy();
    expect(scrollToSpy).toHaveBeenCalledWith({ y: 0, animated: false });

    scrollToSpy.mockRestore();
  });

  test("shows learner disclaimer, handles 1-form missing slots ('Volgt nog'), 9-form verbs, and empty Serto", async () => {
    const oneFormColor: ParadigmGroup = {
      id: "par_color_oranje",
      initialParadigmId: "par_color_oranje",
      paradigms: [
        {
          paradigm: {
            id: "par_color_oranje",
            kind: "color",
            nameNl: "oranje",
            root: null,
            stem: null,
            tense: null,
            noteNl: null,
            orderIndex: 1,
          },
          forms: [
            makeForm({
              paradigmId: "par_color_oranje",
              person: "m",
              suraytLat: "burtuqoli",
              suraytSerto: "",
              translationNl: "oranje (m.)",
              origin: "learner",
            }),
          ],
        },
      ],
    };

    const { getByText, getAllByText, queryByText, rerender } = await render(
      <ParadigmModal group={oneFormColor} candidateSentences={[]} onClose={jest.fn()} />
    );

    expect(queryByText("Klinkt zoals")).toBeNull();
    expect(getByText(/leerling Surayt/i)).toBeTruthy();
    expect(getAllByText("Volgt nog")).toHaveLength(2);

    const nineFormVerbEntry: ParadigmEntry = {
      paradigm: {
        id: "par_a1t2y_i_present",
        kind: "verb",
        nameNl: "komen",
        root: "ʾṯy",
        stem: "I",
        tense: "present",
        noteNl: null,
        orderIndex: 2,
      },
      forms: [
        "1sg_m",
        "1sg_f",
        "2sg_m",
        "2sg_f",
        "3sg_m",
        "3sg_f",
        "1pl",
        "2pl",
        "3pl",
      ].map((person, idx) =>
        makeForm({
          paradigmId: "par_a1t2y_i_present",
          person,
          suraytLat: `oṯe_${idx}`,
          suraytSerto: "ܐܳܬ݂ܶܐ",
          translationNl: `vorm ${idx + 1}`,
          orderIndex: idx + 1,
        })
      ),
    };

    await rerender(
      <ParadigmModal
        group={{
          id: "verb_a1t2y_I",
          initialParadigmId: "par_a1t2y_i_present",
          paradigms: [nineFormVerbEntry],
        }}
        candidateSentences={[]}
        onClose={jest.fn()}
      />
    );

    expect(getByText("komen")).toBeTruthy();
    expect(getByText("vorm 9")).toBeTruthy();
    expect(queryByText("Volgt nog")).toBeNull();
  });

  test("supports back navigation pill when opened from WordDetailModal", async () => {
    const onBack = jest.fn();
    const { getByText } = await render(
      <ParadigmModal
        group={WILLEN_GROUP}
        candidateSentences={[]}
        backLabel="Terug naar ze wilden"
        onNavigateBack={onBack}
        onClose={jest.fn()}
      />
    );

    await fireEvent.press(getByText("Terug naar ze wilden"));
    expect(mockStopAudio).toHaveBeenCalled();
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
