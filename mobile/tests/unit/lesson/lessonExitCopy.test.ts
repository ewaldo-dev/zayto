import { getLessonExitCopy } from "../../../src/features/lesson/model/lessonExitCopy";

test.each([
  ["normal", "Les stoppen?"],
  ["refresh", "Les stoppen?"],
  ["remediation", "Oefening stoppen?"],
  ["speaking", "Oefening stoppen?"],
  ["write", "Oefening stoppen?"],
] as const)("leaving a %s round asks %s", (mode, title) => {
  expect(getLessonExitCopy(mode).exitTitle).toBe(title);
});
