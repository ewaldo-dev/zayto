import { readdirSync, readFileSync } from "fs";
import { join } from "path";

const srcDir = join(__dirname, "../../../src");
/** The only screens that may celebrate: every one of them comes after the work is done. */
const RESULT_SCREENS = [
  "components/shell/LevelUpView.tsx",
  "features/alphabet/ScriptExamScreen.tsx",
  "features/alphabet/components/AlphabetPracticeSummary.tsx",
  "features/alphabet/components/ScriptLessonSummaryView.tsx",
  "features/alphabet/components/ScriptRoundSummaryView.tsx",
  "features/chapter-story/components/StoryCompletionView.tsx",
  "features/exam/components/ExamReportView.tsx",
  "features/lesson/components/LessonSummaryView.tsx",
  "features/paradigms/components/ParadigmSummaryView.tsx",
  "features/review/components/ReviewSummaryView.tsx",
];

test("the olive appears on result screens only, never beside a question", () => {
  const users = readdirSync(srcDir, { recursive: true, encoding: "utf8" })
    .map((file) => file.replace(/\\/g, "/"))
    .filter((file) => /\.tsx?$/.test(file) && !file.startsWith("components/suryoye-ui/"))
    .filter((file) =>
      /\b(OliveCelebration|LevelUpEmblem)\b/.test(readFileSync(join(srcDir, file), "utf8"))
    );
  expect(users.sort()).toEqual(RESULT_SCREENS);
});
