import { render, within } from "@testing-library/react-native";
import type { LessonWithProgress } from "../../../src/core/db/repositories";
import type { LearningNextAction } from "../../../src/engine/learningProgress";
import { DashboardHeroCard } from "../../../src/features/dashboard/components/DashboardHeroCard";

jest.mock("lucide-react-native", () => ({
  ArrowRight: () => null,
  ClipboardCheck: () => null,
  Clock: () => null,
  Lock: () => null,
}));

const LESSON: LessonWithProgress = {
  id: "lesson_10",
  slug: "lesson-10",
  titleNl: "Water, brood en gastvrijheid",
  titleSuraytLat: "Muklo",
  titleSuraytSerto: "ܡܽܘܟ݂ܠܳܐ",
  locationTheme: "Midyat",
  orderIndex: 3,
  coursePart: 2,
  sourceSection: "2.3",
  descriptionNl: "Testles",
  totalWords: 27,
  learnedWords: 20,
  knownFromEarlier: 0,
  masteredWords: 0,
  progressPercent: 74,
  examPassed: false,
  bestExamScore: null,
  needsRemediation: false,
  hasAttemptedExam: false,
  chapterState: "in_progress",
  isResumed: false,
};

const HANDLERS = {
  onOpenLesson: jest.fn(),
  onOpenExam: jest.fn(),
  onOpenReview: jest.fn(),
  onOpenScriptLesson: jest.fn(),
  onOpenLearnPath: jest.fn(),
};

const ACTIONS: [string, LearningNextAction][] = [
  ["lesson", { kind: "lesson", lesson: LESSON, phase: null }],
  [
    "remediate_exam",
    {
      kind: "remediate_exam",
      lesson: LESSON,
      examKey: "chapter_lesson_10",
      secondaryLesson: null,
      lockNoteNl: null,
    },
  ],
  [
    "chapter_exam",
    {
      kind: "chapter_exam",
      lesson: LESSON,
      examKey: "chapter_lesson_10",
      secondaryLesson: null,
      lockNoteNl: null,
    },
  ],
];

test.each(ACTIONS)("%s hero puts Latin left and Serto right", async (_kind, action) => {
  const view = await render(
    <DashboardHeroCard firstRoundNewWords={null} action={action} {...HANDLERS} />
  );
  expect(within(view.getByTestId("hero-script-split-left")).getByText("Muklo")).toBeTruthy();
  expect(within(view.getByTestId("hero-script-split-serto")).getByText(/\u0721/)).toBeTruthy();
});
