import React from "react";
import { BackHandler } from "react-native";
import { act, fireEvent, render, renderHook } from "@testing-library/react-native";
import SaveOfferScreen from "../../../src/features/backup/SaveOfferScreen";
import { claimSaveOffer } from "../../../src/features/backup/engine/saveOfferEngine";
import { usePostSessionOfferGate } from "../../../src/features/post-session/hooks/usePostSessionOfferGate";
import { useAppStore } from "../../../src/store/useAppStore";

const mockRouter = { back: jest.fn(), canGoBack: () => true, replace: jest.fn(), push: jest.fn() };
let mockParams: { nextScriptLessonId?: string; nextLessonId?: string } = {};
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (effect: () => void) =>
    jest.requireActual<typeof import("react")>("react").useEffect(effect, [effect]),
}));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaInsetsContext: jest.requireActual("react").createContext(null),
  SafeAreaView: ({ children }: { children?: React.ReactNode }) => children,
}));

let mockCanLink = true;
let mockLastReviewPromptAtMs: number | null = null;
const mockLink = jest.fn();
jest.mock("../../../src/core/backup/linkedProgressFile", () => ({
  isLinkedProgressFileSupported: () => mockCanLink,
  linkProgressFile: () => mockLink(),
  syncLinkedProgressFile: jest.fn(),
  unlinkProgressFile: jest.fn(),
}));
const mockExport = jest.fn();
jest.mock("../../../src/core/backup/progressBackupTransfer", () => ({
  exportProgressToFile: () => mockExport(),
  getSetAsideCopyCandidate: () => mockReadOldCopies(),
}));
jest.mock("../../../src/features/backup/engine/hydrateStoreFlags", () => ({
  hydrateStoreFromReplacedProgress: jest.fn(),
}));
const mockToggleCopy = jest.fn();
jest.mock("../../../src/core/backup/progressBackupService", () => ({
  setCloudBackupEnabled: (enabled: boolean) => {
    mockToggleCopy(enabled);
    return { enabled, lastSyncedAtMs: null };
  },
}));
const mockReadOldCopies = jest.fn(() => false);
jest.mock("../../../src/core/backup/progressBackupStorage", () => ({
  hasSafetyCopy: () => mockReadOldCopies(),
}));
jest.mock("../../../src/core/db/repositories", () => ({
  examRepository: { getAllResults: () => ({}) },
  reminderRepository: {},
  trackerRepository: { countActiveLearningDays: () => 2 },
  saveOfferRepository: { recordShown: () => ({ shownCount: 1, lastShownAtMs: 5 }) },
  storeReviewRepository: { getState: () => ({ lastPromptedAtMs: mockLastReviewPromptAtMs }) },
}));

const LINK = { uri: "content://x", name: "zayto.json", signature: "s", writtenAtMs: 1 };
const LESSON_2 = { pathname: "/alphabet/lesson/[id]", params: { id: "script_02" } };

describe("save offer", () => {
  let pressBack: () => boolean;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(BackHandler, "addEventListener").mockImplementation((_event, handler) => {
      pressBack = handler as () => boolean;
      return { remove: jest.fn() };
    });
    mockParams = {};
    mockCanLink = true;
    mockLastReviewPromptAtMs = null;
    useAppStore.setState({
      cloudBackupEnabled: true,
      totalXp: 40,
      linkedProgressFile: null,
      lastManualExportAtMs: null,
      saveOfferArmed: true,
      reminderOfferArmed: false,
      saveOffer: { shownCount: 0, lastShownAtMs: null },
      showLevelUpModal: false,
      pendingLevelUp: null,
    });
  });

  test("shows earned XP and stays calm when the picker is closed", async () => {
    mockLink.mockResolvedValue("cancelled");
    const view = await render(<SaveOfferScreen />);
    expect(view.getByText(/Je hebt al 40 XP verdiend/)).toBeTruthy();
    await fireEvent.press(view.getByTestId("save-offer-choose"));
    expect(view.queryByTestId("transfer-message")).toBeNull();
    expect(view.getByTestId("save-offer-later")).toBeTruthy();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  test("keeps both choices after a failure and returns to the tabs on Later", async () => {
    mockLink.mockResolvedValue("failed");
    const view = await render(<SaveOfferScreen />);
    await fireEvent.press(view.getByTestId("save-offer-choose"));
    expect(view.getByTestId("transfer-message")).toBeTruthy();
    await fireEvent.press(view.getByTestId("save-offer-later"));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  test("Later starts the requested lesson once, also on a double tap", async () => {
    mockParams = { nextScriptLessonId: "script_02" };
    const view = await render(<SaveOfferScreen />);
    await fireEvent.press(view.getByTestId("save-offer-later"));
    await fireEvent.press(view.getByTestId("save-offer-later"));
    expect(mockRouter.replace).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).toHaveBeenCalledWith(LESSON_2);
  });

  test("Later starts a Part 2 lesson when nextLessonId is set", async () => {
    mockParams = { nextLessonId: "lesson_03_slomo" };
    const view = await render(<SaveOfferScreen />);
    await fireEvent.press(view.getByTestId("save-offer-later"));
    expect(mockRouter.replace).toHaveBeenCalledWith({
      pathname: "/lesson/[id]",
      params: { id: "lesson_03_slomo" },
    });
  });

  test("the back button starts the requested lesson instead of closing the app", async () => {
    mockParams = { nextScriptLessonId: "script_02" };
    await render(<SaveOfferScreen />);
    expect(pressBack()).toBe(true);
    expect(mockRouter.replace).toHaveBeenCalledWith(LESSON_2);
  });

  test("ignores the back button while saving", async () => {
    mockLink.mockReturnValue(new Promise(() => undefined));
    const view = await render(<SaveOfferScreen />);
    await fireEvent.press(view.getByTestId("save-offer-choose"));
    expect(pressBack()).toBe(true);
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  test("confirms only a verified file as saved and then starts the lesson", async () => {
    mockParams = { nextScriptLessonId: "script_02" };
    const view = await render(<SaveOfferScreen />);
    await act(async () => {
      useAppStore.setState({ linkedProgressFile: { ...LINK, error: "unverified" } });
    });
    expect(view.queryByText("Je voortgang wordt nu bewaard")).toBeNull();
    await act(async () => {
      useAppStore.setState({ linkedProgressFile: { ...LINK, error: null } });
    });
    expect(view.getByText("Je voortgang wordt nu bewaard")).toBeTruthy();
    await fireEvent.press(view.getByText("Start volgende les"));
    expect(mockRouter.replace).toHaveBeenCalledWith(LESSON_2);
  });

  test("turns the device copy off from the offer", async () => {
    const view = await render(<SaveOfferScreen />);
    await fireEvent.press(view.getByLabelText("Kopie via je toestel"));
    expect(mockToggleCopy).toHaveBeenCalledWith(false);
    expect(mockReadOldCopies).not.toHaveBeenCalled();
  });

  test("iOS exports a file and never promises automatic updates", async () => {
    mockCanLink = false;
    mockExport.mockResolvedValueOnce("cancelled").mockResolvedValueOnce("failed");
    const view = await render(<SaveOfferScreen />);
    expect(view.queryByText(/vanzelf/)).toBeNull();
    await fireEvent.press(view.getByText("Opslaan als bestand"));
    expect(view.queryByTestId("transfer-message")).toBeNull();
    await fireEvent.press(view.getByText("Opslaan als bestand"));
    expect(view.getByTestId("transfer-message")).toBeTruthy();
    mockExport.mockResolvedValueOnce("saved");
    await fireEvent.press(view.getByText("Opslaan als bestand"));
    expect(view.getByText("Je voortgang is opgeslagen")).toBeTruthy();
    expect(view.queryByText(/vanzelf/)).toBeNull();
    await fireEvent.press(view.getByText("Klaar"));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  test("can be claimed only once per completed session", async () => {
    expect(claimSaveOffer()).toBe(true);
    expect(useAppStore.getState()).toMatchObject({
      saveOfferArmed: false,
      saveOffer: { shownCount: 1 },
    });
    expect(claimSaveOffer()).toBe(false);
  });

  test("counts a linked file on Android and an own export on iOS as already saved", () => {
    useAppStore.setState({ linkedProgressFile: { ...LINK, error: null } });
    expect(claimSaveOffer()).toBe(false);
    expect(useAppStore.getState().saveOfferArmed).toBe(false);
    mockCanLink = false;
    useAppStore.setState({
      saveOfferArmed: true,
      linkedProgressFile: null,
      lastManualExportAtMs: 1,
    });
    expect(claimSaveOffer()).toBe(false);
    useAppStore.setState({ saveOfferArmed: true, lastManualExportAtMs: null });
    expect(claimSaveOffer()).toBe(true);
  });

  test("the tabs open the offer, but wait while a level-up is open", async () => {
    useAppStore.setState({ showLevelUpModal: true });
    await renderHook(() => usePostSessionOfferGate());
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(useAppStore.getState().saveOfferArmed).toBe(true);
    await act(async () => useAppStore.setState({ showLevelUpModal: false }));
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/save-progress", params: {} });
  });

  test("a refused offer lapses instead of appearing on a later return to the tabs", () => {
    mockLastReviewPromptAtMs = Date.now();
    expect(claimSaveOffer()).toBe(false);
    mockLastReviewPromptAtMs = null;
    expect(claimSaveOffer()).toBe(false);
    expect(useAppStore.getState().saveOffer.shownCount).toBe(0);
    useAppStore.setState({ saveOfferArmed: true });
    expect(claimSaveOffer()).toBe(true);
  });

  test("the switch for the device copy is off limits while saving", async () => {
    mockLink.mockReturnValue(new Promise(() => undefined));
    const view = await render(<SaveOfferScreen />);
    await fireEvent.press(view.getByTestId("save-offer-choose"));
    const row = view.getByLabelText("Kopie via je toestel");
    expect(row.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(row);
    expect(mockToggleCopy).not.toHaveBeenCalled();
  });
});
