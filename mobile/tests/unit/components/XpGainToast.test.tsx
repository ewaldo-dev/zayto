import { act, render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { resolveXpToastTier, XpGainToast } from "../../../src/components/shell/XpGainToast";
import { LEVEL_TIERS } from "../../../src/engine/levels";
import { useAppStore } from "../../../src/store/useAppStore";
import { SURYOYE_PALETTE } from "../../../src/theme/colors";

const mockCancelAnimation = jest.fn();
const mockSparkles = jest.fn((_props: { size?: number; color?: string }) => null);
let mockReducedMotion = false;

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 20, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("lucide-react-native", () => ({
  Sparkles: (props: { size?: number; color?: string }) => mockSparkles(props),
}));

jest.mock("react-native-reanimated", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: (comp: unknown) => comp },
    Easing: {
      in: (fn: unknown) => fn,
      out: (fn: unknown) => fn,
      cubic: (v: number) => v,
      quad: (v: number) => v,
    },
    cancelAnimation: (...args: unknown[]) => mockCancelAnimation(...args),
    runOnJS: (fn: (...args: unknown[]) => unknown) => fn,
    useAnimatedStyle: (fn: () => Record<string, unknown>) => fn(),
    useReducedMotion: () => mockReducedMotion,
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
    mockReducedMotion = false;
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

  test("renders containerless floating goldText typography with halo and no pill chrome", async () => {
    await act(async () => {
      useAppStore.getState().emitXpGain(5);
    });

    const { getByTestId, getByText } = await render(<XpGainToast />);
    const overlay = getByTestId("xp-gain-toast-overlay", { includeHiddenElements: true });
    expect(overlay.props.pointerEvents).toBe("none");

    const overlayStyle = StyleSheet.flatten(overlay.props.style);
    expect(overlayStyle.top).toBe(74);
    expect(overlayStyle.right).toBe(18);

    const content = getByTestId("xp-gain-toast-content", { includeHiddenElements: true });
    const contentStyle = StyleSheet.flatten(content.props.style);
    expect(contentStyle.backgroundColor).toBeUndefined();
    expect(contentStyle.borderWidth).toBeUndefined();
    expect(contentStyle.borderRadius).toBeUndefined();
    expect(contentStyle.elevation).toBeUndefined();

    const label = getByText("+5 XP", { includeHiddenElements: true });
    const labelStyle = StyleSheet.flatten(label.props.style);
    expect(labelStyle.color).toBe(SURYOYE_PALETTE.light.goldText);
    expect(labelStyle.textShadowColor).toBe(SURYOYE_PALETTE.light.background);
    expect(labelStyle.textShadowRadius).toBe(4);
    expect(mockSparkles).toHaveBeenLastCalledWith(
      expect.objectContaining({ size: 13, color: SURYOYE_PALETTE.light.goldText })
    );
  });

  test("scales typography and icon across light (+5), medium (+10), and combo (+13) tiers", async () => {
    expect(resolveXpToastTier(5, 1)).toMatchObject({
      tier: "light",
      fontSize: 15,
      iconSize: 13,
      enterScale: 0.85,
      holdMs: 650,
    });
    expect(resolveXpToastTier(10, 1)).toMatchObject({
      tier: "medium",
      fontSize: 17,
      iconSize: 15,
      enterScale: 0.78,
      holdMs: 720,
    });
    expect(resolveXpToastTier(13, 2)).toMatchObject({
      tier: "combo",
      fontSize: 18,
      iconSize: 16,
      pulsePeakScale: 1.15,
      enterTranslateY: 0,
      exitTranslateY: -20,
      holdMs: 800,
    });
    expect(resolveXpToastTier(15, 1)).toMatchObject({
      tier: "combo",
      fontSize: 18,
      iconSize: 16,
      holdMs: 800,
    });

    // Light tier (+5)
    await act(async () => {
      useAppStore.getState().emitXpGain(5);
    });
    const { getByText } = await render(<XpGainToast />);
    expect(
      StyleSheet.flatten(getByText("+5 XP", { includeHiddenElements: true }).props.style)
    ).toMatchObject({
      fontSize: 15,
    });
    expect(mockSparkles).toHaveBeenLastCalledWith(expect.objectContaining({ size: 13 }));

    // Medium tier (+10 fresh)
    await act(async () => {
      useAppStore.setState({ xpGainEvent: null });
      useAppStore.getState().emitXpGain(10);
    });
    expect(
      StyleSheet.flatten(getByText("+10 XP", { includeHiddenElements: true }).props.style)
    ).toMatchObject({
      fontSize: 17,
    });
    expect(mockSparkles).toHaveBeenLastCalledWith(expect.objectContaining({ size: 15 }));

    // Combo tier (accumulated +5 -> +13)
    await act(async () => {
      useAppStore.setState({ xpGainEvent: null });
      useAppStore.getState().emitXpGain(5);
      useAppStore.getState().emitXpGain(8);
    });
    expect(
      StyleSheet.flatten(getByText("+13 XP", { includeHiddenElements: true }).props.style)
    ).toMatchObject({
      fontSize: 18,
    });
    expect(mockSparkles).toHaveBeenLastCalledWith(expect.objectContaining({ size: 16 }));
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
    expect(queryByTestId("xp-gain-toast-content", { includeHiddenElements: true })).not.toBeNull();

    // Matching callback clears cleanly
    await act(async () => {
      useAppStore.getState().clearXpGain(second!.id, second!.pulseSeq);
    });
    expect(queryByTestId("xp-gain-toast-content", { includeHiddenElements: true })).toBeNull();
  });

  test("clears after tier holdMs when reduced motion is enabled", async () => {
    jest.useFakeTimers();
    mockReducedMotion = true;
    try {
      await act(async () => {
        useAppStore.getState().emitXpGain(5);
      });
      const { queryByTestId } = await render(<XpGainToast />);
      expect(
        queryByTestId("xp-gain-toast-content", { includeHiddenElements: true })
      ).not.toBeNull();

      await act(async () => {
        jest.advanceTimersByTime(650);
      });
      expect(queryByTestId("xp-gain-toast-content", { includeHiddenElements: true })).toBeNull();
    } finally {
      jest.useRealTimers();
    }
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
    expect(queryByTestId("xp-gain-toast-content", { includeHiddenElements: true })).toBeNull();

    await act(async () => {
      useAppStore.getState().emitXpGain(10);
    });
    expect(useAppStore.getState().xpGainEvent).toBeNull();
    expect(queryByTestId("xp-gain-toast-content", { includeHiddenElements: true })).toBeNull();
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
