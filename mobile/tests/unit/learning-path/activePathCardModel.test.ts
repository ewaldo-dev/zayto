import {
  buildChapterActiveCardModel,
  buildPhaseExamActiveCardModel,
  buildScriptLessonActiveCardModel,
} from "../../../src/features/learning-path/components/activePathCardModel";
import { findIllegalTitleCaps } from "../../helpers/dutchTitleCase";
import { getLearningPath } from "../../../src/engine/learningPathMeta";

const LEARNING_PHASES = getLearningPath().phases;

describe("activePathCardModel", () => {
  it("separates task type and chapter number into kicker so chapter exam title never gets a prefix", () => {
    const model = buildChapterActiveCardModel({
      orderIndex: 13,
      shortTitle: "Afspreken & dagindeling",
      titleSuraytSerto: "ܥܺܐܕ݂ܶܐ",
      titleSuraytLat: "ide",
      learnedWords: 16,
      totalWords: 16,
      progressPercent: 100,
      roundMeta: { totalRounds: 4, completedRounds: 4, currentRound: 4 },
      isReadyForExam: true,
      isNeedsRemediation: false,
    });

    expect(model.tone).toBe("primary");
    expect(model.kickerNl).toBe("HOOFDSTUK 13: TOETS");
    expect(model.titleNl).toBe("Afspreken & dagindeling");
    expect(model.subtitleNl).toBe("12 vragen, bewijs je beheersing");
    expect(model.metaNl).toBeUndefined();
    expect(model.progressPercent).toBeUndefined();
    expect(model.accessibilityActionNl).toBe("Start toets");
  });

  it("builds terracotta remediation card with chapter number in kicker", () => {
    const model = buildChapterActiveCardModel({
      orderIndex: 18,
      shortTitle: "Kalender & seizoenen",
      titleSuraytSerto: "ܡܰܝ̈ܶܐ",
      titleSuraytLat: "maye",
      learnedWords: 16,
      totalWords: 16,
      progressPercent: 100,
      roundMeta: { totalRounds: 4, completedRounds: 4, currentRound: 4 },
      isReadyForExam: true,
      isNeedsRemediation: true,
    });

    expect(model.tone).toBe("terracotta");
    expect(model.kickerNl).toBe("HOOFDSTUK 18: FOUTEN OEFENEN");
    expect(model.titleNl).toBe("Kalender & seizoenen");
    expect(model.subtitleNl).toBe("5 fouten oefenen voor herkansing");
    expect(model.accessibilityActionNl).toBe("Oefen fouten");
  });

  it("omits duplicate chapter-number kicker on regular in-progress lessons", () => {
    const model = buildChapterActiveCardModel({
      orderIndex: 1,
      shortTitle: "Hallo & bedankt",
      titleSuraytSerto: "ܐܳܠܰܦܒܶܝܬ ܐ (ܐܬܹ)",
      titleSuraytLat: "Olafbet I",
      learnedWords: 8,
      totalWords: 17,
      progressPercent: 47,
      roundMeta: { totalRounds: 5, completedRounds: 2, currentRound: 3 },
      isReadyForExam: false,
      isNeedsRemediation: false,
    });

    expect(model.tone).toBe("primary");
    expect(model.kickerNl).toBeUndefined();
    expect(model.titleNl).toBe("Hallo & bedankt");
    expect(model.sertoText).toBe("ܐܳܠܰܦܒܶܝܬ ܐ");
    expect(model.latinSubtitleNl).toBe("(Olafbet I)");
    expect(model.metaNl).toBe("Ronde 3/5 (8/17)");
    expect(model.progressPercent).toBe(47);
    expect(model.accessibilityActionNl).toBe("Ga verder met les");
  });

  it("uses Small-Area Laatste ronde copy on the final round of a multi-round chapter", () => {
    const model = buildChapterActiveCardModel({
      orderIndex: 1,
      shortTitle: "Hallo & bedankt",
      titleSuraytSerto: "ܫܠܳܡܳܐ",
      titleSuraytLat: "shlomo",
      learnedWords: 12,
      totalWords: 16,
      progressPercent: 75,
      roundMeta: { totalRounds: 4, completedRounds: 3, currentRound: 4 },
      isReadyForExam: false,
      isNeedsRemediation: false,
    });

    expect(model.metaNl).toBe("Laatste ronde (12/16)");
  });

  it("keeps upcoming lesson card minimal with no kicker or progress line", () => {
    const model = buildChapterActiveCardModel({
      orderIndex: 2,
      shortTitle: "Ouders, oom & opa",
      titleSuraytSerto: "ܫܠܳܡܳܐ",
      titleSuraytLat: "shlomo",
      learnedWords: 0,
      totalWords: 12,
      progressPercent: 0,
      roundMeta: { totalRounds: 3, completedRounds: 0, currentRound: 1 },
      isReadyForExam: false,
      isNeedsRemediation: false,
    });

    expect(model.kickerNl).toBeUndefined();
    expect(model.metaNl).toBeUndefined();
    expect(model.progressPercent).toBeUndefined();
    expect(model.accessibilityActionNl).toBe("Start les");
  });

  it("shows words known from earlier lessons on a card that still says Start les", () => {
    const model = buildChapterActiveCardModel({
      orderIndex: 3,
      shortTitle: "Water, brood & gastvrijheid",
      titleSuraytSerto: "ܡܘܟܠܐ",
      titleSuraytLat: "muklo",
      learnedWords: 2,
      totalWords: 27,
      progressPercent: 7,
      roundMeta: { totalRounds: 7, completedRounds: 0, currentRound: 1 },
      headStartNl: "Je kent al 2 van de 27 woorden",
      isReadyForExam: false,
      isNeedsRemediation: false,
    });

    expect(model.metaNl).toBe("Je kent al 2 van de 27 woorden");
    expect(model.progressPercent).toBe(7);
    expect(model.accessibilityActionNl).toBe("Start les");
  });

  it("builds phase exam cards cleanly for regular and script phases", () => {
    const regular = buildPhaseExamActiveCardModel({
      displayPhaseNum: 5,
      phaseTitle: LEARNING_PHASES[3].title,
      needsRemediation: false,
    });
    expect(regular.tone).toBe("saffron");
    expect(regular.kickerNl).toBe("FASETOETS 5");
    expect(regular.titleNl).toBe("Lichaam, bellen & school");
    expect(regular.accessibilityActionNl).toBe("Start fasetoets");

    const scriptRemediation = buildPhaseExamActiveCardModel({
      displayPhaseNum: 1,
      phaseTitle: "Het schrift",
      needsRemediation: true,
      isScriptPhase: true,
    });
    expect(scriptRemediation.tone).toBe("terracotta");
    expect(scriptRemediation.kickerNl).toBe("FASETOETS 1: FOUTEN OEFENEN");
    expect(scriptRemediation.titleNl).toBe("Het schrift");
    expect(scriptRemediation.accessibilityActionNl).toBe("Oefen fouten");
  });

  it("omits duplicate S-number kicker on script lessons", () => {
    const model = buildScriptLessonActiveCardModel({
      order: 2,
      dashboardTitleNl: "Zow'e klinkers",
      roundMetaNl: "5 klinkers, herken en lees",
      sertoPreview: "ܰ ܶ ܺ ܳ ܽ",
    });

    expect(model.kickerNl).toBeUndefined();
    expect(model.titleNl).toBe("Zow'e klinkers");
    expect(model.sertoText).toBe("ܰ ܶ ܺ ܳ ܽ");
    expect(model.accessibilityActionNl).toBe("Start schriftles S2");
  });

  it("enforces Dutch sentence case across all phase titles", () => {
    for (const { title } of LEARNING_PHASES) {
      expect({ title, illegalCaps: findIllegalTitleCaps(title) }).toEqual({
        title,
        illegalCaps: [],
      });
    }
  });
});
