import type { LearningStartPoint } from "../../../src/engine/startPointModel";
import {
  buildStartPointOptions,
  describeStartPoint,
} from "../../../src/features/start-point/model/startPointOptions";
import { useRenewedPath } from "../../helpers/renewedPath";

beforeEach(() => useRenewedPath());
afterEach(() => jest.restoreAllMocks());

const point = (phase: number, advice = phase): LearningStartPoint => ({
  phase,
  advice,
  origin: phase === advice ? "transition" : "chosen",
  noticePending: true,
});

describe("the choices", () => {
  it("shows one choice when the advice is the start of a part, with both names", () => {
    expect(buildStartPointOptions(point(103))).toEqual([
      { phase: 101, titleNl: "Deel 1: Eerste gesprekken", subtitleNl: "Vanaf hoofdstuk 1" },
      {
        phase: 103,
        titleNl: "Deel 2: Dagelijks leven",
        subtitleNl: "Ons advies: vanaf hoofdstuk 5",
      },
      { phase: 104, titleNl: "Deel 3: Vertellen", subtitleNl: "Vanaf hoofdstuk 7" },
    ]);
  });

  it("adds the advice halfway a part in path order, with the name of that part", () => {
    const options = buildStartPointOptions(point(104, 102));
    expect(options.map((option) => option.phase)).toEqual([101, 102, 103, 104]);
    expect(options[1]).toEqual({
      phase: 102,
      titleNl: "Deel 1: Eerste gesprekken",
      subtitleNl: "Ons advies: vanaf hoofdstuk 3",
    });
  });
});

it.each([
  ["the advice", point(103), "Ons advies op basis van je voortgang."],
  ["the advice at chapter 1", point(101), "Woorden die je al kent, tellen mee."],
  ["a later choice", point(104, 103), "Door jou gekozen. Alles hiervoor blijft open."],
  ["an earlier choice", point(101, 103), "Door jou gekozen. Woorden die je al kent, tellen mee."],
])("explains %s", (_name, startPoint, reasonNl) => {
  expect(describeStartPoint(startPoint).reasonNl).toBe(reasonNl);
});

it("names the part and the chapter where the learner starts", () => {
  expect(describeStartPoint(point(102))).toMatchObject({
    partNl: "Deel 1: Eerste gesprekken",
    chapterNl: "Vanaf hoofdstuk 3",
    settingsNl: "Deel 1: Eerste gesprekken, vanaf hoofdstuk 3",
  });
});
