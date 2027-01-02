import type { ReactNode } from "react";
import { BackHandler } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { LearningStartPoint } from "../../../src/engine/startPointModel";
import { StartPointSettingsRow } from "../../../src/features/start-point/components/StartPointSettingsRow";
import PathRenewedScreen from "../../../src/features/start-point/PathRenewedScreen";
import { useAppStore } from "../../../src/store/useAppStore";
import { useRenewedPath } from "../../helpers/renewedPath";

const mockReplace = jest.fn();
jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual("react-native-safe-area-context"),
  SafeAreaProvider: ({ children }: { children?: ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock("expo-router", () => {
  const { useEffect } = jest.requireActual("react");
  return {
    useRouter: () => ({ replace: mockReplace }),
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

let mockStartPoint: LearningStartPoint | null;
const mockMarkSeen = jest.fn();
const mockChoose = jest.fn();
jest.mock("../../../src/core/db/repositories", () => ({
  learningStartRepository: {
    getStartPoint: () => mockStartPoint,
    markNoticeSeen: () => mockMarkSeen(),
    choosePhase: (phase: number) => mockChoose(phase),
  },
}));
const mockMarkDirty = jest.fn();
jest.mock("../../../src/core/backup/progressBackupService", () => ({
  markProgressBackupDirty: () => mockMarkDirty(),
}));

let pressBack: () => boolean | null | undefined;
let exitApp: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  useRenewedPath();
  useAppStore.setState({ currentStreak: 4 });
  jest.spyOn(console, "warn").mockImplementation(() => {});
  exitApp = jest.spyOn(BackHandler, "exitApp").mockImplementation(() => {});
  jest.spyOn(BackHandler, "addEventListener").mockImplementation((_event, handler) => {
    pressBack = handler as typeof pressBack;
    return { remove: jest.fn() };
  });
  mockStartPoint = { phase: 103, advice: 103, origin: "transition", noticePending: true };
  mockMarkSeen.mockImplementation(() => {});
  mockChoose.mockImplementation((phase: number) => {
    mockStartPoint = { ...mockStartPoint!, phase, origin: "chosen" };
  });
});
afterEach(() => jest.restoreAllMocks());

const openSheet = () => fireEvent.press(screen.getByText("Ander startpunt kiezen"));

describe("the notice", () => {
  it("says what stays and where the learner goes on", async () => {
    await render(<PathRenewedScreen />);
    for (const text of [
      "Het leerpad is vernieuwd",
      "Je woorden, XP en reeks zijn er nog.",
      "Deel 2: Dagelijks leven",
      "Vanaf hoofdstuk 5",
      "Ons advies op basis van je voortgang.",
      "De hoofdstukken zijn nieuw ingedeeld en tellen daarom opnieuw.",
      "Je kunt dit later veranderen bij Instellingen.",
    ]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
  });

  it("does not promise a streak to a learner who has none", async () => {
    useAppStore.setState({ currentStreak: 0 });
    await render(<PathRenewedScreen />);
    expect(screen.getByText("Je woorden en XP zijn er nog.")).toBeTruthy();
    expect(screen.queryByText(/reeks/)).toBeNull();
  });

  it("stores that it was seen before it opens the learning path, once for a double tap", async () => {
    await render(<PathRenewedScreen />);
    const button = screen.getByText("Ga verder");
    await act(async () => {
      void fireEvent.press(button);
      void fireEvent.press(button);
    });
    expect(mockMarkSeen).toHaveBeenCalledTimes(1);
    expect(mockMarkDirty).toHaveBeenCalledTimes(1);
    expect(mockReplace.mock.calls).toEqual([["/(tabs)/learn"]]);
  });

  it("stays and says so when saving fails, and can be tried again", async () => {
    mockMarkSeen.mockImplementationOnce(() => {
      throw new Error("disk full");
    });
    await render(<PathRenewedScreen />);
    await fireEvent.press(screen.getByText("Ga verder"));
    expect(mockReplace).not.toHaveBeenCalled();
    expect(screen.getByText("Opslaan is niet gelukt. Probeer het opnieuw.")).toBeTruthy();
    await fireEvent.press(screen.getByText("Ga verder"));
    expect(mockReplace).toHaveBeenCalledTimes(1);
  });
});

describe("another start point", () => {
  it("is stored at once, closes the sheet, and changes the card", async () => {
    await render(<PathRenewedScreen />);
    await openSheet();
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    expect(screen.getByRole("header", { name: "Waar wil je beginnen?" })).toBeTruthy();
    expect(screen.getByText(/open\. Wat erna komt, speel je stap voor stap vrij\./)).toBeTruthy();
    await fireEvent.press(screen.getByText("Vanaf hoofdstuk 7"));

    expect(mockChoose).toHaveBeenCalledWith(104);
    expect(screen.queryByText("Waar wil je beginnen?")).toBeNull();
    expect(screen.getByText("Deel 3: Vertellen")).toBeTruthy();
    expect(screen.getByText("Door jou gekozen. Alles hiervoor blijft open.")).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("keeps the old choice when saving fails", async () => {
    mockChoose.mockImplementation(() => {
      throw new Error("disk full");
    });
    await render(<PathRenewedScreen />);
    for (let attempt = 1; attempt <= 2; attempt++) {
      await openSheet();
      await fireEvent.press(screen.getByText("Vanaf hoofdstuk 7"));
      expect(mockChoose).toHaveBeenCalledTimes(attempt);
      expect(screen.getByText("Deel 2: Dagelijks leven")).toBeTruthy();
      expect(screen.getByText("Opslaan is niet gelukt. Probeer het opnieuw.")).toBeTruthy();
    }
  });
});

describe("the back button on Android", () => {
  it("closes the sheet first, then leaves the app with the notice still waiting", async () => {
    await render(<PathRenewedScreen />);
    await openSheet();
    await act(async () => expect(pressBack()).toBe(true));
    expect(screen.queryByText("Waar wil je beginnen?")).toBeNull();
    expect(exitApp).not.toHaveBeenCalled();

    await act(async () => expect(pressBack()).toBe(true));
    expect(exitApp).toHaveBeenCalledTimes(1);
    expect(mockMarkSeen).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("does nothing while the screen is leaving", async () => {
    await render(<PathRenewedScreen />);
    await fireEvent.press(screen.getByText("Ga verder"));
    expect(pressBack()).toBe(true);
    expect(exitApp).not.toHaveBeenCalled();
  });
});

describe("outside the notice", () => {
  it("Settings shows the choice and the advice, and changes it", async () => {
    mockStartPoint = { phase: 104, advice: 103, origin: "chosen", noticePending: false };
    await render(<StartPointSettingsRow />);
    await fireEvent.press(screen.getByText("Deel 3: Vertellen, vanaf hoofdstuk 7"));
    await fireEvent.press(screen.getByText("Ons advies: vanaf hoofdstuk 5"));
    expect(mockChoose).toHaveBeenCalledWith(103);
    expect(screen.getByText("Deel 2: Dagelijks leven, vanaf hoofdstuk 5")).toBeTruthy();
  });

  it("starts at the beginning without a stored start point, and stores nothing", async () => {
    mockStartPoint = null;
    await render(<PathRenewedScreen />);
    expect(screen.getByText("Vanaf hoofdstuk 1")).toBeTruthy();
    expect(mockChoose).not.toHaveBeenCalled();
  });

  it("a direct link on a path without an older one goes to the learning path", async () => {
    jest.restoreAllMocks();
    await render(<PathRenewedScreen />);
    expect(screen.queryByText("Het leerpad is vernieuwd")).toBeNull();
    expect(mockReplace).toHaveBeenCalledWith("/(tabs)/learn");
  });
});
