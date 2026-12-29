import React from "react";
import { act, fireEvent, render, renderHook } from "@testing-library/react-native";
import SaveOfferScreen from "../../../src/features/backup/SaveOfferScreen";
import { useSaveOfferGate } from "../../../src/features/backup/hooks/useSaveOfferGate";
import { useAppStore } from "../../../src/store/useAppStore";

const mockRouter = { back: jest.fn(), canGoBack: () => true, replace: jest.fn(), push: jest.fn() };
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useFocusEffect: (effect: () => void) =>
    jest.requireActual<typeof import("react")>("react").useEffect(effect, [effect]),
}));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children?: React.ReactNode }) => children,
}));

const mockLink = jest.fn();
jest.mock("../../../src/core/backup/linkedProgressFile", () => ({
  isLinkedProgressFileSupported: () => true,
  linkProgressFile: () => mockLink(),
  syncLinkedProgressFile: jest.fn(),
  unlinkProgressFile: jest.fn(),
}));
const mockRecordShown = jest.fn(() => ({ shownCount: 1, lastShownAtMs: 5 }));
jest.mock("../../../src/core/db/repositories", () => ({
  examRepository: { getAllResults: () => ({}) },
  saveOfferRepository: { recordShown: () => mockRecordShown() },
  storeReviewRepository: { getState: () => ({ lastPromptedAtMs: null }) },
}));

const LINK = { uri: "content://x", name: "zayto.json", signature: "s", writtenAtMs: 1 };

describe("SaveOfferScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({
      totalXp: 40,
      linkedProgressFile: null,
      saveOfferArmed: true,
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
    expect(view.queryByTestId("save-offer-error")).toBeNull();
    expect(view.getByTestId("save-offer-later")).toBeTruthy();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  test("keeps both choices after a failure and closes on Later", async () => {
    mockLink.mockResolvedValue("failed");
    const view = await render(<SaveOfferScreen />);
    await fireEvent.press(view.getByTestId("save-offer-choose"));
    expect(view.getByTestId("save-offer-error")).toBeTruthy();
    await fireEvent.press(view.getByTestId("save-offer-later"));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  test("confirms only a verified file as saved", async () => {
    const view = await render(<SaveOfferScreen />);
    await act(async () => {
      useAppStore.setState({ linkedProgressFile: { ...LINK, error: "unverified" } });
    });
    expect(view.queryByText("Je voortgang wordt nu bewaard")).toBeNull();
    await act(async () => {
      useAppStore.setState({ linkedProgressFile: { ...LINK, error: null } });
    });
    expect(view.getByText("Je voortgang wordt nu bewaard")).toBeTruthy();
    await fireEvent.press(view.getByTestId("save-offer-close"));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  test("gate opens the offer once per completed session", async () => {
    await renderHook(() => useSaveOfferGate());
    expect(mockRouter.push).toHaveBeenCalledWith("/save-progress");
    expect(useAppStore.getState()).toMatchObject({
      saveOfferArmed: false,
      saveOffer: { shownCount: 1 },
    });
    await renderHook(() => useSaveOfferGate());
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
  });

  test("gate waits while a level-up is open", async () => {
    useAppStore.setState({ showLevelUpModal: true });
    await renderHook(() => useSaveOfferGate());
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(useAppStore.getState().saveOfferArmed).toBe(true);
  });
});
