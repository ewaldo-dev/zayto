import { SentenceRow, WordRow } from "../../../src/db/schema";
import { planAnchorGuidedBatch } from "../../../src/engine/anchorBatchPlanner";
import { buildLengthMatchedDialogueOptions } from "../../../src/engine/dialogueSelector";
import { buildOptionsForWord } from "../../../src/engine/lessonRoundBuilder";
import { pickPhonologicalDistractors } from "../../../src/engine/suraytLinguistics";
import { buildExamOptions } from "../../../src/features/exam/engine/examQuestionBuilder";

/** Options are shuffled, so every rule is checked over several draws. */
const DRAWS = 40;

function word(id: string, translationNl: string): WordRow {
  return { id, suraytLat: id, translationNl, partOfSpeech: "noun" } as WordRow;
}

function sentence(id: string, translationNl: string): SentenceRow {
  return {
    id,
    suraytLat: `${id} aa bb`,
    translationNl,
    audioUrl: `${id}.mp3`,
    wordTokensJson: JSON.stringify([id, "aa", "bb"]),
    sentenceKind: "conversation",
    buildChunksJson: null,
  } as SentenceRow;
}

const bocu = word("bocu", "alstublieft (verzoek)");
const fqud = word("fqud", "alstublieft (aanreiken, ev.)");
const colliding = [bocu, fqud, word("graag1", "graag"), word("graag2", "graag!")];
const wordPool = [...colliding, word("brood", "brood"), word("melk", "melk")];

function collisionsIn(ids: string[]): string[] {
  return [
    ["bocu", "fqud"],
    ["graag1", "graag2"],
  ]
    .filter((pair) => pair.every((id) => ids.includes(id)))
    .map((pair) => pair.join("+"));
}

describe("word option builders never offer two readings of one answer", () => {
  it.each(["nl", "surayt"] as const)("lesson options in %s direction", (mode) => {
    for (let i = 0; i < DRAWS; i += 1) {
      const ids = buildOptionsForWord(bocu, wordPool, mode).map((o) => o.wordId!);
      expect(ids).toHaveLength(4);
      expect(collisionsIn(ids)).toEqual([]);
    }
  });

  it("phonological listening distractors", () => {
    for (let i = 0; i < DRAWS; i += 1) {
      const ids = pickPhonologicalDistractors(bocu, wordPool, 3).map((w) => w.id);
      expect(ids).toHaveLength(3);
      expect(collisionsIn(["bocu", ...ids])).toEqual([]);
    }
  });

  it.each([false, true])("exam options (phonological: %s)", (phonological) => {
    for (let i = 0; i < DRAWS; i += 1) {
      const options = buildExamOptions(bocu, wordPool, phonological, new Set(), 1);
      expect(options).toHaveLength(4);
      expect(collisionsIn(options.map((o) => o.wordId!))).toEqual([]);
    }
  });

  it("shows fewer exam options instead of refilling with a colliding word", () => {
    const options = buildExamOptions(
      bocu,
      [bocu, fqud, word("brood", "brood")],
      false,
      new Set(),
      1
    );
    expect(options.map((o) => o.wordId).sort()).toEqual(["bocu", "brood"]);
  });

  it("never refills exam options with a duplicate suraytLat in the fallback loop", () => {
    const targetWord = word("w1", "brood");
    const homonym = { ...word("w2", "melk"), suraytLat: "w1" };
    const options = buildExamOptions(
      targetWord,
      [targetWord, homonym, word("w3", "water")],
      false,
      new Set(),
      1
    );
    expect(options.map((o) => o.wordId).sort()).toEqual(["w1", "w3"]);
  });
});

const target = sentence("target", "Alstublieft. Nog iets anders?");
const nearTarget = sentence("near", "Alstublieft, nog iets?");
const others = [
  sentence("s1", "Goede morgen allemaal vrienden."),
  sentence("s2", "Wat kost het brood?"),
];

describe("sentence option builders never offer two readings of one answer", () => {
  it("dialogue options skip a near-identical sentence", () => {
    const pool = [target, nearTarget, ...others, sentence("s3", "Ik ga naar huis.")];
    for (let i = 0; i < DRAWS; i += 1) {
      const ids = buildLengthMatchedDialogueOptions(target, pool).map((o) => o.wordId);
      expect(ids).toHaveLength(4);
      expect(ids).not.toContain("near");
    }
  });

  it("plans no anchor when the near-identical sentence was needed as third distractor", () => {
    const plan = planAnchorGuidedBatch({
      unlearned: [{ word: word("w1", "brood"), orderIndex: 1 }],
      learned: [],
      priorKnownWordIds: [],
      dialogueSentences: [target, nearTarget, ...others],
      sentenceWordLinks: { target: [{ tokenNorm: "aa", wordId: "w1", isCore: true }] },
      sentencePracticeStates: {},
    });
    expect(plan.anchorSentenceId).toBeNull();
  });
});
