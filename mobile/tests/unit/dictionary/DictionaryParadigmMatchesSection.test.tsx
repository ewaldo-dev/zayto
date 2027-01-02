import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import {
  DictionaryParadigmMatchesSection,
  PARADIGM_FOOTER_LIMIT,
} from "../../../src/features/dictionary/components/DictionaryParadigmMatchesSection";
import type { ParadigmSearchMatch } from "../../../src/features/paradigms/model/paradigmSearch";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
}));

function makeMatch(idx: number): ParadigmSearchMatch {
  const id = `par_${idx}`;
  return {
    group: {
      id,
      initialParadigmId: id,
      paradigms: [
        {
          paradigm: {
            id,
            kind: "fixed",
            nameNl: `rijtje ${idx}`,
            root: null,
            stem: null,
            tense: null,
            noteNl: null,
            orderIndex: idx,
          },
          forms: [
            {
              paradigmId: id,
              person: "1sg",
              suraytLat: `form${idx}`,
              suraytSerto: "ܦܳܗܰܡ",
              translationNl: `betekenis ${idx}`,
              origin: "source",
              wordId: null,
              orderIndex: 1,
              audioUrl: null,
              audioAltUrl: null,
            },
          ],
        },
      ],
    },
    matchedParadigmId: id,
    matchedForm: {
      paradigmId: id,
      person: "1sg",
      suraytLat: `form${idx}`,
      suraytSerto: "ܦܳܗܰܡ",
      translationNl: `betekenis ${idx}`,
      origin: "source",
      wordId: null,
      orderIndex: 1,
      audioUrl: null,
      audioAltUrl: null,
    },
    score: 100 - idx,
  };
}

describe("DictionaryParadigmMatchesSection", () => {
  test("caps visible matches at 15, expands on press, and resets expansion when query changes", async () => {
    const matches = Array.from({ length: 18 }, (_, i) => makeMatch(i + 1));
    const onSelect = jest.fn();
    const theme = buildSuryoyeTheme("light");

    const { getByText, queryByText, rerender } = await render(
      <DictionaryParadigmMatchesSection
        query="form"
        matches={matches}
        theme={theme}
        onSelectMatch={onSelect}
      />
    );

    expect(PARADIGM_FOOTER_LIMIT).toBe(15);
    expect(getByText("rijtje 1")).toBeTruthy();
    expect(queryByText("rijtje 16")).toBeNull();
    expect(getByText("Toon alle 18 rijtjes")).toBeTruthy();

    await fireEvent.press(getByText("Toon alle 18 rijtjes"));
    expect(getByText("rijtje 18")).toBeTruthy();

    await fireEvent.press(getByText("rijtje 18"));
    expect(onSelect).toHaveBeenCalledWith(matches[17]);

    // Changing query resets expanded state back to collapsed
    await rerender(
      <DictionaryParadigmMatchesSection
        query="form1"
        matches={matches}
        theme={theme}
        onSelectMatch={onSelect}
      />
    );
    expect(queryByText("rijtje 18")).toBeNull();
    expect(getByText("Toon alle 18 rijtjes")).toBeTruthy();
  });

  test("does not duplicate paradigm nameNl when matchedForm is null", async () => {
    const theme = buildSuryoyeTheme("light");
    const adjMatch: ParadigmSearchMatch = {
      group: {
        id: "par_adj_groot",
        initialParadigmId: "par_adj_groot",
        paradigms: [
          {
            paradigm: {
              id: "par_adj_groot",
              kind: "adjective",
              nameNl: "groot",
              root: null,
              stem: null,
              tense: null,
              noteNl: null,
              orderIndex: 1,
            },
            forms: [],
          },
        ],
      },
      matchedParadigmId: "par_adj_groot",
      matchedForm: null,
      score: 95,
    };

    const { getAllByText, getByText } = await render(
      <DictionaryParadigmMatchesSection
        query="groot"
        matches={[adjMatch]}
        theme={theme}
        onSelectMatch={jest.fn()}
      />
    );

    expect(getAllByText("groot")).toHaveLength(1);
    expect(getByText("Bijvoeglijk naamwoord")).toBeTruthy();
  });
});
