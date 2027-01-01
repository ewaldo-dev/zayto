import { createContext, useContext } from "react";
import {
  AppState,
  type AppStateStatus,
  Dimensions,
  Platform,
  StyleSheet,
  View,
} from "react-native";
import { act, fireEvent, render, within } from "@testing-library/react-native";
import { useReducedMotion } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { triggerStreakHaptic } from "../../../src/core/utils/hapticsUtils";
import { CelebrationModal } from "../../../src/components/shell/CelebrationModal";
import { LEVEL_TIERS } from "../../../src/engine/levels";
import {
  closeLevelUp,
  closeStreakMoment,
} from "../../../src/features/streak-moment/engine/streakMomentEngine";
import { StreakMomentView } from "../../../src/features/streak-moment/components/StreakMomentView";
import type { StreakMoment } from "../../../src/features/streak-moment/model/streakMomentModel";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";
import { SURAYT_FONTS } from "../../../src/theme/typography";
import { contrastRatio, parseColorOver } from "../../helpers/contrast";
import { FIRST_DAY, makeStreakMoment, WEEK, YEAR } from "../../helpers/streakMomentFixture";
import {
  advanceSteppedClock,
  installSteppedClock,
  uninstallSteppedClock,
} from "../../setup/steppedClock";

const mockStatusBar = jest.fn((_props: { style?: string }) => null);
jest.mock("expo-status-bar", () => ({
  StatusBar: (props: { style?: string }) => mockStatusBar(props),
}));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: (props: object) => (
    <mockInsets.Provider value={{ top: 24, right: 0, bottom: mockModalBottom, left: 0 }}>
      {mockIcon({ testID: "modal-stage", ...props })}
    </mockInsets.Provider>
  ),
  get SafeAreaInsetsContext() {
    return mockInsets;
  },
  useSafeAreaInsets: () => mockUseContext(mockInsets),
}));
/** A provider inside an Android modal reports the system bars only after the first frame. */
let mockModalBottom = 0;
const mockIcon = (props: object) => <View {...props} />;
const mockUseContext = useContext;
const mockInsets = createContext({ top: 24, right: 0, bottom: 48, left: 0 });
jest.mock("lucide-react-native", () => ({
  Check: (props: object) => mockIcon({ testID: "streak-day-check", ...props }),
  Moon: (props: object) => mockIcon({ testID: "streak-day-rest", ...props }),
}));
let mockPathname = "/lesson/lesson_03_slomo";
jest.mock("expo-router", () => ({ usePathname: () => mockPathname }));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
  triggerSelectionHaptic: jest.fn(),
  triggerStreakHaptic: jest.fn(),
}));
jest.mock("../../../src/features/streak-moment/engine/streakMomentEngine", () => ({
  closeStreakMoment: jest.fn(),
  closeLevelUp: jest.fn(),
}));

const HIDDEN = { includeHiddenElements: true };
const initialWindow = Dimensions.get("window");
const setWindow = (width: number, height: number, fontScale = 1) =>
  Dimensions.set({ window: { width, height, scale: 2, fontScale } });
const cues = () => jest.mocked(triggerStreakHaptic).mock.calls.map(([cue]) => cue);
const closeModal = () => useAppStore.setState({ activeStreakMoment: null });

async function openModal(overrides: Partial<StreakMoment> = {}) {
  useAppStore.setState({ activeStreakMoment: makeStreakMoment(overrides) });
  return render(<CelebrationModal />);
}

/** Lets `ms` pass for timers, the wall clock, and the animation. */
const pass = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
    advanceSteppedClock(ms);
  });

let appStateListeners: ((state: AppStateStatus) => void)[] = [];

beforeEach(() => {
  mockModalBottom = 0;
  jest.useFakeTimers();
  jest.clearAllMocks();
  appStateListeners = [];
  jest.spyOn(AppState, "addEventListener").mockImplementation(((
    event: string,
    listener: (state: AppStateStatus) => void
  ) => {
    if (event === "change") appStateListeners.push(listener);
    return { remove: jest.fn() };
  }) as never);
  mockPathname = "/lesson/lesson_03_slomo";
  jest.mocked(closeStreakMoment).mockImplementation(closeModal);
  jest.mocked(useReducedMotion).mockReturnValue(false);
  installSteppedClock();
  setWindow(360, 640);
  useAppStore.setState({ themeMode: "light", activeStreakMoment: null });
});

afterEach(async () => {
  await act(async () => {
    closeModal();
    Dimensions.set({ window: initialWindow });
  });
  uninstallSteppedClock();
  jest.useRealTimers();
});

describe("what the streak screen says", () => {
  test("shows nothing without a claimed moment", async () => {
    const view = await render(<CelebrationModal />);
    expect(view.queryByTestId("streak-moment-modal")).toBeNull();
    expect(mockStatusBar).not.toHaveBeenCalled();
  });

  test("covers the screen the way the level-up does, so Android keeps its haptics", async () => {
    const view = await openModal();
    expect(view.getByTestId("streak-moment-modal").props).toMatchObject({
      transparent: true,
      statusBarTranslucent: true,
      navigationBarTranslucent: true,
      animationType: "none",
    });
    const backdrop = StyleSheet.flatten(view.getByTestId("streak-moment-backdrop").props.style);
    expect(backdrop.backgroundColor).toBe(buildSuryoyeTheme("light").background);
  });

  test.each([
    [FIRST_DAY, "dag in je reeks", "Reeks van 1 dag", "Je reeks is begonnen."],
    [
      { kind: "return", currentStreak: 1 } as const,
      "dag in je reeks",
      "Reeks van 1 dag",
      "Fijn dat je er weer bent.",
    ],
    [WEEK, "dagen in je reeks", "Reeks van 7 dagen", "7 oefendagen."],
    [YEAR, "dagen in je reeks", "Reeks van 365 dagen", "365 oefendagen."],
  ])("%j", async (moment, caption, heading, message) => {
    const view = await openModal(moment);
    await pass(3100);
    await view.rerender(<CelebrationModal />);
    expect(view.getByText(caption)).toBeTruthy();
    expect(view.getByRole("header").props.accessibilityLabel).toBe(heading);
    expect(view.getByText(new RegExp(`^${message}`))).toBeTruthy();
    expect(view.getByTestId("streak-moment-number", HIDDEN)).toHaveTextContent(
      String(moment.currentStreak)
    );
  });

  test("the number never drops below zero while it rolls", async () => {
    const view = await openModal(FIRST_DAY);
    for (let at = 0; at < 3100; at += 100) {
      await pass(100);
      await view.rerender(<CelebrationModal />);
      const number = view.getByTestId("streak-moment-number", HIDDEN);
      expect(number).not.toHaveTextContent(/[-\u2212]/);
    }
  });

  test("the week row is one sentence for a screen reader, the drawing stays silent", async () => {
    const view = await openModal({
      currentStreak: 6,
      coveredDates: ["2027-01-19"],
    });
    const row = view.getByTestId("streak-week-row");
    expect(row.props).toMatchObject({
      accessible: true,
      accessibilityLabel: "Laatste 7 dagen: 6 geoefend, 1 rustdag",
    });
    expect(view.getByTestId("streak-day-2027-01-19").props.accessible).toBeUndefined();
    expect(view.queryByTestId("olive-branch")).toBeNull();
    expect(view.getByTestId("olive-branch", HIDDEN)).toBeTruthy();
  });

  test("coming days are announced as coming, not as missed", async () => {
    const view = await openModal(FIRST_DAY);
    expect(view.getByLabelText("Deze 7 dagen: 1 geoefend, 6 komen nog")).toBeTruthy();
  });

  test("text and button are readable from the first frame", async () => {
    const view = await openModal(FIRST_DAY);
    for (const element of [
      view.getByTestId("streak-moment-continue-btn"),
      view.getByTestId("streak-moment-message"),
      view.getByTestId("streak-moment-number", HIDDEN),
    ]) {
      for (let node = element.parent; node; node = node.parent) {
        if (node.props.testID === "streak-moment-backdrop") break;
        expect(StyleSheet.flatten(node.props.style)?.opacity ?? 1).toBe(1);
      }
    }
  });
});

describe("leaving", () => {
  const pressContinue = (view: Awaited<ReturnType<typeof openModal>>) =>
    fireEvent.press(view.getByTestId("streak-moment-continue-btn"));
  const pressBack = (view: Awaited<ReturnType<typeof openModal>>) =>
    act(async () => view.getByTestId("streak-moment-modal").props.onRequestClose());

  test.each([
    ["Doorgaan", pressContinue],
    ["Android back", pressBack],
  ])("%s ignores the first 300 ms, then works at once", async (_name, press) => {
    const view = await openModal();
    await press(view);
    await pass(290);
    await press(view);
    expect(closeStreakMoment).not.toHaveBeenCalled();
    await pass(20);
    await press(view);
    expect(closeStreakMoment).toHaveBeenCalledTimes(1);
    expect(view.queryByTestId("streak-moment-modal")).toBeNull();
  });

  test("the button says Doorgaan and looks alive during the first 300 ms", async () => {
    const view = await openModal();
    const button = view.getByRole("button", { name: "Doorgaan" });
    expect(button.props.accessibilityState?.disabled ?? false).toBe(false);
  });

  test("another route closes the screen", async () => {
    const view = await openModal();
    await pass(400);
    mockPathname = "/review-session";
    await view.rerender(<CelebrationModal />);
    expect(closeStreakMoment).toHaveBeenCalledTimes(1);
  });

  test("the same route keeps it open", async () => {
    const view = await openModal();
    await view.rerender(<CelebrationModal />);
    expect(closeStreakMoment).not.toHaveBeenCalled();
  });
});

describe("after a level-up", () => {
  const openLevelUp = () =>
    useAppStore.setState({
      showLevelUpModal: true,
      pendingLevelUp: { fromLevel: 1, toLevel: 2, tier: LEVEL_TIERS[0], totalXp: 100 },
    });
  const openStreakInstead = () =>
    useAppStore.setState({
      showLevelUpModal: false,
      pendingLevelUp: null,
      activeStreakMoment: makeStreakMoment(FIRST_DAY),
    });
  afterEach(() => useAppStore.setState({ showLevelUpModal: false, pendingLevelUp: null }));

  test("the streak takes over the same native modal, which never closes in between", async () => {
    openLevelUp();
    jest.mocked(closeLevelUp).mockImplementation(openStreakInstead);
    const view = await render(<CelebrationModal />);
    const modal = view.getByTestId("level-up-modal");
    await fireEvent.press(view.getByTestId("level-up-continue-btn"));
    expect(view.queryByTestId("level-up-modal")).toBeNull();
    expect(view.getByTestId("streak-moment-modal")).toBe(modal);
    expect(view.getByTestId("streak-moment-number", HIDDEN)).toBeTruthy();
  });

  test("its own 300 ms start when it opens, also for Android back", async () => {
    openLevelUp();
    const view = await render(<CelebrationModal />);
    await pass(1000);
    await act(async () => openStreakInstead());
    const back = () =>
      act(async () => view.getByTestId("streak-moment-modal").props.onRequestClose());
    await back();
    expect(closeStreakMoment).not.toHaveBeenCalled();
    await pass(310);
    await back();
    expect(closeStreakMoment).toHaveBeenCalledTimes(1);
  });
});

const platform = Platform.OS;
const setPlatform = (os: string) =>
  Object.defineProperty(Platform, "OS", { configurable: true, value: os });

/**
 * React Native lays an Android modal out without the system bars first, and only then at its real
 * size. Shown too early, the button jumps down by the height of both bars.
 */
describe("the first frame of an Android modal", () => {
  beforeEach(() => setPlatform("android"));
  afterEach(() => {
    setPlatform(platform);
    useAppStore.setState({ showLevelUpModal: false, pendingLevelUp: null });
  });
  const SCREEN = { width: 360, height: 640, scale: 2, fontScale: 1 };
  type OpenedModal = Awaited<ReturnType<typeof openModal>>;
  const layout = (view: OpenedModal, height: number) =>
    fireEvent(view.getByTestId("modal-stage"), "layout", {
      nativeEvent: { layout: { x: 0, y: 0, width: 360, height } },
    });
  const back = (view: OpenedModal) =>
    act(async () => view.getByTestId("streak-moment-modal").props.onRequestClose());

  /** Opens the native modal, before it has reported any size. */
  async function openUnmeasured() {
    Dimensions.set({ window: SCREEN, screen: SCREEN });
    const view = await openModal();
    await pass(1);
    return view;
  }

  test("nothing shows or runs until the modal has its full height", async () => {
    const view = await openUnmeasured();
    await layout(view, 568);
    await pass(100);
    expect(view.queryByTestId("streak-moment-backdrop")).toBeNull();
    await layout(view, 640);
    expect(view.getByTestId("streak-moment-backdrop")).toBeTruthy();
    await pass(736);
    expect(cues()).toEqual([]);
    await pass(32);
    expect(cues()).toEqual(["leaf"]);
  });

  test("a full height at once is not waited for", async () => {
    const view = await openUnmeasured();
    await layout(view, 640);
    expect(view.getByTestId("streak-moment-backdrop")).toBeTruthy();
  });

  test("the button is clear of the system bar from the first frame", async () => {
    const view = await openUnmeasured();
    await layout(view, 640);
    const footer = StyleSheet.flatten(view.getByTestId("streak-moment-footer").props.style);
    expect(footer.paddingBottom).toBe(48 + 10);
  });

  // Seen on a phone with three navigation buttons: the modal runs behind the bar, the app does not.
  test("the button is clear of a system bar that only the modal knows", async () => {
    mockModalBottom = 48;
    useAppStore.setState({ activeStreakMoment: makeStreakMoment() });
    const view = await render(
      <mockInsets.Provider value={{ top: 24, right: 0, bottom: 0, left: 0 }}>
        <CelebrationModal />
      </mockInsets.Provider>
    );
    await pass(10);
    await layout(view, 640);
    const footer = StyleSheet.flatten(view.getByTestId("streak-moment-footer").props.style);
    expect(footer.paddingBottom).toBe(48 + 10);
  });

  test("in landscape the button is clear of the sides, the dock runs from edge to edge", async () => {
    useAppStore.setState({ activeStreakMoment: makeStreakMoment() });
    const view = await render(
      <mockInsets.Provider value={{ top: 0, right: 48, bottom: 0, left: 32 }}>
        <StreakMomentView moment={makeStreakMoment()} onShown={jest.fn()} onLeave={jest.fn()} />
      </mockInsets.Provider>
    );
    const styleOf = (id: string) => StyleSheet.flatten(view.getByTestId(id).props.style);
    expect(styleOf("streak-moment-footer-sides")).toEqual({ paddingLeft: 32, paddingRight: 48 });
    const dock = styleOf("streak-moment-footer");
    expect(dock).toMatchObject({ paddingHorizontal: 16 });
    expect(dock.backgroundColor).toBe(styleOf("streak-moment-backdrop").backgroundColor);
    expect(dock.marginLeft ?? dock.marginHorizontal).toBeUndefined();
  });

  test("in split screen the second size is the real one, however small", async () => {
    const view = await openUnmeasured();
    await layout(view, 568);
    await layout(view, 300);
    expect(view.getByTestId("streak-moment-backdrop")).toBeTruthy();
  });

  test.each([[null], [568]])("with only the height %s it still appears in time", async (height) => {
    const view = await openUnmeasured();
    if (height) await layout(view, height);
    await pass(200);
    expect(view.queryByTestId("streak-moment-backdrop")).toBeNull();
    await pass(50);
    expect(view.getByTestId("streak-moment-backdrop")).toBeTruthy();
    await pass(310);
    await back(view);
    expect(closeStreakMoment).toHaveBeenCalledTimes(1);
  });

  test("the 300 ms against a double tap start when the screen is visible", async () => {
    const view = await openUnmeasured();
    await pass(240);
    await back(view);
    await layout(view, 640);
    await pass(290);
    await back(view);
    expect(closeStreakMoment).not.toHaveBeenCalled();
    await pass(20);
    await back(view);
    expect(closeStreakMoment).toHaveBeenCalledTimes(1);
  });

  test("the level-up waits as well, and back cannot close it unseen", async () => {
    Dimensions.set({ window: SCREEN, screen: SCREEN });
    useAppStore.setState({
      showLevelUpModal: true,
      pendingLevelUp: { fromLevel: 1, toLevel: 2, tier: LEVEL_TIERS[0], totalXp: 100 },
    });
    const view = await render(<CelebrationModal />);
    await pass(1);
    await layout(view, 568);
    const pressBack = () =>
      act(async () => view.getByTestId("level-up-modal").props.onRequestClose());
    await pressBack();
    expect(closeLevelUp).not.toHaveBeenCalled();
    expect(view.queryByTestId("level-up-backdrop")).toBeNull();
    await layout(view, 640);
    expect(view.getByTestId("level-up-backdrop")).toBeTruthy();
    await pressBack();
    expect(closeLevelUp).toHaveBeenCalledTimes(1);
  });
});

/**
 * An Android dialog copies the color of the status bar icons once, when it opens. The keyboard
 * library only changes the window below it afterwards, so the style has to be there first.
 */
describe("status bar icons over an Android modal", () => {
  beforeEach(() => setPlatform("android"));
  afterEach(() => {
    setPlatform(platform);
    useAppStore.setState({ showLevelUpModal: false, pendingLevelUp: null });
  });
  const style = () => mockStatusBar.mock.lastCall?.[0].style;
  const levelUp = {
    showLevelUpModal: true,
    pendingLevelUp: { fromLevel: 1, toLevel: 2, tier: LEVEL_TIERS[0], totalXp: 100 },
  };

  test("the level-up asks for light icons before its modal opens", async () => {
    useAppStore.setState(levelUp);
    const view = await render(<CelebrationModal />);
    expect(style()).toBe("light");
    expect(view.queryByTestId("level-up-modal")).toBeNull();
    await pass(1);
    expect(view.getByTestId("level-up-modal")).toBeTruthy();
  });

  test("the streak after it opens its own modal once the icons are dark again", async () => {
    useAppStore.setState(levelUp);
    const view = await render(<CelebrationModal />);
    await pass(1);
    await act(async () =>
      useAppStore.setState({
        showLevelUpModal: false,
        pendingLevelUp: null,
        activeStreakMoment: makeStreakMoment(FIRST_DAY),
      })
    );
    expect(style()).toBe("dark");
    expect(view.queryByTestId("streak-moment-modal")).toBeNull();
    await pass(1);
    expect(view.getByTestId("streak-moment-modal")).toBeTruthy();
  });

  test("a second celebration waits again", async () => {
    useAppStore.setState(levelUp);
    const view = await render(<CelebrationModal />);
    await pass(1);
    await act(async () => useAppStore.setState({ showLevelUpModal: false, pendingLevelUp: null }));
    await act(async () => useAppStore.setState(levelUp));
    expect(view.queryByTestId("level-up-modal")).toBeNull();
    await pass(1);
    expect(view.getByTestId("level-up-modal")).toBeTruthy();
  });
});

describe("haptics on the clock of the animation", () => {
  test.each([
    ["daily", {}, ["leaf", "check"]],
    ["first day", FIRST_DAY, ["leaf", "check"]],
    ["milestone", WEEK, ["leaf", "check", "milestone"]],
  ])("%s plays its full score once", async (_name, moment, expected) => {
    const view = await openModal(moment);
    await pass(1700);
    await view.rerender(<CelebrationModal />);
    await pass(1500);
    expect(cues()).toEqual(expected);
  });

  test("the daily leaf waits for 750 ms", async () => {
    await openModal();
    await pass(736);
    expect(cues()).toEqual([]);
    await pass(32);
    expect(cues()).toEqual(["leaf"]);
  });

  test.each([
    ["daily", {}],
    ["first day", FIRST_DAY],
    ["milestone", WEEK],
  ])("Doorgaan at 500 ms cancels every pulse of the %s version", async (_name, moment) => {
    const view = await openModal(moment);
    await pass(500);
    await fireEvent.press(view.getByTestId("streak-moment-continue-btn"));
    expect(closeStreakMoment).toHaveBeenCalledTimes(1);
    await pass(3000);
    expect(cues()).toEqual([]);
  });

  test("a pulse already on its way to the JS thread dies with the screen", async () => {
    const underway: (() => void)[] = [];
    jest
      .mocked(scheduleOnRN)
      .mockImplementation(
        ((fn: (...args: unknown[]) => void, ...args: unknown[]) =>
          void underway.push(() => fn(...args))) as never
      );
    try {
      const view = await openModal();
      await pass(768);
      expect(underway).toHaveLength(1);
      await fireEvent.press(view.getByTestId("streak-moment-continue-btn"));
      underway.forEach((run) => run());
      expect(cues()).toEqual([]);
    } finally {
      jest
        .mocked(scheduleOnRN)
        .mockImplementation(((fn: (...args: unknown[]) => void, ...args: unknown[]) =>
          fn(...args)) as never);
    }
  });

  test("leaving the app cancels the rest, also after coming back", async () => {
    await openModal(WEEK);
    await pass(1700);
    await act(async () => appStateListeners.forEach((listen) => listen("background")));
    await act(async () => appStateListeners.forEach((listen) => listen("active")));
    await pass(1500);
    expect(cues()).toEqual(["leaf"]);
  });

  test.each([
    ["daily", {}, ["check"]],
    ["milestone", WEEK, ["milestone"]],
  ])("reduced motion: %s has one pulse and the end pose", async (_name, moment, expected) => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    const view = await openModal(moment);
    await pass(3000);
    expect(cues()).toEqual(expected);
    const leaf = StyleSheet.flatten(view.getByTestId("branch-new-leaf", HIDDEN).props.style);
    expect(leaf.transform).toContainEqual({ scale: 1 });
  });
});

describe("small screens and large text", () => {
  test.each([
    [360, 640, 1, 184],
    [320, 568, 1, 148],
    [360, 640, 1.3, 120],
    [320, 568, 2, 120],
  ])("%i x %i at %d: a scene of %i", async (width, height, fontScale, sceneHeight) => {
    setWindow(width, height, fontScale);
    const view = await openModal(YEAR);
    const scene = StyleSheet.flatten(view.getByTestId("olive-branch", HIDDEN).props.style);
    expect(scene.height).toBe(sceneHeight);
    const isBubble = fontScale < 1.3;
    expect(view.queryByTestId("streak-moment-bubble") !== null).toBe(isBubble);
    expect(view.getByTestId("streak-moment-message").props.numberOfLines).toBeUndefined();
  });

  test("enlarged text has no fixed line height, which cuts off descenders on Android", async () => {
    setWindow(320, 568, 2);
    const view = await openModal();
    const caption = view.getByText(/in je reeks$/);
    for (const label of [caption, view.getByTestId("streak-moment-message")]) {
      expect(StyleSheet.flatten(label.props.style).lineHeight).toBeUndefined();
    }
  });

  test.each([
    [1, 88],
    [1.29, 88],
    [1.3, 72],
    [2, 72],
  ])("at %d the number is %i and its window is high enough", async (fontScale, size) => {
    setWindow(360, 640, fontScale);
    const view = await openModal(YEAR);
    const number = StyleSheet.flatten(view.getByTestId("streak-moment-number", HIDDEN).props.style);
    expect(number.fontSize).toBe(size);
    expect(number.lineHeight).toBe(size + 4);
  });

  test.each([
    [1, 20],
    [1.3, 18],
    [2, 18],
  ])("at %d the caption is %i, so it stays on one line at 320dp", async (fontScale, size) => {
    setWindow(320, 568, fontScale);
    const view = await openModal(YEAR);
    const caption = view.getByText("dagen in je reeks");
    expect(StyleSheet.flatten(caption.props.style).fontSize).toBe(size);
  });

  test.each([
    [412, 915],
    [360, 640],
  ])("at %i x %i the tail stays under a short bubble", async (width, height) => {
    setWindow(width, height);
    const view = await openModal({ currentStreak: 13 });
    const styleOf = (id: string) => StyleSheet.flatten(view.getByTestId(id).props.style);
    const tail = styleOf("streak-moment-bubble-tail");
    const bubble = styleOf("streak-moment-bubble");
    // The tail is centered with a left margin, so it stands half that margin right of the middle.
    const tailEnd = Number(tail.marginLeft) / 2 + Number(tail.width) / Math.SQRT2;
    const straightEdge = Number(bubble.minWidth) / 2 - Number(bubble.borderRadius);
    expect(straightEdge).toBeGreaterThanOrEqual(tailEnd);
    expect(Number(bubble.minWidth)).toBeLessThanOrEqual(width - 32);
  });

  test("large text reads number, caption, week, and only then the sentence", async () => {
    setWindow(320, 568, 2);
    const view = await openModal({ currentStreak: 6 });
    const drawn = JSON.stringify(view.toJSON());
    const order = ["dagen in je reeks", "streak-week-row", "streak-moment-message"];
    const places = order.map((part) => drawn.indexOf(part));
    expect(places[0]).toBeGreaterThan(-1);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    const message = StyleSheet.flatten(view.getByTestId("streak-moment-message").props.style);
    expect(message).toMatchObject({ fontFamily: SURAYT_FONTS.latinRegular, marginTop: 12 });
  });

  test("scrolled content never runs under the status bar", async () => {
    setWindow(320, 568, 2);
    const view = await openModal(YEAR);
    const scroll = view.getByTestId("streak-moment-scroll");
    expect(StyleSheet.flatten(scroll.props.style).marginTop).toBe(24);
    const content = StyleSheet.flatten(scroll.props.contentContainerStyle);
    expect(content.paddingTop).toBeLessThan(24);
  });

  test.each([
    [5, -24],
    [30, 0],
  ])("on day %i the scene moves up by %i", async (currentStreak, marginTop) => {
    const view = await openModal({ currentStreak });
    const area = StyleSheet.flatten(view.getByTestId("streak-moment-scene").props.style);
    expect(area.marginTop).toBeCloseTo(marginTop, 5);
  });

  test("flying leaves pass behind the bubble, so its text stays readable", async () => {
    const view = await openModal(FIRST_DAY);
    const area = StyleSheet.flatten(view.getByTestId("streak-moment-bubble").parent?.props.style);
    expect(area.zIndex).toBe(1);
  });

  test("the button stays below the scrolling part, above the navigation bar", async () => {
    setWindow(320, 568, 2);
    const view = await openModal(YEAR);
    const scroll = within(view.getByTestId("streak-moment-scroll"));
    expect(scroll.getByTestId("streak-moment-message")).toBeTruthy();
    expect(scroll.getByTestId("streak-week-row")).toBeTruthy();
    expect(scroll.queryByTestId("streak-moment-continue-btn")).toBeNull();
    const button = StyleSheet.flatten(view.getByTestId("streak-moment-continue-btn").props.style);
    expect(button.minHeight).toBeGreaterThanOrEqual(48);
  });
});

describe.each(["light", "dark"] as const)("contrast of what is drawn (%s)", (mode) => {
  const theme = buildSuryoyeTheme(mode);
  const over = (color: string, surface: string) =>
    `#${parseColorOver(color, surface)
      .map((channel) => channel.toString(16).padStart(2, "0"))
      .join("")}`;

  async function drawEnd() {
    useAppStore.setState({ themeMode: mode });
    const view = await openModal({ currentStreak: 5, coveredDates: ["2027-01-19"] });
    await pass(2000);
    await view.rerender(<CelebrationModal />);
    const styleOf = (id: string) => StyleSheet.flatten(view.getByTestId(id, HIDDEN).props.style);
    return { view, styleOf, page: String(styleOf("streak-moment-backdrop").backgroundColor) };
  }

  test("the page, the status bar, the number, and the texts", async () => {
    const { view, styleOf, page } = await drawEnd();
    expect(page).toBe(theme.background);
    expect(mockStatusBar.mock.lastCall?.[0].style).toBe(mode === "dark" ? "light" : "dark");
    expect(styleOf("streak-moment-number")).toMatchObject({
      color: theme.saffronText,
      fontSize: 88,
    });
    const caption = StyleSheet.flatten(view.getByText("dagen in je reeks").props.style);
    for (const ink of [styleOf("streak-moment-number").color, caption.color]) {
      expect(contrastRatio(String(ink), page)).toBeGreaterThanOrEqual(4.5);
    }
    // The bubble is its own surface.
    const bubble = over(String(styleOf("streak-moment-bubble").backgroundColor), page);
    const message = String(styleOf("streak-moment-message").color);
    expect(contrastRatio(message, bubble)).toBeGreaterThanOrEqual(4.5);
  });

  test("the sun lies behind the branch without hiding it", async () => {
    const { styleOf, page } = await drawEnd();
    const sun = styleOf("branch-sun");
    const [r, g, b] = parseColorOver(theme.saffron, page);
    const glow = over(`rgba(${r}, ${g}, ${b}, ${Number(sun.opacity)})`, page);
    expect(glow).not.toBe(page);
    expect(contrastRatio(theme.oliveIndicator, glow)).toBeGreaterThanOrEqual(3);
  });

  test("every day of the week row stands out with more than its color", async () => {
    const { view, styleOf, page } = await drawEnd();
    const colorOf = (iso: string) =>
      over(String(styleOf(`streak-day-dot-${iso}`).backgroundColor ?? page), page);
    const iconOf = (iso: string, id: string) =>
      String(within(view.getByTestId(`streak-day-${iso}`)).getByTestId(id, HIDDEN).props.color);
    const marks = [
      ["2027-01-15", "streak-day-check", theme.onOlive],
      ["2027-01-19", "streak-day-rest", theme.oliveText],
      ["2027-01-20", "streak-day-check", theme.onSaffron],
    ] as const;
    for (const [iso, id, ink] of marks) {
      expect(iconOf(iso, id)).toBe(ink);
      expect(contrastRatio(ink, colorOf(iso))).toBeGreaterThanOrEqual(3);
    }
    const earlier = styleOf("streak-day-dot-2027-01-15");
    if (mode === "dark") {
      expect(earlier).toMatchObject({ borderWidth: 2, borderColor: theme.oliveIndicator });
      expect(contrastRatio(theme.oliveIndicator, page)).toBeGreaterThanOrEqual(3);
    } else {
      expect(earlier.borderWidth).toBeUndefined();
    }
    const today = styleOf("streak-day-dot-2027-01-20");
    expect(today).toMatchObject({ borderWidth: 2, borderColor: theme.goldBorder });
    const coming = styleOf("streak-day-dot-2027-01-21");
    expect(coming).toMatchObject({ borderWidth: 2, borderColor: theme.railCompleted });
    for (const border of [today.borderColor, coming.borderColor]) {
      expect(contrastRatio(String(border), page)).toBeGreaterThanOrEqual(3);
    }
  });
});
