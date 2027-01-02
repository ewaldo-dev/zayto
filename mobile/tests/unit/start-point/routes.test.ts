import {
  formatFeedbackScreenName,
  isOnboardingRoute,
} from "../../../src/features/feedback/model/feedbackTypes";

it("feedback knows the notice, and never interrupts it", () => {
  expect(formatFeedbackScreenName("/path-renewed")).toBe("Leerpad vernieuwd");
  expect(isOnboardingRoute("/path-renewed")).toBe(true);
});
