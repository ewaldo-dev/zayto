import { SpeakingItemRecord } from "../../../src/core/db/repositories";
import { WordRow } from "../../../src/db/schema";
import { buildLessonSteps, buildWordSpeakingCatchUpSteps } from "../../../src/engine/lessonSession";
import {
  extractWordPhoneticTipNl,
  resolveSpeakingOutcomeXp,
  selectCatchUpCandidates,
  selectSpeakingTargets,
} from "../../../src/engine/speakingEngine";

function makeWord(id: string, suraytLat: string, hasAudio = true): WordRow {
  return {
    id,
    lessonId: "l1",
    sourceSection: "1.1",
    suraytLat,
    suraytLatSearch: suraytLat.toLowerCase(),
    suraytSerto: "ܫܠܳܡܳܐ",
    suraytSertoUnvocalized: "ܫܠܡܐ",
    rootRadicals: null,
    partOfSpeech: "noun",
    gender: null,
    pluralLat: null,
    pluralSerto: null,
    translationNl: `vertaling ${id}`,
    translationEn: `en ${id}`,
    translationDe: `de ${id}`,
    audioUrl: hasAudio ? `https://textbook.surayt.com/files/${id}.mp3` : null,
    audioAltUrl: null,
    audioVerified: hasAudio ? 1 : 0,
    audioLocal: null,
    cefrLevel: "A1",
    category: "alledaags",
    priorityTier: 2,
  };
}

function makeRecord(overrides: Partial<SpeakingItemRecord>): SpeakingItemRecord {
  return {
    status: "unspoken",
    attempts: 0,
    confidentCount: 0,
    pinned: false,
    deferred: false,
    lastPracticedAt: null,
    ...overrides,
  };
}

describe("speakingEngine & word lesson integration", () => {
  test("resolves honest XP values for confident, needs_practice, and deferred", () => {
    expect(resolveSpeakingOutcomeXp("confident")).toBe(5);
    expect(resolveSpeakingOutcomeXp("needs_practice")).toBe(3);
    expect(resolveSpeakingOutcomeXp("deferred")).toBe(0);
  });

  test("extracts warm Dutch phonetic tips automatically for words with distinctive Surayt sounds", () => {
    expect(extractWordPhoneticTipNl("ḥabibo")).toContain("keel");
    expect(extractWordPhoneticTipNl("qamo")).toContain("dieper");
    expect(extractWordPhoneticTipNl("camo")).toContain("ayn");
    expect(extractWordPhoneticTipNl("babo")).toBeNull();
  });

  test("selectSpeakingTargets and selectCatchUpCandidates rank pinned, weak, and deferred first", () => {
    const ids = ["w1", "w2", "w3", "w4"];
    const states: Record<string, SpeakingItemRecord> = {
      w1: makeRecord({ status: "confident", lastPracticedAt: 100 }),
      w2: makeRecord({ status: "needs_practice", lastPracticedAt: 200 }),
      w3: makeRecord({ status: "unspoken", deferred: true }),
      w4: makeRecord({ status: "confident", pinned: true, lastPracticedAt: 300 }),
    };

    const focus = selectSpeakingTargets({
      candidates: ids,
      getId: (id) => id,
      mode: "focus",
      states,
      maxFocusCount: 2,
    });
    expect(Array.from(focus)).toEqual(["w4", "w2"]);

    const catchUp = selectCatchUpCandidates({
      candidates: ids,
      getId: (id) => id,
      states,
      maxCount: 3,
    });
    expect(catchUp).toEqual(["w3", "w4", "w2"]);
  });

  test("buildLessonSteps respects silent, focus, and all speaking modes and attaches silent options", () => {
    const batch = [
      makeWord("w1", "shlomo"),
      makeWord("w2", "ḥabibo"),
      makeWord("w3", "qamo"),
      makeWord("w4", "babo"),
    ];
    const pool = [...batch, makeWord("w5", "emo"), makeWord("w6", "aḥuno")];

    const silentSteps = buildLessonSteps(batch, pool, [], { mode: "silent", states: {} });
    expect(silentSteps.filter((s) => s.type === "speak_shadow")).toHaveLength(0);

    const focusSteps = buildLessonSteps(batch, pool, [], {
      mode: "focus",
      states: {
        w1: makeRecord({ status: "confident", lastPracticedAt: 100 }),
        w2: makeRecord({ status: "unspoken", pinned: true }),
      },
    });
    const focusSpeak = focusSteps.filter((s) => s.type === "speak_shadow");
    expect(focusSpeak).toHaveLength(2);
    expect("word" in focusSpeak[0] ? focusSpeak[0].word.id : "").toBe("w2");
    expect(focusSpeak[0].options.length).toBeGreaterThanOrEqual(2);
    expect(focusSpeak[0].options.some((o) => o.isCorrect)).toBe(true);

    const allSteps = buildLessonSteps(batch, pool, [], { mode: "all", states: {} });
    expect(allSteps.filter((s) => s.type === "speak_shadow")).toHaveLength(4);

    const catchUpSteps = buildWordSpeakingCatchUpSteps(batch.slice(0, 2), pool);
    expect(catchUpSteps).toHaveLength(2);
    expect(catchUpSteps[0].options.some((o) => o.isCorrect)).toBe(true);
  });
});
