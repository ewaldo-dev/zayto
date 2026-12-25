import { act, render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { XpGainToast } from "../../../src/components/suryoye-ui/XpGainToast";
import { LEVEL_TIERS } from "../../../src/engine/levels";
import { useAppStore } from "../../../src/store/useAppStore";
import { SURYOYE_PALETTE } from "../../../src/theme/colors";

const mockCancelAnimation = jest.fn();

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 20, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("lucide-react-native", () => ({
  Sparkles: () => null,
}));

jest.mock("react-native-reanimated", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    __esModule: true,
    default: { View },
    Easing: {
      in: (fn: unknown) => fn,
      out: (fn: unknown) => fn,
      cubic: (v: number) => v,
      quad: (v: number) => v,
    },
    cancelAnimation: (...args: unknown[]) => mockCancelAnimation(...args),
    runOnJS: (fn: (...args: unknown[]) => unknown) => fn,
    useAnimatedStyle: (fn: () => Record<string, unknown>) => fn(),
    useReducedMotion: () => false,
    useSharedValue: (initial: number) => ({ value: initial }),
    withDelay: (_delay: number, next: unknown) => next,
    withSequence: (...steps: unknown[]) => steps[steps.length - 1],
    withSpring: (toValue: number) => toValue,
    withTiming: (toValue: number) => toValue,
  };
});

describe("XpGainToast", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({
      themeMode: "light",
      xpGainEvent: null,
      pendingLevelUp: null,
      showLevelUpModal: false,
    });
  });

  test("renders nothing when xpGainEvent is null or non-positive", async () => {
    const { queryByTestId } = await render(<XpGainToast />);
    expect(queryByTestId("xp-gain-toast-overlay", { includeHiddenElements: true })).toBeNull();

    await act(async () => {
      useAppStore.getState().emitXpGain(0);
      useAppStore.getState().emitXpGain(-5);
    });
    expect(queryByTestId("xp-gain-toast-overlay", { includeHiddenElements: true })).toBeNull();
  });

  test("renders warm gold non-blocking pill below topbar on the right", async () => {
    await act(async () => {
      useAppStore.getState().emitXpGain(5);
    });

    const { getByTestId, getByText } = await render(<XpGainToast />);
    const overlay = getByTestId("xp-gain-toast-overlay", { includeHiddenElements: true });
    expect(overlay.props.pointerEvents).toBe("none");

    const overlayStyle = StyleSheet.flatten(overlay.props.style);
    expect(overlayStyle.top).toBe(76);
    expect(overlayStyle.right).toBe(16);

    const pill = getByTestId("xp-gain-toast-pill", { includeHiddenElements: true });
    const pillStyle = StyleSheet.flatten(pill.props.style);
    expect(pillStyle.backgroundColor).toBe(SURYOYE_PALETTE.light.gold);
    expect(pillStyle.borderColor).toBe(SURYOYE_PALETTE.light.goldBorder);

    const label = getByText("+5 XP", { includeHiddenElements: true });
    const labelStyle = StyleSheet.flatten(label.props.style);
    expect(labelStyle.color).toBe(SURYOYE_PALETTE.light.onGold);
  });

  test("accumulates rapid XP gains and ignores stale clearXpGain callbacks", async () => {
    await act(async () => {
      useAppStore.getState().emitXpGain(5);
    });
    const first = useAppStore.getState().xpGainEvent;
    expect(first).not.toBeNull();

    const { getByText, queryByTestId } = await render(<XpGainToast />);
    expect(getByText("+5 XP", { includeHiddenElements: true })).toBeTruthy();

    await act(async () => {
      useAppStore.getState().emitXpGain(8);
    });
    const second = useAppStore.getState().xpGainEvent;
    expect(second?.id).toBe(first?.id);
    expect(second?.pulseSeq).toBe(2);
    expect(second?.amount).toBe(13);
    expect(getByText("+13 XP", { includeHiddenElements: true })).toBeTruthy();

    // Stale callback from pulse 1 must not clear pulse 2
    await act(async () => {
      useAppStore.getState().clearXpGain(first!.id, first!.pulseSeq);
    });
    expect(queryByTestId("xp-gain-toast-pill", { includeHiddenElements: true })).not.toBeNull();

    // Matching callback clears cleanly
    await act(async () => {
      useAppStore.getState().clearXpGain(second!.id, second!.pulseSeq);
    });
    expect(queryByTestId("xp-gain-toast-pill", { includeHiddenElements: true })).toBeNull();
  });

  test("suppresses toast only when LevelUpModal opens immediately, not on silent queue", async () => {
    const levelEvent = {
      fromLevel: 1,
      toLevel: 2,
      tier: LEVEL_TIERS[0],
      totalXp: 95,
    };

    // Silent queue must still allow +XP toast
    await act(async () => {
      useAppStore.getState().queueLevelUp(levelEvent, false);
      useAppStore.getState().emitXpGain(5);
    });
    const { queryByTestId, getByText } = await render(<XpGainToast />);
    expect(getByText("+5 XP", { includeHiddenElements: true })).toBeTruthy();

    // Immediate LevelUpModal clears and suppresses toast
    await act(async () => {
      useAppStore.getState().queueLevelUp(levelEvent, true);
    });
    expect(queryByTestId("xp-gain-toast-pill", { includeHiddenElements: true })).toBeNull();

    await act(async () => {
      useAppStore.getState().emitXpGain(10);
    });
    expect(useAppStore.getState().xpGainEvent).toBeNull();
    expect(queryByTestId("xp-gain-toast-pill", { includeHiddenElements: true })).toBeNull();
  });

  test("cancels running animations on unmount", async () => {
    await act(async () => {
      useAppStore.getState().emitXpGain(5);
    });
    const { unmount } = await render(<XpGainToast />);
    mockCancelAnimation.mockClear();

    await unmount();
    expect(mockCancelAnimation).toHaveBeenCalledTimes(3);
  });
});
