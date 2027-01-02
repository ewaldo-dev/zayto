import React from "react";
import { render } from "@testing-library/react-native";
import { ParadigmQuestionStage } from "../../../src/features/paradigms/components/ParadigmQuestionStage";
import {
  buildParadigmRecognitionOptions,
  formatParadigmWrongFeedbackNl,
} from "../../../src/features/paradigms/model/paradigmLessonBuilder";
import { formatParadigmFormDetailNl } from "../../../src/features/paradigms/model/paradigmModel";
import { useSuryoyeTheme } from "../../../src/theme/colors";

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    playPronunciation: jest.fn(),
    togglePronunciation: jest.fn(),
    subscribe: () => () => {},
    getPlaybackState: () => ({ activeItemId: null, status: "idle", errorItemId: null }),
  },
}));

const makeForm = (person: string, suraytLat: string, translationNl: string): any => ({
  paradigmId: "par_work",
  person,
  suraytLat,
  suraytSerto: "ܥܰܘܕܝ",
  translationNl,
  orderIndex: 1,
  wordId: null,
  audioUrl: null,
  audioAltUrl: null,
});
const plural = makeForm("3pl", "cawdi", "zij werken");
const feminine = makeForm("1sg_f", "cawdono", "ik (v.) werk");
const entry: any = { paradigm: { id: "par_work", kind: "verb" }, forms: [feminine, plural] };

const Stage = ({ step }: { step: any }) => (
  <ParadigmQuestionStage
    entry={entry}
    step={step}
    feedback={null}
    scriptMode="both"
    isKeyboardVisible={false}
    theme={useSuryoyeTheme()}
    onSubmitAnswer={jest.fn()}
  />
);

describe("number and gender in paradigm questions", () => {
  test.each([
    ["1sg", "enkelvoud"],
    ["1sg_m", "mannelijk, enkelvoud"],
    ["3sg_f", "vrouwelijk, enkelvoud"],
    ["3pl", "meervoud"],
    ["m", "mannelijk, enkelvoud"],
    ["f", "vrouwelijk, enkelvoud"],
    ["sg", "enkelvoud"],
    ["pl", "meervoud"],
    ["unknown", undefined],
  ])("writes %s out in full", (person, expected) => {
    expect(formatParadigmFormDetailNl(person)).toBe(expected);
  });

  test.each(["serto_tile_build", "latin_type"])("shows it under the %s prompt", async (type) => {
    const base = { stepKey: type, questionType: type, options: [], extraDistractorTiles: [] };
    const view = await render(<Stage step={{ ...base, targetForm: plural }} />);
    expect(view.getByText("zij werken")).toBeTruthy();
    expect(view.getByText("meervoud")).toBeTruthy();

    await view.rerender(<Stage step={{ ...base, stepKey: "f", targetForm: feminine }} />);
    expect(view.getByText("ik werk")).toBeTruthy();
    expect(view.getByText("vrouwelijk, enkelvoud")).toBeTruthy();
  });

  test("shows it under every answer option", async () => {
    const options = buildParadigmRecognitionOptions(plural, entry.forms, []);
    const step = { stepKey: "q", questionType: "surayt_to_nl", options, targetForm: plural };
    const view = await render(<Stage step={step} />);
    expect(view.getByText("meervoud")).toBeTruthy();
    expect(view.getByText("vrouwelijk, enkelvoud")).toBeTruthy();
  });

  test("keeps abbreviations out of the feedback", () => {
    expect(formatParadigmWrongFeedbackNl("wrong_person", plural, feminine, null, "present")).toBe(
      "Dat is ik, vrouwelijk (cawdono). Gevraagd: zij, meervoud (cawdi)."
    );
    expect(formatParadigmWrongFeedbackNl("wrong_person", plural, feminine, "past", "present")).toBe(
      "Dat is ik werk (vrouwelijk, enkelvoud, verleden tijd). " +
        "Gevraagd: zij werken (meervoud, tegenwoordige tijd)."
    );
  });
});
