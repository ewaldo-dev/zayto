import { act, fireEvent, render, within } from "@testing-library/react-native";
import { AccessibilityInfo, StyleSheet } from "react-native";
import type { LessonWithProgress } from "../../../src/core/db/repositories";
import type { ActiveExamSessionSummary } from "../../../src/core/db/repositories/ExamRepository";
import { LEARNING_PHASES } from "../../../src/engine/learningPathMeta";
import type { LearningNextAction } from "../../../src/engine/learningProgress";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme, withAlpha } from "../../../src/theme/colors";
import { SCRIPT_LESSONS } from "../../../src/features/alphabet/engine/scriptCurriculum";
import { DashboardHeroCard } from "../../../src/features/dashboard/components/DashboardHeroCard";

jest.mock("lucide-react-native", () => ({
  AlertTriangle: () => null,
  ArrowRight: () => {
    const { View } = jest.requireActual("react-native");
    return <View testID="icon-arrow" />;
  },
  Award: () => null,
  ClipboardCheck: () => null,
  Clock: () => null,
  Layers: () => null,
  Lock: () => null,
  RotateCcw: () => null,
}));

jest.mock("../../../src/components/typography/DualScriptText", () => ({
  DualScriptText: () => null,
}));

const LONG_TITLE = "Een ontzettend lange titel die op smalle schermen volledig moet kunnen wrappen";
const LONG_SUBTITLE =
  "Een lange toelichting die vroeger werd afgekapt door numberOfLines en nu volledig zichtbaar is";
const LONG_LOCK_NOTE =
  "Je hebt al twee openstaande toetsen. Haal eerst een toets om verder te gaan.";

function makeLesson(
  orderIndex: number,
  overrides: Partial<LessonWithProgress> = {}
): LessonWithProgress {
  return {
    id: `lesson_${orderIndex}`,
    slug: `lesson-${orderIndex}`,
    titleNl: LONG_TITLE,
    titleSuraytLat: "shlomo",
    titleSuraytSerto: "ܫܠܳܡܳܐ",
    locationTheme: "Midyat",
    orderIndex,
    coursePart: 1,
    sourceSection: `1.${orderIndex}`,
    descriptionNl: "Testles",
    totalWords: 20,
    learnedWords: 7,
    knownFromEarlier: 0,
    masteredWords: 0,
    progressPercent: 35,
    examPassed: false,
    bestExamScore: null,
    needsRemediation: false,
    hasAttemptedExam: false,
    chapterState: "in_progress",
    isResumed: false,
    ...overrides,
  };
}

const SESSION: ActiveExamSessionSummary = {
  examKey: "chapter_lesson_20",
  examType: "chapter",
  currentIndex: 0,
  totalQuestions: 12,
  leaveWarnings: 0,
  startedAt: 0,
  timeLimitSec: 420,
  status: "in_progress",
};

jest.mock("expo-router", () => ({ useIsFocused: () => true }));

const HIDDEN = { includeHiddenElements: true };

function collectProps(node: unknown): Record<string, unknown>[] {
  const { props, children } = node as {
    props: Record<string, unknown>;
    children: unknown[] | null;
  };
  return [
    props,
    ...(children ?? []).flatMap((child) => (typeof child === "string" ? [] : collectProps(child))),
  ];
}

const HANDLERS = {
  onOpenLesson: jest.fn(),
  onOpenExam: jest.fn(),
  onOpenReview: jest.fn(),
  onOpenScriptLesson: jest.fn(),
  onOpenLearnPath: jest.fn(),
};

async function expectFullTexts(action: LearningNextAction, expectedTexts: string[]) {
  const view = await render(
    <DashboardHeroCard firstRoundNewWords={null} action={action} {...HANDLERS} />
  );
  for (const expected of expectedTexts) {
    expect(view.getByText(expected).props.numberOfLines).toBeUndefined();
  }
}

describe("DashboardHeroCard truncation elimination", () => {
  test("renders long running-exam and expired-exam text without numberOfLines", async () => {
    const running: LearningNextAction = {
      kind: "resume_exam",
      session: SESSION,
      remainingSec: 65,
      titleNl: LONG_TITLE,
      subtitleNl: LONG_SUBTITLE,
    };
    await expectFullTexts(running, [
      LONG_TITLE,
      `${LONG_SUBTITLE} (vraag 1 van 12)`,
      "De klok loopt door",
    ]);

    const expired: LearningNextAction = {
      kind: "expired_exam",
      session: SESSION,
      titleNl: LONG_TITLE,
      subtitleNl: LONG_SUBTITLE,
    };
    await expectFullTexts(expired, [
      LONG_TITLE,
      "De tijd is verlopen. Bekijk je uitslag en aandachtspunten.",
      LONG_SUBTITLE,
    ]);
  });

  test("renders long script lesson and script phase exam text without numberOfLines", async () => {
    const scriptLesson: LearningNextAction = {
      kind: "script_lesson",
      lesson: {
        ...SCRIPT_LESSONS[0],
        dashboardTitleNl: LONG_TITLE,
        shortActivityNl: LONG_SUBTITLE,
      },
      completedCount: 0,
      totalCount: 6,
    };
    await expectFullTexts(scriptLesson, [LONG_TITLE, LONG_SUBTITLE]);

    const scriptPhaseExam: LearningNextAction = {
      kind: "script_phase_exam",
      examKey: "phase_script",
      needsRemediation: false,
    };
    await expectFullTexts(scriptPhaseExam, ["Fasetoets 1: Het schrift", "15 van de 20 goed nodig"]);
  });

  test("renders long phase-exam, remediation, and chapter-exam text without numberOfLines", async () => {
    const phase = { ...LEARNING_PHASES[0], title: LONG_TITLE, promise: LONG_SUBTITLE };
    const phaseExam: LearningNextAction = {
      kind: "phase_exam",
      phase,
      examKey: `phase_${phase.id}`,
      needsRemediation: false,
      remediationTargetLessonId: "lesson_20",
      secondaryLesson: makeLesson(20, { titleNl: LONG_LOCK_NOTE }),
    };
    await expectFullTexts(phaseExam, [
      `Fase 2: ${LONG_TITLE}`,
      LONG_SUBTITLE,
      "15 van de 20 goed nodig",
      `Of ga alvast verder met Het lichaam & bewegen`,
    ]);

    const remediate: LearningNextAction = {
      kind: "remediate_exam",
      lesson: makeLesson(20),
      examKey: "chapter_lesson_20",
      secondaryLesson: null,
      lockNoteNl: LONG_LOCK_NOTE,
    };
    await expectFullTexts(remediate, [
      "Het lichaam & bewegen",
      LONG_LOCK_NOTE,
      "Speel je toets weer vrij",
    ]);

    const chapterExam: LearningNextAction = {
      kind: "chapter_exam",
      lesson: makeLesson(20),
      examKey: "chapter_lesson_20",
      secondaryLesson: null,
      lockNoteNl: LONG_LOCK_NOTE,
    };
    await expectFullTexts(chapterExam, [
      "Het lichaam & bewegen",
      "9 van de 12 goed nodig",
      LONG_LOCK_NOTE,
    ]);
  });

  test("renders long lesson and completed text without numberOfLines", async () => {
    const lessonAction: LearningNextAction = {
      kind: "lesson",
      lesson: makeLesson(20),
      phase: LEARNING_PHASES[0],
    };
    await expectFullTexts(lessonAction, ["Het lichaam & bewegen", "7/20 woorden, ± 3 min"]);

    const completed: LearningNextAction = {
      kind: "completed",
      passedChapters: 45,
      skippedChapters: 0,
      resumedChapters: 0,
      totalChapters: 45,
      passedPhases: 9,
      totalPhases: 9,
      refreshLesson: makeLesson(20),
      firstSkippedLesson: null,
    };
    await expectFullTexts(completed, [
      "Alle hoofdstukken gehaald",
      "9/9 fasetoetsen behaald. Houd je Surayt scherp met gespreide herhaling.",
      "Fris Het lichaam & bewegen op",
    ]);
  });

  test("a completed course with skipped chapters shows honest counts and a way back", async () => {
    const completed: Extract<LearningNextAction, { kind: "completed" }> = {
      kind: "completed",
      passedChapters: 31,
      skippedChapters: 13,
      resumedChapters: 1,
      totalChapters: 45,
      passedPhases: 9,
      totalPhases: 9,
      refreshLesson: makeLesson(20),
      firstSkippedLesson: makeLesson(21),
    };
    const view = await render(
      <DashboardHeroCard firstRoundNewWords={null} action={completed} {...HANDLERS} />
    );
    expect(view.getByText(/^31 gehaald, 13 overgeslagen, 1 bezig\./)).toBeTruthy();
    expect(view.queryByText("Alle hoofdstukken gehaald")).toBeNull();
    expect(view.queryByText("31/45")).toBeNull();
    expect(view.getByText("Fris Het lichaam & bewegen op")).toBeTruthy();

    const nonePassed = {
      ...completed,
      passedChapters: 0,
      skippedChapters: 45,
      refreshLesson: null,
    };
    await view.rerender(
      <DashboardHeroCard
        firstRoundNewWords={null}
        action={{ ...nonePassed, firstSkippedLesson: makeLesson(20) }}
        {...HANDLERS}
      />
    );
    await fireEvent.press(view.getByText("Begin met Het lichaam & bewegen"));
    expect(HANDLERS.onOpenLesson).toHaveBeenCalledWith("lesson_20");

    await view.rerender(
      <DashboardHeroCard
        firstRoundNewWords={null}
        action={{ ...nonePassed, firstSkippedLesson: null }}
        {...HANDLERS}
      />
    );
    await fireEvent.press(view.getByText("Naar leerpad"));
    expect(HANDLERS.onOpenLearnPath).toHaveBeenCalledTimes(1);
  });

  test("omits redundant phase pills on script lesson, lesson, remediate, and chapter exam hero cards", async () => {
    const scriptLesson: LearningNextAction = {
      kind: "script_lesson",
      lesson: SCRIPT_LESSONS[0],
      completedCount: 0,
      totalCount: 6,
    };
    const scriptView = await render(
      <DashboardHeroCard firstRoundNewWords={null} action={scriptLesson} {...HANDLERS} />
    );
    expect(scriptView.getByText("LES 1 VAN 6")).toBeTruthy();
    expect(scriptView.queryByText("Fase 1: Het schrift")).toBeNull();
    await scriptView.unmount();

    const lessonAction: LearningNextAction = {
      kind: "lesson",
      lesson: makeLesson(20),
      phase: LEARNING_PHASES[0],
    };
    const lessonView = await render(
      <DashboardHeroCard firstRoundNewWords={null} action={lessonAction} {...HANDLERS} />
    );
    expect(lessonView.getByText("LES 20")).toBeTruthy();
    expect(lessonView.queryByText(/^Fase \d+$/)).toBeNull();
    await lessonView.unmount();

    const remediate: LearningNextAction = {
      kind: "remediate_exam",
      lesson: makeLesson(20),
      examKey: "chapter_lesson_20",
      secondaryLesson: null,
      lockNoteNl: null,
    };
    const remView = await render(
      <DashboardHeroCard firstRoundNewWords={null} action={remediate} {...HANDLERS} />
    );
    expect(remView.getByText("FOUTEN OEFENEN")).toBeTruthy();
    expect(remView.queryByText(/^Fase \d+$/)).toBeNull();
    await remView.unmount();

    const chapterExam: LearningNextAction = {
      kind: "chapter_exam",
      lesson: makeLesson(20),
      examKey: "chapter_lesson_20",
      secondaryLesson: null,
      lockNoteNl: null,
    };
    const examView = await render(
      <DashboardHeroCard firstRoundNewWords={null} action={chapterExam} {...HANDLERS} />
    );
    expect(examView.getByText("HOOFDSTUKTOETS KLAAR")).toBeTruthy();
    expect(examView.queryByText(/^Fase \d+$/)).toBeNull();
  });
});

describe("DashboardHeroCard lesson start states", () => {
  const renderLesson = (
    overrides: Partial<LessonWithProgress>,
    firstRoundNewWords: number | null = null
  ) => {
    const action: LearningNextAction = {
      kind: "lesson",
      lesson: makeLesson(3, { totalWords: 27, ...overrides }),
      phase: LEARNING_PHASES[0],
    };
    return render(
      <DashboardHeroCard firstRoundNewWords={firstRoundNewWords} action={action} {...HANDLERS} />
    );
  };

  test("shows the words known from earlier lessons as a real head start", async () => {
    const view = await renderLesson(
      { learnedWords: 2, knownFromEarlier: 2, progressPercent: 7 },
      4
    );

    expect(view.getByText("LES 3")).toBeTruthy();
    expect(view.getByText("Start les")).toBeTruthy();
    expect(view.getByText("Je kent al 2 van de 27 woorden, ± 3 min")).toBeTruthy();
    expect(view.getByRole("progressbar").props.accessibilityValue).toMatchObject({ now: 7 });
    expect(view.queryByText(/Ronde|Eerste ronde|2\/27 woorden/)).toBeNull();
  });

  test.each([
    [5, "Eerste ronde: 5 woorden, ± 3 min"],
    [1, "Eerste ronde: 1 woord, ± 3 min"],
  ])("shows the exact size of a first round of %i", async (count, line) => {
    const view = await renderLesson({ learnedWords: 0, chapterState: "upcoming" }, count);
    expect(view.getByText(line)).toBeTruthy();
  });

  test("keeps only the duration when the size is unknown", async () => {
    const view = await renderLesson({ learnedWords: 0, chapterState: "upcoming" }, null);
    expect(view.queryByText(/Eerste ronde/)).toBeNull();
    expect(view.getByText("± 3 min")).toBeTruthy();
    expect(view.getByText("Start les")).toBeTruthy();
  });

  test("shows no bar and one line about a new lesson without known words", async () => {
    const view = await renderLesson(
      { learnedWords: 0, progressPercent: 0, chapterState: "upcoming" },
      4
    );

    expect(view.queryByRole("progressbar")).toBeNull();
    expect(view.getByText("Eerste ronde: 4 woorden, ± 3 min")).toBeTruthy();
    expect(view.queryByText(/in deze les|VOLGENDE LES|Ronde \d/)).toBeNull();
  });

  test("shows one count line once the lesson is started, without the round number", async () => {
    const view = await renderLesson({ learnedWords: 6, knownFromEarlier: 2, progressPercent: 22 });

    expect(view.getByText("LES 3")).toBeTruthy();
    expect(view.getByText("Ga verder")).toBeTruthy();
    expect(view.getByText("6/27 woorden, ± 3 min")).toBeTruthy();
    expect(view.queryByText(/GA VERDER|Ronde|van 27 woorden/)).toBeNull();
    expect(view.getByRole("progressbar")).toBeTruthy();
  });

  test("still announces the last round before the exam", async () => {
    const view = await renderLesson({ learnedWords: 24, progressPercent: 89 });

    expect(view.getByText("Laatste ronde voor de toets")).toBeTruthy();
    expect(view.getByText("24/27 woorden, ± 3 min")).toBeTruthy();
  });
});

describe("DashboardHeroCard primary button", () => {
  const exam = {
    lesson: makeLesson(20),
    examKey: "chapter_lesson_20",
    secondaryLesson: null,
    lockNoteNl: null,
  };
  const ACTIONS: LearningNextAction[] = [
    { kind: "resume_exam", session: SESSION, remainingSec: 65, titleNl: "T", subtitleNl: "S" },
    { kind: "expired_exam", session: SESSION, titleNl: "T", subtitleNl: "S" },
    { kind: "script_lesson", lesson: SCRIPT_LESSONS[0], completedCount: 0, totalCount: 6 },
    { kind: "script_phase_exam", examKey: "phase_script", needsRemediation: false },
    {
      kind: "phase_exam",
      phase: LEARNING_PHASES[0],
      examKey: "phase_1",
      needsRemediation: false,
      remediationTargetLessonId: "lesson_20",
      secondaryLesson: null,
    },
    { kind: "remediate_exam", ...exam },
    { kind: "chapter_exam", ...exam },
    { kind: "lesson", lesson: makeLesson(20), phase: LEARNING_PHASES[0] },
    {
      kind: "completed",
      passedChapters: 45,
      skippedChapters: 0,
      resumedChapters: 0,
      totalChapters: 45,
      passedPhases: 9,
      totalPhases: 9,
      refreshLesson: null,
      firstSkippedLesson: null,
    },
  ];

  test.each(ACTIONS.map((action) => [action.kind, action] as const))(
    "%s has one full-width button of at least 48dp",
    async (_kind, action) => {
      const view = await render(
        <DashboardHeroCard firstRoundNewWords={null} action={action} {...HANDLERS} />
      );

      const style = StyleSheet.flatten(view.getByTestId("hero-cta").props.style);
      expect(style).toMatchObject({ width: "100%", minHeight: 48, borderRadius: 12 });
    }
  );
});

describe("DashboardHeroCard button copy", () => {
  test("uses 19pt text and drops the arrow", async () => {
    const view = await render(
      <DashboardHeroCard
        firstRoundNewWords={null}
        action={{ kind: "lesson", lesson: makeLesson(20), phase: LEARNING_PHASES[0] }}
        {...HANDLERS}
      />
    );

    const label = view.getByText("Ga verder");
    expect(StyleSheet.flatten(label.props.style).fontSize).toBe(19);
    expect(view.queryByTestId("icon-arrow", { includeHiddenElements: true })).toBeNull();
  });

  test.each([
    [0, "Start les"],
    [2, "Ga verder"],
  ])(
    "a script lesson after %i done says %s, the number stays in the kicker",
    async (done, label) => {
      const view = await render(
        <DashboardHeroCard
          firstRoundNewWords={null}
          action={{
            kind: "script_lesson",
            lesson: SCRIPT_LESSONS[2],
            completedCount: done,
            totalCount: 6,
          }}
          {...HANDLERS}
        />
      );

      expect(view.getByText("LES 3 VAN 6")).toBeTruthy();
      expect(view.getByText(label)).toBeTruthy();
      // Full ink: muted ink on a tile over the warm lava falls below 4.5:1.
      const sound = view.getByText(SCRIPT_LESSONS[2].previewPairs[0].sound);
      expect(StyleSheet.flatten(sound.props.style).color).toBe(
        buildSuryoyeTheme(useAppStore.getState().themeMode === "dark" ? "dark" : "light").onSolid
      );
    }
  );
});

describe("DashboardHeroCard lava", () => {
  const exam = {
    lesson: makeLesson(20),
    examKey: "chapter_lesson_20",
    secondaryLesson: null,
    lockNoteNl: null,
  };

  test.each([
    [true, { kind: "lesson", lesson: makeLesson(20), phase: LEARNING_PHASES[0] }],
    [true, { kind: "script_lesson", lesson: SCRIPT_LESSONS[0], completedCount: 0, totalCount: 6 }],
    [true, { kind: "chapter_exam", ...exam }],
    [true, { kind: "remediate_exam", ...exam }],
    [true, { kind: "script_phase_exam", examKey: "phase_script", needsRemediation: true }],
    [
      false,
      { kind: "resume_exam", session: SESSION, remainingSec: 65, titleNl: "T", subtitleNl: "S" },
    ],
    [false, { kind: "script_phase_exam", examKey: "phase_script", needsRemediation: false }],
  ] as [boolean, LearningNextAction][])(
    "has lava only on a bordeaux or terracotta card: %s, %j",
    async (moves, action) => {
      const view = await render(
        <DashboardHeroCard firstRoundNewWords={null} action={action} {...HANDLERS} />
      );

      expect(view.queryByTestId("lava", { includeHiddenElements: true }) !== null).toBe(moves);
      // The glass rim needs the lava behind it, so the two always go together.
      // One around the card and one around its button.
      expect(view.queryAllByTestId("glass-rim", { includeHiddenElements: true })).toHaveLength(
        moves ? 2 : 0
      );
    }
  );
});

describe("DashboardHeroCard cutout button", () => {
  const exam = {
    lesson: makeLesson(20),
    examKey: "chapter_lesson_20",
    secondaryLesson: null,
    lockNoteNl: null,
  };
  const theme = () =>
    buildSuryoyeTheme(useAppStore.getState().themeMode === "dark" ? "dark" : "light");
  const lesson: LearningNextAction = {
    kind: "lesson",
    lesson: makeLesson(20),
    phase: LEARNING_PHASES[0],
  };
  const renderCard = (action: LearningNextAction) =>
    render(<DashboardHeroCard firstRoundNewWords={null} action={action} {...HANDLERS} />);

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test.each([
    ["Ga verder", lesson],
    [
      "Start les",
      { kind: "script_lesson", lesson: SCRIPT_LESSONS[0], completedCount: 0, totalCount: 6 },
    ],
    ["Start toets", { kind: "chapter_exam", ...exam }],
    ["Oefen fouten", { kind: "remediate_exam", ...exam }],
    [
      "Fouten oefenen",
      { kind: "script_phase_exam", examKey: "phase_script", needsRemediation: true },
    ],
  ] as [string, LearningNextAction][])(
    "%s is white with see-through letters",
    async (label, action) => {
      const view = await renderCard(action);
      const button = view.getByTestId("hero-cta");
      const cta = StyleSheet.flatten(button.props.style);
      const text = StyleSheet.flatten(view.getByText(label).props.style);

      // The white is drawn by the SVG; a background here would fill the letters again.
      expect(cta).not.toHaveProperty("backgroundColor");
      // Not "transparent": Android can draw that in the default black, over the cut-out letters.
      expect(text.color).toBe(withAlpha(theme().onPrimary, 0.01));
      expect(text.fontSize).toBeGreaterThanOrEqual(19);

      await fireEvent(within(button).getByTestId("cutout", HIDDEN), "layout", {
        nativeEvent: { layout: { width: 280, height: 48, x: 0, y: 0 } },
      });
      const props = [view.toJSON()].flat().flatMap(collectProps);
      const letters = props.find((p) => p.svgText === label);
      const fill = props.find((p) => p.mask !== undefined);

      expect(letters).toMatchObject({ fill: "black", x: 140, textAnchor: "middle" });
      // The white starts where the 1.5dp rim ends: no gap, so the rim is the button's own border.
      expect(fill).toMatchObject({
        fill: theme().onPrimary,
        x: 1.5,
        y: 1.5,
        width: 277,
        height: 45,
        rx: 10.5,
      });
      const rim = within(button).getByTestId("glass-rim", HIDDEN);
      expect(StyleSheet.flatten(rim.props.style).borderRadius).toBe(12);
    }
  );

  test("the other cards keep their solid button", async () => {
    const view = await renderCard({
      kind: "script_phase_exam",
      examKey: "phase_script",
      needsRemediation: false,
    });
    const cta = StyleSheet.flatten(view.getByTestId("hero-cta").props.style);

    expect(cta.backgroundColor).toBe(theme().onSaffron);
  });

  test("reduce transparency brings back the solid button with inked text", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceTransparencyEnabled").mockResolvedValue(true);
    const view = await renderCard(lesson);

    const cta = StyleSheet.flatten(view.getByTestId("hero-cta").props.style);
    expect(cta.backgroundColor).toBe(theme().onPrimary);
    expect(StyleSheet.flatten(view.getByText("Ga verder").props.style).color).toBe(
      theme().heroLavaDeep
    );
  });

  test("a failed transparency check keeps the see-through letters", async () => {
    jest
      .spyOn(AccessibilityInfo, "isReduceTransparencyEnabled")
      .mockRejectedValue(new Error("unsupported"));
    const view = await renderCard(lesson);

    const cta = StyleSheet.flatten(view.getByTestId("hero-cta").props.style);
    expect(cta).not.toHaveProperty("backgroundColor");
    expect(view.getByTestId("cutout", HIDDEN)).toBeTruthy();
  });

  test("the screen in view lets the hero lava move", async () => {
    const view = await renderCard({ kind: "chapter_exam", ...exam });
    const moving = [view.toJSON()]
      .flat()
      .flatMap(collectProps)
      .filter((p) => p.renderToHardwareTextureAndroid === true);

    expect(moving).toHaveLength(2);
  });
});

describe("DashboardHeroCard resume_exam expiry forwarding", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  test("forwards onExamExpired to ResumeExamHeroCard when the countdown reaches zero", async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(10_000));
    const onExamExpired = jest.fn();

    const action: LearningNextAction = {
      kind: "resume_exam",
      session: { ...SESSION, startedAt: 9_000, timeLimitSec: 2 },
      remainingSec: 1,
      titleNl: "Hoofdstuktoets",
      subtitleNl: "Les 1",
    };

    const view = await render(
      <DashboardHeroCard
        firstRoundNewWords={null}
        action={action}
        {...HANDLERS}
        onExamExpired={onExamExpired}
      />
    );

    await act(async () => {
      jest.advanceTimersByTime(1_000);
    });
    expect(onExamExpired).toHaveBeenCalledTimes(1);
    await view.unmount();
  });
});
