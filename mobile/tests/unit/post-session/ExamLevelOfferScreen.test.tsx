import { BackHandler } from "react-native";
import { act, fireEvent, render, renderHook } from "@testing-library/react-native";
import ExamLevelOfferScreen from "../../../src/features/post-session/ExamLevelOfferScreen";
import { useFirstLessonResultProgress } from "../../../src/features/post-session/hooks/useFirstLessonProgress";
import { useAppStore } from "../../../src/store/useAppStore";

const mockRouter = { back: jest.fn(), canGoBack: jest.fn(() => true), replace: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
}));

const mockUpdate = jest.fn((_patch: unknown) => true);
jest.mock("../../../src/core/preferences/userPreferencesActions", () => ({
  updateUserPreferences: (patch: unknown) => mockUpdate(patch),
}));
const mockClaim = jest.fn<string | null, []>(() => null);
jest.mock("../../../src/features/post-session/engine/postSessionOfferEngine", () => ({
  claimPostSessionOffer: () => mockClaim(),
}));
const mockReminderDue = jest.fn(() => true);
jest.mock("../../../src/features/reminders/engine/reminderOfferEngine", () => ({
  isReminderOfferDue: () => mockReminderDue(),
}));
const mockExamLevelDue = jest.fn(() => true);
jest.mock("../../../src/features/post-session/engine/examLevelOfferEngine", () => ({
  isExamLevelOfferDue: () => mockExamLevelDue(),
}));

const LESSON = { pathname: "/alphabet/lesson/[id]", params: { id: "script_02" } };
let pressBack: () => boolean;

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { nextScriptLessonId: "script_02" };
  mockUpdate.mockReturnValue(true);
  mockClaim.mockReturnValue(null);
  mockReminderDue.mockReturnValue(true);
  mockExamLevelDue.mockReturnValue(true);
  jest.spyOn(BackHandler, "addEventListener").mockImplementation((_event, handler) => {
    pressBack = handler as () => boolean;
    return { remove: jest.fn() };
  });
  useAppStore.setState({ examLevel: "normal", reminderDelivery: "askable" });
});

describe("ExamLevelOfferScreen", () => {
  test("saves a new level once and passes the destination on to the reminder", async () => {
    mockClaim.mockReturnValue("reminder");
    const view = await render(<ExamLevelOfferScreen />);
    expect(view.getByText("9 van de 12 goed")).toBeTruthy();
    await fireEvent.press(view.getByText("Soepel (65%)"));
    expect(mockUpdate).not.toHaveBeenCalled();
    await fireEvent.press(view.getByText("Doorgaan"));
    await fireEvent.press(view.getByText("Doorgaan"));
    pressBack();
    expect(mockUpdate.mock.calls).toEqual([[{ examLevel: "lenient" }]]);
    expect(mockClaim).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace.mock.calls).toEqual([
      [
        {
          pathname: "/reminder-offer",
          params: { nextScriptLessonId: "script_02", series: "first_lesson" },
        },
      ],
    ]);
  });

  test("keeping Normaal writes nothing, so it cannot fail", async () => {
    mockUpdate.mockReturnValue(false);
    const view = await render(<ExamLevelOfferScreen />);
    await fireEvent.press(view.getByText("Doorgaan"));
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockRouter.replace).toHaveBeenCalledWith(LESSON);
  });

  test("Android back drops the choice and goes on, and a late tap saves nothing", async () => {
    const view = await render(<ExamLevelOfferScreen />);
    await fireEvent.press(view.getByText("Streng (90%)"));
    expect(pressBack()).toBe(true);
    await fireEvent.press(view.getByText("Doorgaan"));
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockRouter.replace.mock.calls).toEqual([[LESSON]]);
  });

  test.each(["retry", "without", "back"])("after a failed save: %s", async (way) => {
    mockUpdate.mockReturnValueOnce(false);
    const view = await render(<ExamLevelOfferScreen />);
    expect(view.queryByText("Doorgaan zonder wijziging")).toBeNull();
    await fireEvent.press(view.getByText("Streng (90%)"));
    await fireEvent.press(view.getByText("Doorgaan"));
    expect(mockRouter.replace).not.toHaveBeenCalled();
    expect(view.getByText(/kon niet worden opgeslagen/)).toBeTruthy();

    if (way === "retry") await fireEvent.press(view.getByText("Doorgaan"));
    if (way === "without") await fireEvent.press(view.getByText("Doorgaan zonder wijziging"));
    if (way === "back") pressBack();
    expect(mockUpdate).toHaveBeenCalledTimes(way === "retry" ? 2 : 1);
    expect(mockRouter.replace.mock.calls).toEqual([[LESSON]]);
  });

  test("opened from the tabs it closes back to those tabs", async () => {
    mockParams = {};
    const view = await render(<ExamLevelOfferScreen />);
    await fireEvent.press(view.getByText("Doorgaan"));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  test.each([
    [true, 67],
    [false, 90],
  ])("with a reminder to come: %s, the bar shows %d", async (isDue, pct) => {
    mockReminderDue.mockReturnValue(isDue);
    const view = await render(<ExamLevelOfferScreen />);
    expect(view.getByRole("progressbar").props.accessibilityValue.now).toBe(pct);
  });
});

describe("the bar on the result of the first lesson", () => {
  test("starts well filled and moves on when reminders turn out to be blocked", async () => {
    const { result } = await renderHook(() => useFirstLessonResultProgress());
    expect(result.current).toBe(33);
    await act(async () => useAppStore.setState({ reminderDelivery: "blocked" }));
    expect(result.current).toBe(50);
  });

  test("stays while the next screen opens, and is absent after any other lesson", async () => {
    const first = await renderHook(() => useFirstLessonResultProgress());
    mockExamLevelDue.mockReturnValue(false);
    mockReminderDue.mockReturnValue(false);
    await first.rerender({});
    expect(first.result.current).toBe(33);
    const later = await renderHook(() => useFirstLessonResultProgress());
    expect(later.result.current).toBeUndefined();
  });
});
