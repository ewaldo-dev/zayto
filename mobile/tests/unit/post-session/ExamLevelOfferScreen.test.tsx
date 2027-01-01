import { BackHandler } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import ExamLevelOfferScreen from "../../../src/features/post-session/ExamLevelOfferScreen";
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
const LESSON = { pathname: "/alphabet/lesson/[id]", params: { id: "script_02" } };
let pressBack: () => boolean;

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { nextScriptLessonId: "script_02" };
  mockUpdate.mockReturnValue(true);
  jest.spyOn(BackHandler, "addEventListener").mockImplementation((_event, handler) => {
    pressBack = handler as () => boolean;
    return { remove: jest.fn() };
  });
  useAppStore.setState({ examLevel: "normal", reminderDelivery: "askable" });
});

describe("ExamLevelOfferScreen", () => {
  test("saves a new level once and goes on, without another offer", async () => {
    const view = await render(<ExamLevelOfferScreen />);
    expect(view.getByText("9 van de 12 goed")).toBeTruthy();
    await fireEvent.press(view.getByText("Soepel (65%)"));
    expect(mockUpdate).not.toHaveBeenCalled();
    await fireEvent.press(view.getByText("Doorgaan"));
    await fireEvent.press(view.getByText("Doorgaan"));
    pressBack();
    expect(mockUpdate.mock.calls).toEqual([[{ examLevel: "lenient" }]]);
    expect(mockRouter.replace.mock.calls).toEqual([[LESSON]]);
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
});
