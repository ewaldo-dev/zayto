import { fireEvent, render } from "@testing-library/react-native";
import { ParadigmFeedbackDock } from "../../../src/features/paradigms/components/ParadigmFeedbackDock";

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
const entry: any = {
  paradigm: { id: "par_work", kind: "verb", root: "cwd", stem: "I", tense: "present" },
  forms: [feminine, plural],
};

describe("ParadigmFeedbackDock", () => {
  const onNext = jest.fn();
  const open = (feedback: object, targetForm = plural) =>
    render(
      <ParadigmFeedbackDock
        entry={entry}
        question={{ targetForm } as any}
        feedback={{ matchedOtherForm: null, matchedOtherTense: null, ...feedback } as any}
        scriptMode="latin_only"
        onNext={onNext}
      />
    );

  test("an almost exact answer shows the official spelling once", async () => {
    const pull = makeForm("3sg_m", "grëšše", "hij trok");
    const view = await open({ isCorrect: true, verdict: "almost" }, pull);
    expect(view.getByText("Bijna exact!")).toBeTruthy();
    expect(view.getAllByText(/grëšše/)).toHaveLength(1);
    expect(view.getByText("Officiële spelling: grëšše")).toBeTruthy();
  });

  test("an exact answer has no remark", async () => {
    const view = await open({ isCorrect: true, verdict: "exact" });
    expect(view.queryByText(/Bijna|Officiële/)).toBeNull();
  });

  test("another person is named in full, and the asked form shows once", async () => {
    const view = await open({
      isCorrect: false,
      verdict: "wrong_person",
      matchedOtherForm: feminine,
    });
    expect(
      view.getByText(/^Dat is ik, vrouwelijk \(cawdono\)\. Gevraagd: zij, meervoud\./)
    ).toBeTruthy();
    expect(view.getAllByText(/cawdi/)).toHaveLength(1);
    await fireEvent.press(view.getByText("Volgende"));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  test("another tense is named, for the given and the asked form", async () => {
    const view = await open({
      isCorrect: false,
      verdict: "wrong_person",
      matchedOtherForm: feminine,
      matchedOtherTense: "past",
    });
    expect(
      view.getByText(
        "Dat is ik werk (vrouwelijk, enkelvoud, verleden tijd). " +
          "Gevraagd: zij werken (meervoud, tegenwoordige tijd)."
      )
    ).toBeTruthy();
  });

  test("a wrong spelling still gets the rule of the form", async () => {
    const view = await open({ isCorrect: false, verdict: "wrong_spelling" });
    expect(view.getByText(/^Let op het einde/)).toBeTruthy();
  });
});
