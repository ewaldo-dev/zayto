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

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: (...args: unknown[]) => mockPush(...args) }),
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
  triggerImpactHaptic: jest.fn(),
}));

jest.mock("../../../src/core/db/repositories", () => ({
  speakingProgressRepository: {
    getItemState: jest.fn(() => ({
      itemId: "w_abici",
      itemKind: "word",
      status: "confident",
      attempts: 1,
      confidentCount: 1,
      pinned: false,
      deferred: false,
      lastPracticedAt: null,
    })),
    togglePinned: jest.fn(),
    recordOutcome: jest.fn(),
  },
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
  initialPerson: "3pl",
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
  makeSentence(
    "s_abici",
    "B zabno karyo azzën gab aršitakt w abici mene d rošam.",
    "ܒܙܰܒܢܐ ܟܰܪܝܐ ܐܰܙܙܷܢ ܓܰܒ ܐܰܪܫܝܬܰܟܬ ܘܐܰܒܝܥܝ ܡܶܢܶܗ ܕܪܳܫܰܡ.",
    "Binnen korte tijd gingen ze naar een architect en wilden ze een tekening."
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

  test("renders WordDetail-style hero, swaps form + examples + practice bar, and supports multi-step back", async () => {
    const scrollToSpy = jest.spyOn(ScrollView.prototype, "scrollTo").mockImplementation(() => {});
    const onNavigateBack = jest.fn();
    const onOpenWriteForm = jest.fn();

    const { getByText, queryByText, getByLabelText, queryByLabelText } = await render(
      <ParadigmModal
        group={WILLEN_GROUP}
        candidateSentences={SAMPLE_SENTENCES}
        backLabel="Terug naar ze wilden"
        onNavigateBack={onNavigateBack}
        onOpenWriteForm={onOpenWriteForm}
        onClose={jest.fn()}
      />
    );

    // No Klinkt zoals, no In zin, no geen opname, no practice-paradigm button
    expect(queryByText("Klinkt zoals")).toBeNull();
    expect(queryByText("In zin")).toBeNull();
    expect(queryByText(/geen opname/i)).toBeNull();
    expect(queryByText(/leerling Surayt/i)).toBeNull();

    // Hero shows initialPerson "3pl" (abici) with person pill, base word pill, audio + speaking + Schrijf
    expect(getByText("zij wilden")).toBeTruthy();
    expect(getByText("Zij-vorm (mv.)")).toBeTruthy();
    expect(getByText("willen")).toBeTruthy();
    expect(getByLabelText("Beluister uitspraak")).toBeTruthy();
    expect(getByText("Zeker")).toBeTruthy();
    expect(getByLabelText("Schrijf abici")).toBeTruthy();

    // Examples show ONLY abici's sentence
    expect(
      getByText("Binnen korte tijd gingen ze naar een architect en wilden ze een tekening.")
    ).toBeTruthy();
    expect(queryByText("Toen hij naar Berlijn kwam, wilde hij het omzetten.")).toBeNull();

    // Tap header audio button
    await fireEvent.press(getByLabelText("Beluister uitspraak"));
    expect(mockTogglePronunciation).toHaveBeenCalledWith(
      "w_abici",
      "https://example.com/abici.mp3",
      1.0,
      null
    );

    // Tap "abëc" in the form grid -> hero swaps to abëc, audio/speaking hide, Schrijf remains
    scrollToSpy.mockClear();
    await fireEvent.press(getByLabelText("Kies vorm hij, abëc"));
    expect(getByText("hij wilde")).toBeTruthy();
    expect(getByText("Hij-vorm")).toBeTruthy();
    expect(queryByLabelText("Beluister uitspraak")).toBeNull();
    expect(queryByText("Zeker")).toBeNull();
    expect(getByLabelText("Schrijf abëc")).toBeTruthy();
    expect(getByText("Toen hij naar Berlijn kwam, wilde hij het omzetten.")).toBeTruthy();
    expect(
      queryByText("Binnen korte tijd gingen ze naar een architect en wilden ze een tekening.")
    ).toBeNull();
    expect(scrollToSpy).toHaveBeenCalledWith({ y: 0, animated: false });

    // Tapping Schrijf invokes onOpenWriteForm with the unlinked abëc form
    await fireEvent.press(getByLabelText("Schrijf abëc"));
    expect(onOpenWriteForm).toHaveBeenCalledWith(
      expect.objectContaining({ paradigmId: "par_a1bc_i_past", person: "3sg_m", suraytLat: "abëc" })
    );

    // Tap "abëcno" (0 sentences) -> quiet empty state
    await fireEvent.press(getByLabelText("Kies vorm ik (m.), abëcno"));
    expect(getByText("Nog geen voorbeeldzinnen met abëcno.")).toBeTruthy();

    // Switch tense -> pushes history and shows noteNl
    await fireEvent.press(getByText("Tegenwoordige tijd"));
    expect(mockStopAudio).toHaveBeenCalled();
    expect(getByText("hij wil")).toBeTruthy();
    expect(getByText("Korte opmerking voor testen.")).toBeTruthy();

    // Step back: obac -> abëcno -> abëc -> abici -> parent WordDetailModal
    await fireEvent.press(getByText("Terug naar ik (m.) wilde"));
    expect(getByText("ik (m.) wilde")).toBeTruthy();

    await fireEvent.press(getByText("Terug naar hij wilde"));
    expect(getByText("hij wilde")).toBeTruthy();

    await fireEvent.press(getByText("Terug naar zij wilden"));
    expect(getByText("zij wilden")).toBeTruthy();

    await fireEvent.press(getByText("Terug naar ze wilden"));
    expect(onNavigateBack).toHaveBeenCalledTimes(1);

    scrollToSpy.mockRestore();
  });

  test("shows learner disclaimer, 1-form missing slots ('Volgt nog'), 9-form verbs, and handles empty Serto", async () => {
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

    const { getByText, getAllByText, queryByText, queryByLabelText, rerender } = await render(
      <ParadigmModal
        group={oneFormColor}
        candidateSentences={[]}
        onOpenWriteForm={jest.fn()}
        onClose={jest.fn()}
      />
    );

    expect(getByText(/leerling Surayt/i)).toBeTruthy();
    expect(getAllByText("Volgt nog")).toHaveLength(2);
    expect(getByText("Nog geen voorbeeldzinnen met burtuqoli.")).toBeTruthy();
    // Empty Serto disables Schrijf cleanly without crashing
    expect(queryByLabelText("Schrijf burtuqoli")).toBeNull();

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
      forms: ["1sg_m", "1sg_f", "2sg_m", "2sg_f", "3sg_m", "3sg_f", "1pl", "2pl", "3pl"].map(
        (person, idx) =>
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
        onOpenWriteForm={jest.fn()}
        onClose={jest.fn()}
      />
    );

    expect(getByText("komen")).toBeTruthy();
    expect(getByText("oṯe_8")).toBeTruthy();
    expect(queryByText("Volgt nog")).toBeNull();
  });
});
