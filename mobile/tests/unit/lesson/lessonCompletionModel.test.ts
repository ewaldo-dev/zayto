import {
  buildLessonExamRoute,
  buildLessonRefreshRoute,
  buildLessonRemediationRoute,
  LessonCompletionSnapshot,
  offersMissedWordsPractice,
  resolveLessonCompletionState,
  resolveLessonSessionMode,
} from "../../../src/features/lesson/model/lessonCompletionModel";

function makeSnapshot(overrides: Partial<LessonCompletionSnapshot> = {}): LessonCompletionSnapshot {
  return {
    lessonId: "lesson_03_slomo",
    lessonTitleNl: "Hallo & bedankt",
    roundNumber: 5,
    totalRounds: 5,
    totalWords: 20,
    learnedWords: 20,
    examPassed: false,
    needsRemediation: false,
    isLocked: false,
    lockMessageNl: null,
    activeExamSession: null,
    ...overrides,
  };
}

describe("lessonCompletionModel", () => {
  test.each([
    ["normal", "next_round", true],
    ["normal", "start_exam", true],
    ["normal", "go_to_learn_path", true],
    ["refresh", "repeat_refresh", true],
    ["normal", "start_remediation", false],
    ["normal", "resume_exam", false],
    ["normal", "view_expired_exam", false],
    ["remediation", "return_to_exam", false],
    ["speaking", "go_back", false],
    ["write", "repeat_write", false],
  ] as const)("%s with %s offers the mistakes: %s", (mode, kind, isOffered) => {
    expect(offersMissedWordsPractice(mode, kind)).toBe(isOffered);
  });

  test("resolves session mode strictly", () => {
    expect(resolveLessonSessionMode(undefined, undefined)).toBe("normal");
    expect(resolveLessonSessionMode("refresh", undefined)).toBe("refresh");
    expect(resolveLessonSessionMode("write", undefined)).toBe("write");
    expect(resolveLessonSessionMode("speaking", undefined)).toBe("speaking");
    expect(resolveLessonSessionMode("remediation", "chapter_lesson_03_slomo")).toBe("remediation");
    expect(resolveLessonSessionMode("remediation", undefined)).toBe("normal");
  });

  test("builds typed Href objects for dynamic lesson and exam routes without manual encoding", () => {
    expect(buildLessonExamRoute("chapter_a b/c")).toEqual({
      pathname: "/exam/[key]",
      params: { key: "chapter_a b/c" },
    });
    expect(buildLessonRemediationRoute("lesson 1", "chapter_lesson 1")).toEqual({
      pathname: "/lesson/[id]",
      params: { id: "lesson 1", mode: "remediation", examKey: "chapter_lesson 1" },
    });
    expect(buildLessonRefreshRoute("lesson/1")).toEqual({
      pathname: "/lesson/[id]",
      params: { id: "lesson/1", mode: "refresh" },
    });
  });

  test("returns next_round when unlearned words remain in normal mode", () => {
    const res = resolveLessonCompletionState({
      mode: "normal",
      snapshot: makeSnapshot({ learnedWords: 16, totalWords: 20, roundNumber: 4, totalRounds: 5 }),
    });

    expect(res.titleNl).toBe("Ronde voltooid!");
    expect(res.subtitleNl).toBe("Hallo & bedankt (ronde 4 van 5)");
    expect(res.showStats).toBe(true);
    expect(res.primaryAction).toEqual({
      kind: "next_round",
      labelNl: "Volgende ronde",
      tone: "primary",
    });
    expect(res.secondaryAction?.kind).toBe("go_to_learn_path");
  });

  test("returns refresher subtitle when pure refresher ends with unlearned words remaining", () => {
    const res = resolveLessonCompletionState({
      mode: "normal",
      snapshot: makeSnapshot({ learnedWords: 19, totalWords: 20 }),
      isPureRefresherRound: true,
    });

    expect(res.titleNl).toBe("Opfrisronde voltooid!");
    expect(res.subtitleNl).toBe("Hallo & bedankt (opfrissen)");
    expect(res.primaryAction.kind).toBe("next_round");
  });

  test("returns start_exam when all words are learned and exam is not passed", () => {
    const res = resolveLessonCompletionState({
      mode: "normal",
      snapshot: makeSnapshot({ learnedWords: 20, totalWords: 20 }),
    });

    expect(res.titleNl).toBe("Alle woorden geleerd!");
    expect(res.primaryAction).toEqual({
      kind: "start_exam",
      labelNl: "Start hoofdstuktoets",
      targetRoute: { pathname: "/exam/[key]", params: { key: "chapter_lesson_03_slomo" } },
      tone: "olive",
    });
    expect(res.secondaryAction?.kind).toBe("go_to_learn_path");
  });

  test("handles small chapters with fewer words than batch size", () => {
    const res = resolveLessonCompletionState({
      mode: "normal",
      snapshot: makeSnapshot({ learnedWords: 2, totalWords: 2, roundNumber: 1, totalRounds: 1 }),
    });

    expect(res.primaryAction.kind).toBe("start_exam");
  });

  test("returns go_to_learn_path without duplicate secondary button when exam is passed", () => {
    const res = resolveLessonCompletionState({
      mode: "normal",
      snapshot: makeSnapshot({ examPassed: true, learnedWords: 20, totalWords: 20 }),
    });

    expect(res.titleNl).toBe("Hoofdstuk al behaald!");
    expect(res.primaryAction).toEqual({
      kind: "go_to_learn_path",
      labelNl: "Terug naar leerpad",
      targetRoute: "/(tabs)/learn",
      tone: "olive",
    });
    expect(res.secondaryAction).toBeNull();
  });

  test("prioritizes examPassed over needsRemediation and unlearned content additions", () => {
    const res = resolveLessonCompletionState({
      mode: "normal",
      snapshot: makeSnapshot({
        examPassed: true,
        needsRemediation: true,
        learnedWords: 20,
        totalWords: 22,
      }),
    });

    expect(res.primaryAction.kind).toBe("go_to_learn_path");
    expect(res.secondaryAction).toBeNull();
  });

  test("routes directly to remediation when exam failed and remediation is required", () => {
    const res = resolveLessonCompletionState({
      mode: "normal",
      snapshot: makeSnapshot({ needsRemediation: true }),
    });

    expect(res.primaryAction).toEqual({
      kind: "start_remediation",
      labelNl: "Oefen mijn fouten",
      targetRoute: {
        pathname: "/lesson/[id]",
        params: {
          id: "lesson_03_slomo",
          mode: "remediation",
          examKey: "chapter_lesson_03_slomo",
        },
      },
      tone: "primary",
    });
    expect(res.secondaryAction?.kind).toBe("go_to_learn_path");
  });

  test("routes to remediation or exam instead of next_round when a word lapsed after an exam attempt", () => {
    const remediationRes = resolveLessonCompletionState({
      mode: "normal",
      snapshot: makeSnapshot({
        learnedWords: 23,
        totalWords: 24,
        needsRemediation: true,
        hasAttemptedExam: true,
      }),
    });
    expect(remediationRes.primaryAction.kind).toBe("start_remediation");

    const retryExamRes = resolveLessonCompletionState({
      mode: "normal",
      snapshot: makeSnapshot({
        learnedWords: 23,
        totalWords: 24,
        needsRemediation: false,
        hasAttemptedExam: true,
      }),
    });
    expect(retryExamRes.primaryAction.kind).toBe("start_exam");
  });

  test("prioritizes live and expired active exam sessions over all other states", () => {
    const live = resolveLessonCompletionState({
      mode: "normal",
      snapshot: makeSnapshot({
        examPassed: true,
        activeExamSession: { examKey: "chapter_lesson_03_slomo", remainingSec: 120 },
      }),
    });
    expect(live.primaryAction).toEqual({
      kind: "resume_exam",
      labelNl: "Hervat hoofdstuktoets",
      targetRoute: { pathname: "/exam/[key]", params: { key: "chapter_lesson_03_slomo" } },
      tone: "saffron",
    });

    const expired = resolveLessonCompletionState({
      mode: "normal",
      snapshot: makeSnapshot({
        needsRemediation: true,
        activeExamSession: { examKey: "chapter_lesson_03_slomo", remainingSec: 0 },
      }),
    });
    expect(expired.primaryAction).toEqual({
      kind: "view_expired_exam",
      labelNl: "Bekijk toetsuitslag",
      targetRoute: { pathname: "/exam/[key]", params: { key: "chapter_lesson_03_slomo" } },
      tone: "primary",
    });
  });

  test("falls back safely to learn path when chapter is locked, empty, or missing", () => {
    const locked = resolveLessonCompletionState({
      mode: "normal",
      snapshot: makeSnapshot({
        isLocked: true,
        lockMessageNl: "Je hebt al 2 openstaande toetsen.",
      }),
    });
    expect(locked.primaryAction.kind).toBe("go_to_learn_path");
    expect(locked.subtitleNl).toBe("Je hebt al 2 openstaande toetsen.");
    expect(locked.secondaryAction).toBeNull();

    const empty = resolveLessonCompletionState({
      mode: "normal",
      snapshot: makeSnapshot({ totalWords: 0, learnedWords: 0 }),
    });
    expect(empty.primaryAction.kind).toBe("go_to_learn_path");
    expect(empty.secondaryAction).toBeNull();

    const missing = resolveLessonCompletionState({
      mode: "normal",
      snapshot: null,
      fallbackTitleNl: "Onbekend",
    });
    expect(missing.primaryAction.kind).toBe("go_to_learn_path");
    expect(missing.secondaryAction).toBeNull();
  });

  test("hides stats and offers refresh secondary action on entry shortcut", () => {
    const ready = resolveLessonCompletionState({
      mode: "normal",
      snapshot: makeSnapshot(),
      isEntryShortcut: true,
    });
    expect(ready.showStats).toBe(false);
    expect(ready.titleNl).toBe("Alle woorden al geleerd");
    expect(ready.primaryAction.kind).toBe("start_exam");
    expect(ready.secondaryAction).toEqual({
      kind: "start_refresh",
      labelNl: "Snel opfrissen",
      targetRoute: { pathname: "/lesson/[id]", params: { id: "lesson_03_slomo", mode: "refresh" } },
    });

    const passed = resolveLessonCompletionState({
      mode: "normal",
      snapshot: makeSnapshot({ examPassed: true }),
      isEntryShortcut: true,
    });
    expect(passed.showStats).toBe(false);
    expect(passed.primaryAction.kind).toBe("go_to_learn_path");
    expect(passed.secondaryAction?.kind).toBe("start_refresh");

    const active = resolveLessonCompletionState({
      mode: "normal",
      snapshot: makeSnapshot({
        activeExamSession: { examKey: "chapter_lesson_03_slomo", remainingSec: 45 },
      }),
      isEntryShortcut: true,
    });
    expect(active.secondaryAction?.kind).toBe("go_to_learn_path");
  });

  test("preserves dedicated behavior for opt-in modes", () => {
    const speaking = resolveLessonCompletionState({ mode: "speaking", snapshot: null });
    expect(speaking.primaryAction.labelNl).toBe("Klaar");
    expect(speaking.secondaryAction).toBeNull();
    expect(speaking.titleNl).toBe("Uitspraak bijgewerkt!");
    expect(
      resolveLessonCompletionState({ mode: "speaking", snapshot: null, isNothingSpoken: true })
    ).toMatchObject({
      titleNl: "Bewaard voor later",
      subtitleNl: "Je woorden staan klaar voor een volgende keer.",
    });

    const remediation = resolveLessonCompletionState({
      mode: "remediation",
      snapshot: null,
      examKey: "chapter_lesson_03_slomo",
    });
    expect(remediation.primaryAction.labelNl).toBe("Terug naar toets");
    expect(remediation.primaryAction.targetRoute).toEqual({
      pathname: "/exam/[key]",
      params: { key: "chapter_lesson_03_slomo" },
    });

    const refresh = resolveLessonCompletionState({
      mode: "refresh",
      snapshot: makeSnapshot(),
      fallbackTitleNl: "Hallo & bedankt",
    });
    expect(refresh.primaryAction.kind).toBe("repeat_refresh");
    expect(refresh.primaryAction.labelNl).toBe("Nog een keer opfrissen");

    const write = resolveLessonCompletionState({
      mode: "write",
      snapshot: makeSnapshot(),
      fallbackTitleNl: "Hallo & bedankt",
    });
    expect(write.primaryAction.kind).toBe("repeat_write");
    expect(write.primaryAction.labelNl).toBe("Nog een keer schrijven");
  });

  test("contains no middle dots or em dashes in generated Dutch copy", () => {
    const cases = [
      resolveLessonCompletionState({ mode: "normal", snapshot: makeSnapshot() }),
      resolveLessonCompletionState({
        mode: "normal",
        snapshot: makeSnapshot({ learnedWords: 8 }),
      }),
      resolveLessonCompletionState({
        mode: "normal",
        snapshot: makeSnapshot({ examPassed: true }),
      }),
      resolveLessonCompletionState({
        mode: "normal",
        snapshot: makeSnapshot({ needsRemediation: true }),
      }),
      resolveLessonCompletionState({ mode: "refresh", snapshot: makeSnapshot() }),
      resolveLessonCompletionState({ mode: "write", snapshot: makeSnapshot() }),
      resolveLessonCompletionState({ mode: "speaking", snapshot: null }),
    ];

    for (const c of cases) {
      const texts = [c.titleNl, c.subtitleNl, c.primaryAction.labelNl, c.secondaryAction?.labelNl]
        .filter(Boolean)
        .join(" ");
      expect(texts).not.toMatch(/[\u00B7\u2014]/);
    }
  });
});

describe("letters whose turn it is after a word round", () => {
  const letterStep = { labelNl: "Leer 3 nieuwe letters", href: "/letters" as never };
  const resolve = (overrides: Partial<LessonCompletionSnapshot>, isEntryShortcut = false) =>
    resolveLessonCompletionState({
      mode: "normal",
      snapshot: makeSnapshot({ letterStep, ...overrides }),
      isEntryShortcut,
    });

  test("letters are the main step, another word round and the path stay open", () => {
    expect(resolve({ learnedWords: 8, totalWords: 20 })).toMatchObject({
      titleNl: "Ronde voltooid!",
      primaryAction: { kind: "learn_letters", labelNl: "Leer 3 nieuwe letters" },
      secondaryAction: { kind: "next_round", labelNl: "Nog een ronde woorden" },
      offersPathExit: true,
    });
  });

  test("before the chapter exam the exam stays one tap away", () => {
    expect(resolve({ learnedWords: 20, totalWords: 20 })).toMatchObject({
      primaryAction: { kind: "learn_letters" },
      secondaryAction: {
        kind: "start_exam",
        labelNl: "Start hoofdstuktoets",
        targetRoute: { pathname: "/exam/[key]" },
      },
    });
  });

  test("they never replace practising mistakes, a running exam, or a passed chapter", () => {
    const kindOf = (overrides: Partial<LessonCompletionSnapshot>) =>
      resolve(overrides).primaryAction.kind;
    expect(kindOf({ needsRemediation: true })).toBe("start_remediation");
    expect(kindOf({ activeExamSession: { examKey: "chapter_x", remainingSec: 9 } })).toBe(
      "resume_exam"
    );
    expect(kindOf({ examPassed: true })).toBe("go_to_learn_path");
    expect(resolve({ learnedWords: 20, totalWords: 20 }, true).primaryAction.kind).toBe(
      "start_exam"
    );
  });

  test("no button for mistakes beside them, so three choices at most", () => {
    expect(offersMissedWordsPractice("normal", "learn_letters")).toBe(false);
  });
});
