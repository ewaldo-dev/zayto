import React, { useState } from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import {
  resolveSentenceBuildDirection,
  SentenceWordBuilder,
} from "../../../src/components/exercises/SentenceWordBuilder";
import { SentenceRow } from "../../../src/db/schema";
import {
  buildSentenceBuildExercise,
  evaluateSentenceBuildAnswer,
  SentenceBuildChip,
} from "../../../src/engine/sentenceBuildBuilder";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("lucide-react-native", () => ({
  Delete: () => null,
  MoveLeft: () => null,
  MoveRight: () => null,
  Volume2: () => null,
}));

jest.mock("expo-haptics", () => ({
  selectionAsync: jest.fn(),
}));

const ZAY84_SENTENCE: SentenceRow = {
  id: "s_u03_017bd60f28",
  lessonId: "lesson_03_slomo",
  sourceSection: "1.3",
  suraytLat: "Tawdi, ṭawwe na.",
  suraytSerto: "ܬܰܘܕܝ، ܛܰܘܘܶܐ ܢܰܐ.",
  suraytSertoUnvocalized: "ܬܘܕܝ، ܛܘܘܐ ܢܐ.",
  translationNl: "Dank je wel, het gaat goed met ons.",
  translationEn: "Thank you, we are well.",
  translationDe: "Danke, es geht uns gut.",
  category: "alledaags",
  audioUrl: "s_u03_017bd60f28.mp3",
  audioAltUrl: null,
  audioVerified: 1,
  audioLocal: null,
  wordTokensJson: "[]",
  sentenceKind: "dialogue",
  audioBytes: null,
  buildChunksJson: JSON.stringify([
    { serto: "ܬܰܘܕܝ", latin: "tawdi" },
    { serto: "ܛܰܘܘܶܐ", latin: "ṭawwe" },
    { serto: "ܢܰܐ", latin: "na" },
  ]),
  sourceOrder: 1,
};

const AFREM_SENTENCE: SentenceRow = {
  ...ZAY84_SENTENCE,
  id: "s_u03_6268d3545f",
  lessonId: "lesson_03b_voorstellen",
  suraytLat: "Šlomo, ono ëšmi Afrem yo.",
  suraytSerto: "ܫܠܳܡܐ، ܐܳܢܐ ܐܷܫܡܝ ܐܰܦܪܶܡ ܝܐ.",
  suraytSertoUnvocalized: "ܫܠܡܐ، ܐܢܐ ܐܫܡܝ ܐܦܪܡ ܝܐ.",
  translationNl: "Goedendag, mijn naam is Afrem.",
  buildChunksJson: JSON.stringify([
    { serto: "ܫܠܳܡܐ", latin: "šlomo" },
    { serto: "ܐܳܢܐ", latin: "ono" },
    { serto: "ܐܷܫܡܝ", latin: "ëšmi" },
    { serto: "ܐܰܦܪܶܡ", latin: "Afrem" },
    { serto: "ܝܐ", latin: "yo" },
  ]),
};

describe("SentenceWordBuilder", () => {
  beforeEach(() => {
    useAppStore.setState({ scriptMode: "dual" });
  });

  describe("resolveSentenceBuildDirection", () => {
    test("returns RTL config for dual and serto_only modes", () => {
      expect(resolveSentenceBuildDirection("dual")).toEqual({
        isRtl: true,
        emptyPlaceholderNl: "Tik de blokken aan (rechts naar links)",
      });
      expect(resolveSentenceBuildDirection("serto_only")).toEqual({
        isRtl: true,
        emptyPlaceholderNl: "Tik de blokken aan (rechts naar links)",
      });
    });

    test("returns LTR config for latin_only mode", () => {
      expect(resolveSentenceBuildDirection("latin_only")).toEqual({
        isRtl: false,
        emptyPlaceholderNl: "Tik de blokken aan (links naar rechts)",
      });
    });
  });

  test("dual mode renders RTL assembly box and placeholder in explicit row", async () => {
    useAppStore.setState({ scriptMode: "dual" });
    const payload = buildSentenceBuildExercise(ZAY84_SENTENCE, [], 0)!;

    const { getByTestId, getByText } = await render(
      <SentenceWordBuilder
        sentence={ZAY84_SENTENCE}
        payload={payload}
        picked={[]}
        disabled={false}
        onPlayHintAudio={jest.fn()}
        onPickChip={jest.fn()}
        onRemoveChip={jest.fn()}
        onBackspace={jest.fn()}
      />
    );

    expect(getByText("Tik de blokken aan (rechts naar links)")).toBeTruthy();
    expect(StyleSheet.flatten(getByTestId("sentence-assembly-box").props.style).flexDirection).toBe(
      "row-reverse"
    );
    expect(
      StyleSheet.flatten(getByTestId("sentence-placeholder-row").props.style).flexDirection
    ).toBe("row");
  });

  test("serto_only mode renders RTL assembly containers and hides Latin", async () => {
    useAppStore.setState({ scriptMode: "serto_only" });
    const payload = buildSentenceBuildExercise(ZAY84_SENTENCE, [], 0)!;

    const { getByTestId, getByText, queryByText } = await render(
      <SentenceWordBuilder
        sentence={ZAY84_SENTENCE}
        payload={payload}
        picked={[payload.targetChunks[0]]}
        disabled={false}
        onPlayHintAudio={jest.fn()}
        onPickChip={jest.fn()}
        onRemoveChip={jest.fn()}
        onBackspace={jest.fn()}
      />
    );

    expect(queryByText("tawdi")).toBeNull();
    expect(StyleSheet.flatten(getByTestId("sentence-assembly-box").props.style).flexDirection).toBe(
      "row-reverse"
    );
    expect(
      StyleSheet.flatten(getByTestId("sentence-assembly-chips").props.style).flexDirection
    ).toBe("row-reverse");
    expect(getByText("1 / 3")).toBeTruthy();
  });

  test("latin_only mode renders LTR assembly box and LTR placeholder", async () => {
    useAppStore.setState({ scriptMode: "latin_only" });
    const payload = buildSentenceBuildExercise(ZAY84_SENTENCE, [], 0)!;

    const { getByTestId, getByText } = await render(
      <SentenceWordBuilder
        sentence={ZAY84_SENTENCE}
        payload={payload}
        picked={[]}
        disabled={false}
        onPlayHintAudio={jest.fn()}
        onPickChip={jest.fn()}
        onRemoveChip={jest.fn()}
        onBackspace={jest.fn()}
      />
    );

    expect(getByText("Tik de blokken aan (links naar rechts)")).toBeTruthy();
    expect(StyleSheet.flatten(getByTestId("sentence-assembly-box").props.style).flexDirection).toBe(
      "row"
    );
  });

  test("regression ZAY-84: picking tawdi -> ṭawwe -> na in dual mode renders row-reverse and evaluates true", async () => {
    useAppStore.setState({ scriptMode: "dual" });
    const payload = buildSentenceBuildExercise(ZAY84_SENTENCE, [], 0)!;
    const [tawdi, tawwe, na] = payload.targetChunks;
    let latestPicked: SentenceBuildChip[] = [];

    const Harness: React.FC = () => {
      const [picked, setPicked] = useState<SentenceBuildChip[]>([]);
      latestPicked = picked;
      return (
        <SentenceWordBuilder
          sentence={ZAY84_SENTENCE}
          payload={payload}
          picked={picked}
          disabled={false}
          onPlayHintAudio={jest.fn()}
          onPickChip={(chip) => setPicked((prev) => [...prev, chip])}
          onRemoveChip={(chipId) => setPicked((prev) => prev.filter((c) => c.id !== chipId))}
          onBackspace={() => setPicked((prev) => prev.slice(0, -1))}
        />
      );
    };

    const { getByTestId, getByText } = await render(<Harness />);

    await fireEvent.press(getByTestId(`sentence-bank-chip-${tawdi.id}`));
    await fireEvent.press(getByTestId(`sentence-bank-chip-${tawwe.id}`));
    await fireEvent.press(getByTestId(`sentence-bank-chip-${na.id}`));

    expect(getByText("3 / 3")).toBeTruthy();
    expect(
      StyleSheet.flatten(getByTestId("sentence-assembly-chips").props.style).flexDirection
    ).toBe("row-reverse");
    expect(latestPicked.map((c) => c.latin)).toEqual(["tawdi", "ṭawwe", "na"]);
    expect(evaluateSentenceBuildAnswer(latestPicked, payload)).toBe(true);

    // Backspace removes the last picked chip (na)
    await fireEvent.press(getByTestId("sentence-backspace-btn"));
    expect(getByText("2 / 3")).toBeTruthy();
    expect(latestPicked.map((c) => c.latin)).toEqual(["tawdi", "ṭawwe"]);

    // Clear and pick in reversed order (na -> ṭawwe -> tawdi) -> must fail evaluation
    await fireEvent.press(getByTestId("sentence-backspace-btn"));
    await fireEvent.press(getByTestId("sentence-backspace-btn"));
    await fireEvent.press(getByTestId(`sentence-bank-chip-${na.id}`));
    await fireEvent.press(getByTestId(`sentence-bank-chip-${tawwe.id}`));
    await fireEvent.press(getByTestId(`sentence-bank-chip-${tawdi.id}`));
    expect(evaluateSentenceBuildAnswer(latestPicked, payload)).toBe(false);
  });

  test("regression REACT-NATIVE-Z (s_u03_6268d3545f): backspace stays mounted in metaRow without jumping", async () => {
    useAppStore.setState({ scriptMode: "dual" });
    const payload = buildSentenceBuildExercise(AFREM_SENTENCE, [], 0)!;
    const [slomo, ono, esmi, afrem, yo] = payload.targetChunks;
    let latestPicked: SentenceBuildChip[] = [];

    const Harness: React.FC<{ disabled?: boolean }> = ({ disabled = false }) => {
      const [picked, setPicked] = useState<SentenceBuildChip[]>([]);
      latestPicked = picked;
      return (
        <SentenceWordBuilder
          sentence={AFREM_SENTENCE}
          payload={payload}
          picked={picked}
          disabled={disabled}
          onPlayHintAudio={jest.fn()}
          onPickChip={(chip) => setPicked((prev) => [...prev, chip])}
          onRemoveChip={(chipId) => setPicked((prev) => prev.filter((c) => c.id !== chipId))}
          onBackspace={() => setPicked((prev) => prev.slice(0, -1))}
        />
      );
    };

    const view = await render(<Harness />);
    const metaRowStyle = StyleSheet.flatten(view.getByTestId("sentence-meta-row").props.style);
    expect(metaRowStyle.minHeight).toBe(36);
    expect(metaRowStyle.justifyContent).toBe("space-between");

    // Empty state: backspace stays mounted in DOM with opacity 0 and disabled
    const initialBackspace = view.getByTestId("sentence-backspace-btn", {
      includeHiddenElements: true,
    });
    expect(initialBackspace.props.accessibilityState?.disabled).toBe(true);
    expect(StyleSheet.flatten(initialBackspace.props.style).opacity).toBe(0);

    // Pick all 5 words in RTL logical order
    await fireEvent.press(view.getByTestId(`sentence-bank-chip-${slomo.id}`));
    await fireEvent.press(view.getByTestId(`sentence-bank-chip-${ono.id}`));
    await fireEvent.press(view.getByTestId(`sentence-bank-chip-${esmi.id}`));
    await fireEvent.press(view.getByTestId(`sentence-bank-chip-${afrem.id}`));
    await fireEvent.press(view.getByTestId(`sentence-bank-chip-${yo.id}`));

    expect(view.getByText("5 / 5")).toBeTruthy();
    expect(
      StyleSheet.flatten(view.getByTestId("sentence-assembly-chips").props.style).flexDirection
    ).toBe("row-reverse");
    const activeBackspace = view.getByTestId("sentence-backspace-btn");
    expect(activeBackspace.props.accessibilityState?.disabled).toBe(false);
    expect(StyleSheet.flatten(activeBackspace.props.style).opacity).toBe(1);
    expect(evaluateSentenceBuildAnswer(latestPicked, payload)).toBe(true);

    // Backspace removes the last chip (yo)
    await fireEvent.press(activeBackspace);
    expect(latestPicked.map((c) => c.latin)).toEqual(["šlomo", "ono", "ëšmi", "Afrem"]);

    // After submit (disabled=true), backspace remains mounted with opacity 0
    await view.rerender(<Harness disabled />);
    const submittedBackspace = view.getByTestId("sentence-backspace-btn", {
      includeHiddenElements: true,
    });
    expect(submittedBackspace.props.accessibilityState?.disabled).toBe(true);
    expect(StyleSheet.flatten(submittedBackspace.props.style).opacity).toBe(0);
  });
});
