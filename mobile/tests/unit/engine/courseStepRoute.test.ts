import type { LearningNextAction } from "../../../src/engine/learningProgressModel";
import { describeCourseStep } from "../../../src/engine/courseStepRoute";
import { SCRIPT_LESSONS } from "../../../src/features/alphabet/engine/scriptCurriculum";
import { SCRIPT_ROUNDS } from "../../../src/features/alphabet/engine/scriptRounds";

jest.mock("../../../src/core/db/repositories", () => ({}));

const lesson = { id: "lesson_01" };
const step = (value: unknown) => describeCourseStep(value as LearningNextAction);
const lessonHref = (params: object) => ({ pathname: "/lesson/[id]", params });
const examHref = (key: string) => ({ pathname: "/exam/[key]", params: { key } });

test.each([
  [{ kind: "lesson", lesson }, "Verder met woorden", lessonHref({ id: "lesson_01" })],
  [
    { kind: "chapter_exam", lesson, examKey: "chapter_lesson_01" },
    "Naar hoofdstuktoets",
    examHref("chapter_lesson_01"),
  ],
  [
    { kind: "remediate_exam", lesson, examKey: "chapter_lesson_01" },
    "Oefen je fouten",
    lessonHref({ id: "lesson_01", mode: "remediation", examKey: "chapter_lesson_01" }),
  ],
  [
    { kind: "script_phase_exam", examKey: "phase_script" },
    "Naar de schrifttoets",
    "/alphabet/exam",
  ],
  [
    { kind: "phase_exam", examKey: "phase_101", needsRemediation: false },
    "Naar de fasetoets",
    examHref("phase_101"),
  ],
  [
    {
      kind: "phase_exam",
      examKey: "phase_101",
      needsRemediation: true,
      remediationTargetLessonId: "x",
    },
    "Oefen je fouten",
    lessonHref({ id: "x", mode: "remediation", examKey: "phase_101" }),
  ],
  [{ kind: "resume_exam", session: { examKey: "phase_script" } }, "Verder leren", "/alphabet/exam"],
  [{ kind: "completed" }, "Verder leren", "/(tabs)/learn"],
  [
    { kind: "script_lesson", lesson: SCRIPT_LESSONS[0], round: SCRIPT_ROUNDS[1] },
    "Leer 2 nieuwe letters",
    { pathname: "/alphabet/lesson/[id]", params: { id: "script_01_letters_a", round: "2" } },
  ],
])("%j", (action, labelNl, href) => {
  expect(step(action)).toEqual({ labelNl, href });
});
