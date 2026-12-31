import React from "react";
import { AppState, BackHandler, Linking } from "react-native";
import { act, fireEvent, render } from "@testing-library/react-native";
import ReminderOfferScreen from "../../../src/features/reminders/ReminderOfferScreen";
import { ReminderSettingsRow } from "../../../src/features/reminders/components/ReminderSettingsRow";
import { useAppStore } from "../../../src/store/useAppStore";

const mockRouter = { back: jest.fn(), canGoBack: jest.fn(() => true), replace: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
}));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaInsetsContext: jest.requireActual("react").createContext(null),
  SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => children,
  SafeAreaView: ({ children }: { children?: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

const mockRequest = jest.fn();
const mockRead = jest.fn();
jest.mock("../../../src/features/reminders/engine/reminderService", () => ({
  requestReminderDelivery: () => mockRequest(),
  readReminderDelivery: () => mockRead(),
}));
const mockSave = jest.fn((_preset: string) => true);
jest.mock("../../../src/features/reminders/engine/reminderSync", () => ({
  saveReminderPreset: (preset: string) => mockSave(preset),
}));
const mockCloseOffer = jest.fn(() => ({
  preset: "off",
  offerCount: 1,
  lastOfferedAtMs: 1,
  isOfferClosed: true,
}));
jest.mock("../../../src/core/db/repositories", () => ({
  reminderRepository: { closeOffer: () => mockCloseOffer() },
}));

const BLOCKED_NOTICE = /Meldingen staan uit op dit toestel/;
let pressBack: () => boolean;
let onAppState: ((state: string) => void) | undefined;

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockSave.mockReturnValue(true);
  jest.spyOn(BackHandler, "addEventListener").mockImplementation((_event, handler) => {
    pressBack = handler as () => boolean;
    return { remove: jest.fn() };
  });
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, handler) => {
    onAppState = handler as (state: string) => void;
    return { remove: jest.fn() };
  });
  useAppStore.setState({
    reminder: { preset: "off", offerCount: 1, lastOfferedAtMs: 1, isOfferClosed: false },
    reminderDelivery: "askable",
  });
});

describe("ReminderOfferScreen", () => {
  test("shows every time at once and asks the OS nothing on Later", async () => {
    mockParams = { nextScriptLessonId: "script_02" };
    const view = await render(<ReminderOfferScreen />);
    for (const title of ["Elke namiddag", "Elke avond", "Alleen op zondag"]) {
      expect(view.getByText(title)).toBeTruthy();
    }
    expect(view.getAllByText("16:30")).toHaveLength(2);
    expect(view.getByText("20:30")).toBeTruthy();
    await fireEvent.press(view.getByTestId("reminder-offer-later"));
    expect(pressBack()).toBe(true);
    expect(mockRequest).not.toHaveBeenCalled();
    expect(mockSave).not.toHaveBeenCalled();
    expect(mockRouter.replace).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).toHaveBeenCalledWith({
      pathname: "/alphabet/lesson/[id]",
      params: { id: "script_02" },
    });
  });

  test("saves the evening by default and confirms with one button", async () => {
    mockRequest.mockResolvedValue("allowed");
    const view = await render(<ReminderOfferScreen />);
    await fireEvent.press(view.getByTestId("reminder-offer-accept"));
    expect(mockSave).toHaveBeenCalledWith("evening");
    expect(view.getByText(/Elke avond rond 20:30/)).toBeTruthy();
    expect(view.queryByTestId("reminder-offer-later")).toBeNull();
    await fireEvent.press(view.getByText("Doorgaan"));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  test("shows the bar only as the last screen after the first lesson", async () => {
    mockRequest.mockResolvedValue("allowed");
    const alone = await render(<ReminderOfferScreen />);
    expect(alone.queryByRole("progressbar")).toBeNull();
    await alone.unmount();

    mockParams = { series: "first_lesson", exitTo: "learn" };
    const view = await render(<ReminderOfferScreen />);
    expect(view.getByRole("progressbar").props.accessibilityValue.now).toBe(90);
    await fireEvent.press(view.getByTestId("reminder-offer-accept"));
    expect(view.getByRole("progressbar").props.accessibilityValue.now).toBe(100);
  });

  test("goes to the learning path when no screen lies below", async () => {
    mockParams = { exitTo: "learn" };
    mockRouter.canGoBack.mockReturnValueOnce(false);
    const view = await render(<ReminderOfferScreen />);
    await fireEvent.press(view.getByTestId("reminder-offer-later"));
    expect(mockRouter.replace).toHaveBeenCalledWith("/(tabs)/learn");
  });

  test("stores no time after a refusal and stays calm", async () => {
    mockRequest.mockResolvedValue("blocked");
    const view = await render(<ReminderOfferScreen />);
    await fireEvent.press(view.getByTestId("reminder-offer-accept"));
    expect(mockSave).not.toHaveBeenCalled();
    expect(mockCloseOffer).toHaveBeenCalledTimes(1);
    expect(
      view.getByText("Geen probleem. Je kunt dit later altijd aanzetten bij Instellingen.")
    ).toBeTruthy();
    expect(view.getByText("Doorgaan")).toBeTruthy();
  });

  test("keeps the choice open when saving fails, and ignores back during the prompt", async () => {
    let answer: (delivery: string) => void = () => {};
    mockRequest.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    mockSave.mockReturnValue(false);
    const view = await render(<ReminderOfferScreen />);
    await fireEvent.press(view.getByTestId("reminder-offer-accept"));
    pressBack();
    expect(mockRouter.back).not.toHaveBeenCalled();
    await act(async () => answer("allowed"));
    expect(view.getByText(/kon niet worden opgeslagen/)).toBeTruthy();
    expect(view.getByTestId("reminder-offer-later")).toBeTruthy();
  });
});

describe("ReminderSettingsRow", () => {
  const setPreset = (preset: "evening" | "off") =>
    useAppStore.setState((s) => ({ reminder: { ...s.reminder, preset } }));

  test("is honest when the OS blocks a stored choice, and Uit saves without asking", async () => {
    setPreset("evening");
    useAppStore.setState({ reminderDelivery: "blocked" });
    const view = await render(<ReminderSettingsRow />);
    expect(view.getByText("Uitgeschakeld in toestelinstellingen")).toBeTruthy();
    await fireEvent.press(view.getByText("Herinneringen"));
    await fireEvent.press(view.getByText("Uit"));
    expect(mockSave).toHaveBeenCalledWith("off");
    expect(mockRequest).not.toHaveBeenCalled();
  });

  test("saves the pending time on return with permission", async () => {
    const openSettings = jest.spyOn(Linking, "openSettings").mockResolvedValue();
    mockRequest.mockResolvedValue("blocked");
    const view = await render(<ReminderSettingsRow />);
    await fireEvent.press(view.getByText("Herinneringen"));
    await fireEvent.press(view.getByText("Elke namiddag"));
    expect(view.getByText(BLOCKED_NOTICE)).toBeTruthy();
    expect(mockSave).not.toHaveBeenCalled();
    await fireEvent.press(view.getByText("Open instellingen"));
    expect(openSettings).toHaveBeenCalledTimes(1);

    mockRead.mockResolvedValueOnce("blocked").mockResolvedValueOnce("allowed");
    await act(async () => onAppState?.("active"));
    expect(mockSave).not.toHaveBeenCalled();
    await act(async () => onAppState?.("active"));
    expect(mockSave).toHaveBeenCalledTimes(1);
    expect(mockSave).toHaveBeenCalledWith("afternoon");
  });

  test("Uit drops a pending time", async () => {
    mockRequest.mockResolvedValue("blocked");
    const view = await render(<ReminderSettingsRow />);
    await fireEvent.press(view.getByText("Herinneringen"));
    await fireEvent.press(view.getByText("Elke namiddag"));
    await fireEvent.press(view.getAllByText("Uit").at(-1)!);
    mockRead.mockResolvedValue("allowed");
    await act(async () => onAppState?.("active"));
    expect(mockSave.mock.calls).toEqual([["off"]]);
  });
});
