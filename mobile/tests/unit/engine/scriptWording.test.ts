import {
  getScriptWording,
  type ScriptWording,
  toMidSentenceScriptNl,
} from "../../../src/engine/scriptWording";
import { resolveSessionMeta } from "../../../src/engine/learningProgressModel";
import {
  buildScriptExamResultCopyNl,
  buildScriptRepeatCopyNl,
  buildScriptRouteCopyNl,
} from "../../../src/features/alphabet/model/scriptExamEntryModel";
import { resolveScriptPhaseSummary } from "../../../src/features/alphabet/engine/scriptCurriculum";
import { buildPhaseExamActiveCardModel } from "../../../src/features/learning-path/components/activePathCardModel";
import { buildScriptAnchorStatusNl } from "../../../src/features/learning-path/engine/learnPathLayoutModel";
import { useBesidePath } from "../../helpers/besidePath";
import { makeExamResult } from "./learningProgressFixtures";

jest.mock("../../../src/core/db/repositories", () => ({}));
afterEach(() => jest.restoreAllMocks());

const passedEarly = resolveScriptPhaseSummary({}, false, makeExamResult("phase_script"));
const result = {
  mode: "phase" as const,
  passed: true,
  isRepeat: false,
  reasonNl: undefined,
  lessonsDoneBefore: 0,
  lessonsTotal: 6,
  hasTickedSection: false,
  areAllLessonsDone: false,
};

/** Every text a learner can read about the script exam from the pure models. */
function collectTexts(): string {
  const wording: ScriptWording = getScriptWording();
  return JSON.stringify([
    wording,
    wording.describePassNl("het schrift"),
    resolveSessionMeta({ examKey: "phase_script" } as never, []),
    buildScriptExamResultCopyNl(result),
    buildScriptExamResultCopyNl({ ...result, isRepeat: true }),
    buildScriptExamResultCopyNl({ ...result, passed: false }),
    buildScriptExamResultCopyNl({ ...result, passed: false, isRepeat: true }),
    buildScriptExamResultCopyNl({ ...result, passed: false, mode: "placement" }),
    buildScriptRepeatCopyNl(passedEarly, "normal"),
    buildScriptRouteCopyNl(2, 6),
    buildScriptAnchorStatusNl(passedEarly, 0, 30),
    ...[true, false].map((needsRemediation) =>
      buildPhaseExamActiveCardModel({
        displayPhaseNum: 1,
        phaseTitle: "Het schrift",
        needsRemediation,
        isScriptPhase: true,
      })
    ),
  ]);
}

test("beside the conversations no text names a phase or a part that the script does not have", () => {
  useBesidePath();
  const texts = collectTexts();
  expect(texts).not.toMatch(/fasetoets/i);
  expect(texts).not.toMatch(/Fase 1|Deel 2|Ontgrendel/i);
  expect(texts.replaceAll("Deel 1: Eerste gesprekken", "")).not.toContain("Deel 1");
  expect(buildScriptExamResultCopyNl(result).titleNl).toBe("Schrifttoets gehaald");
  expect(buildScriptExamResultCopyNl({ ...result, isRepeat: true }).subtitleNl).toBe(
    "Je hebt de schrifttoets opnieuw gehaald."
  );
  expect(buildScriptRepeatCopyNl(passedEarly, "normal").outcomesNl[2]).toBe(
    "Niet gehaald: je hoofdstukken blijven open en je fouten komen terug in de herhaling"
  );
});

test("the current path keeps its texts", () => {
  expect(getScriptWording()).toMatchObject({
    examTitleNl: "Fasetoets 1: Het schrift",
    chaptersStayOpenNl: "Deel 2 blijft open",
    afterPassCtaNl: "Start met Deel 2",
    proveScriptNl: "Bewijs je schriftbeheersing op 4 pijlers en ontgrendel Deel 2.",
    examCardSubtitleNl: "20 vragen, 4 pijlers → Ontgrendel Deel 2",
  });
  expect(getScriptWording().describePassNl("het schrift")).toBe(
    "Deel 2 gaat open en je slaat het schrift over"
  );
  expect(buildScriptRepeatCopyNl(passedEarly, "normal").outcomesNl[2]).toBe(
    "Niet gehaald: Deel 2 blijft open en je fouten komen terug in de herhaling"
  );
  expect(resolveSessionMeta({ examKey: "phase_script" } as never, [])).toEqual({
    titleNl: "Fasetoets 1: Het schrift",
    subtitleNl: "Fase 1",
  });
  expect(toMidSentenceScriptNl("Deel 2 blijft open")).toBe("Deel 2 blijft open");
});

test("the lock of a chapter names the script exam, and is gone where the script locks nothing", () => {
  expect(getScriptWording().chapterLockNl).toBe(
    "Haal eerst Fasetoets 1 (Het schrift) om Deel 2 vrij te spelen."
  );
  useBesidePath();
  expect(getScriptWording().chapterLockNl).toBeNull();
});
