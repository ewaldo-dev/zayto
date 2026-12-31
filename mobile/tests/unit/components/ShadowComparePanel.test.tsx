import { fireEvent, render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { ShadowComparePanel } from "../../../src/components/exercises/ShadowComparePanel";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme, ThemeMode } from "../../../src/theme/colors";
import { contrastRatio } from "../../helpers/contrast";

const mockUseReducedMotion = jest.fn(() => false);
const mockCancelAnimation = jest.fn();
const mockCheckIcon = jest.fn((_props: { color?: string }) => null);
const mockMicIcon = jest.fn((_props: { color?: string }) => null);

jest.mock("react-native-reanimated", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    __esModule: true,
    default: {
      View,
      createAnimatedComponent: (Component: unknown) => Component,
    },
    Easing: {
      linear: (v: number) => v,
      in: (fn: unknown) => fn,
      out: (fn: unknown) => fn,
      cubic: (v: number) => v,
      quad: (v: number) => v,
    },
    cancelAnimation: (...args: unknown[]) => mockCancelAnimation(...args),
    useAnimatedStyle: (fn: () => Record<string, unknown>) => fn(),
    useReducedMotion: () => mockUseReducedMotion(),
    useSharedValue: (initial: number) => {
      const sv = {
        value: initial,
        get: () => sv.value,
        set: (next: number) => {
          sv.value = next;
        },
      };
      return sv;
    },
    withTiming: (toValue: number) => toValue,
  };
});

jest.mock("lucide-react-native", () => ({
  ArrowRight: () => null,
  Bookmark: () => null,
  Check: (props: { color?: string }) => mockCheckIcon(props),
  Mic: (props: { color?: string }) => mockMicIcon(props),
  RotateCcw: () => null,
  Volume2: () => null,
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));

describe("ShadowComparePanel", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseReducedMotion.mockReturnValue(false);
    useAppStore.setState({ themeMode: "light" });
  });

  test("declutters the compare card and wires Native, Jouw stem, Opnieuw opnemen, and evaluation CTAs with single haptics", async () => {
    const haptics = jest.requireMock("../../../src/core/utils/hapticsUtils");
    const onPlayNative = jest.fn();
    const onPlayUser = jest.fn();
    const onRetry = jest.fn();
    const onNeedsPractice = jest.fn();
    const onComplete = jest.fn();

    const { getByTestId, getByText, queryByText, queryByTestId } = await render(
      <ShadowComparePanel
        playbackPhase="idle"
        hasHeardOwnVoice
        kinestheticCheckNl="Houd je lippen ontspannen voor de zachte klank."
        doneLabelNl="Klinkt goed"
        needsPracticeLabelNl="Bewaar voor later"
        onPlayNative={onPlayNative}
        onPlayUser={onPlayUser}
        onRetry={onRetry}
        onNeedsPractice={onNeedsPractice}
        onComplete={onComplete}
      />
    );

    // Removed clutter elements must stay absent.
    expect(queryByText("Vergelijken")).toBeNull();
    expect(queryByText("Vergelijk opnieuw")).toBeNull();
    expect(queryByText(/Tik op Jouw stem/)).toBeNull();
    expect(queryByTestId("shadow-phase-status")).toBeNull();
    expect(queryByTestId("shadow-rail-progress")).toBeNull();
    expect(queryByTestId("shadow-inline-divider")).toBeNull();

    const tipNode = getByText("Houd je lippen ontspannen voor de zachte\u00A0klank.");
    expect(tipNode.props.textBreakStrategy).toBe("balanced");
    expect(tipNode.props.android_hyphenationFrequency).toBe("none");

    await fireEvent.press(getByTestId("shadow-rail-native"));
    expect(onPlayNative).toHaveBeenCalledTimes(1);
    // The audio manager already gives haptic feedback for the native clip.
    expect(haptics.triggerSelectionHaptic).not.toHaveBeenCalled();
    expect(getByText("Jouw stem").props.numberOfLines).toBeUndefined();

    await fireEvent.press(getByTestId("shadow-rail-user"));
    expect(onPlayUser).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByTestId("shadow-rerecord-btn"));
    expect(onRetry).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByTestId("shadow-eval-save-btn"));
    expect(onNeedsPractice).toHaveBeenCalledTimes(1);

    expect(haptics.triggerSelectionHaptic).toHaveBeenCalledTimes(3);

    await fireEvent.press(getByTestId("shadow-eval-complete-btn"));
    expect(onComplete).toHaveBeenCalledTimes(1);
    // The app did not judge the speech, so it does not get the success pattern.
    expect(haptics.triggerSelectionHaptic).toHaveBeenCalledTimes(4);
    expect(haptics.triggerNotificationHaptic).not.toHaveBeenCalled();
  });

  test("gates Klinkt goed on hasHeardOwnVoice with 0px border jump, keeps Opnieuw opnemen and Bewaar voor later active, and prompts on interrupted idle", async () => {
    const theme = buildSuryoyeTheme("light");
    const onComplete = jest.fn();
    const onNeedsPractice = jest.fn();
    const onRetry = jest.fn();
    const baseProps = {
      doneLabelNl: "Klinkt goed",
      needsPracticeLabelNl: "Bewaar voor later",
      onPlayNative: jest.fn(),
      onPlayUser: jest.fn(),
      onRetry,
      onNeedsPractice,
      onComplete,
    };

    const { getByTestId, getByText, rerender } = await render(
      <ShadowComparePanel {...baseProps} playbackPhase="native" hasHeardOwnVoice={false} />
    );

    const lockedBtn = getByTestId("shadow-eval-complete-btn");
    const lockedStyle = StyleSheet.flatten(lockedBtn.props.style);
    expect(lockedBtn.props.accessibilityState).toEqual({ disabled: true, busy: false });
    expect(lockedBtn.props.accessibilityHint).toBe("Luister eerst naar je eigen stem");
    expect(lockedStyle.backgroundColor).toBe(theme.disabledSurface);
    expect(lockedStyle.borderColor).toBe(theme.disabledSurface);
    expect(lockedStyle.borderWidth).toBe(1.5);
    expect(StyleSheet.flatten(getByText("Klinkt goed").props.style).color).toBe(theme.textMuted);

    // Pressing disabled Klinkt goed does nothing.
    await fireEvent.press(lockedBtn);
    expect(onComplete).not.toHaveBeenCalled();

    // Opnieuw opnemen and Bewaar voor later stay immediately usable while listening.
    await fireEvent.press(getByTestId("shadow-rerecord-btn"));
    await fireEvent.press(getByTestId("shadow-eval-save-btn"));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onNeedsPractice).toHaveBeenCalledTimes(1);

    // Interrupted before hearing own voice -> idle shows Mic icon + explicit guidance label.
    mockCheckIcon.mockClear();
    mockMicIcon.mockClear();
    await rerender(
      <ShadowComparePanel {...baseProps} playbackPhase="idle" hasHeardOwnVoice={false} />
    );
    expect(getByText("Luister eerst naar je stem")).toBeTruthy();
    expect(mockCheckIcon).not.toHaveBeenCalled();
    expect(mockMicIcon.mock.calls.length).toBeGreaterThanOrEqual(2);

    // Once own voice finishes -> unlocks into solid olive with identical 1.5 borderWidth.
    await rerender(<ShadowComparePanel {...baseProps} playbackPhase="idle" hasHeardOwnVoice />);
    const unlockedBtn = getByTestId("shadow-eval-complete-btn");
    const unlockedStyle = StyleSheet.flatten(unlockedBtn.props.style);
    expect(unlockedBtn.props.accessibilityState).toEqual({ disabled: false, busy: false });
    expect(unlockedStyle.backgroundColor).toBe(theme.olive);
    expect(unlockedStyle.borderColor).toBe(theme.olive);
    expect(unlockedStyle.borderWidth).toBe(1.5);

    await fireEvent.press(unlockedBtn);
    expect(onComplete).toHaveBeenCalledTimes(1);

    // Manual replay after hearing own voice keeps Klinkt goed unlocked and solid.
    await rerender(<ShadowComparePanel {...baseProps} playbackPhase="native" hasHeardOwnVoice />);
    expect(
      StyleSheet.flatten(getByTestId("shadow-eval-complete-btn").props.style).backgroundColor
    ).toBe(theme.olive);
  });

  test.each<ThemeMode>(["light", "dark"])(
    "keeps the locked instruction readable in %s mode",
    async (mode) => {
      useAppStore.setState({ themeMode: mode });
      const { getByTestId, getByText } = await render(
        <ShadowComparePanel
          playbackPhase="idle"
          hasHeardOwnVoice={false}
          doneLabelNl="Klinkt goed"
          onPlayNative={jest.fn()}
          onPlayUser={jest.fn()}
          onRetry={jest.fn()}
          onNeedsPractice={jest.fn()}
          onComplete={jest.fn()}
        />
      );
      const ink = StyleSheet.flatten(getByText("Luister eerst naar je stem").props.style).color;
      const surface = StyleSheet.flatten(
        getByTestId("shadow-eval-complete-btn").props.style
      ).backgroundColor;
      expect(contrastRatio(String(ink), String(surface))).toBeGreaterThanOrEqual(4.5);
    }
  );

  test.each<ThemeMode>(["light", "dark"])(
    "uses strictly neutral tokens on the A/B rail and ghost styling on secondary CTA in %s mode",
    async (mode) => {
      useAppStore.setState({ themeMode: mode });
      const theme = buildSuryoyeTheme(mode);
      const forbidden = [theme.primary, theme.olive, theme.gold];

      const { getByTestId, getByText } = await render(
        <ShadowComparePanel
          playbackPhase="native"
          hasHeardOwnVoice={false}
          doneLabelNl="Klinkt goed"
          needsPracticeLabelNl="Bewaar voor later"
          onPlayNative={jest.fn()}
          onPlayUser={jest.fn()}
          onRetry={jest.fn()}
          onNeedsPractice={jest.fn()}
          onComplete={jest.fn()}
        />
      );

      const railStyle = StyleSheet.flatten(getByTestId("shadow-segmented-rail").props.style);
      const thumbStyle = StyleSheet.flatten(getByTestId("shadow-rail-thumb").props.style);
      const arrowSlotStyle = StyleSheet.flatten(
        getByTestId("shadow-rail-arrow-slot", { includeHiddenElements: true }).props.style
      );

      expect(arrowSlotStyle.width).toBe(20);

      for (const color of forbidden) {
        expect(railStyle.backgroundColor).not.toBe(color);
        expect(railStyle.borderColor).not.toBe(color);
        expect(thumbStyle.backgroundColor).not.toBe(color);
        expect(thumbStyle.borderColor).not.toBe(color);
      }

      const saveBtnStyle = StyleSheet.flatten(getByTestId("shadow-eval-save-btn").props.style);
      expect(saveBtnStyle.backgroundColor).toBe("transparent");
      expect(saveBtnStyle.borderWidth).toBe(0);
      expect(saveBtnStyle.minHeight).toBeGreaterThanOrEqual(48);

      const saveLabelStyle = StyleSheet.flatten(getByText("Bewaar voor later").props.style);
      expect(saveLabelStyle.color).toBe(theme.textPrimary);
    }
  );

  test("keeps Klaar unlocked in reference mode (!onNeedsPractice) and renders Nog eens ghost button", async () => {
    const onRetry = jest.fn();
    const onComplete = jest.fn();
    const { getByText, getByTestId, queryByTestId } = await render(
      <ShadowComparePanel
        playbackPhase="native"
        hasHeardOwnVoice={false}
        doneLabelNl="Klaar"
        onPlayNative={jest.fn()}
        onPlayUser={jest.fn()}
        onRetry={onRetry}
        onComplete={onComplete}
      />
    );

    expect(queryByTestId("shadow-rerecord-btn")).toBeNull();
    expect(getByTestId("shadow-eval-complete-btn").props.accessibilityState).toEqual({
      disabled: false,
      busy: false,
    });

    await fireEvent.press(getByText("Klaar"));
    expect(onComplete).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByText("Nog eens"));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("respects reduced motion, exposes rail accessibility states, and cancels animations on unmount", async () => {
    mockUseReducedMotion.mockReturnValue(true);

    const { getByTestId, unmount } = await render(
      <ShadowComparePanel
        playbackPhase="user"
        hasHeardOwnVoice={false}
        doneLabelNl="Klinkt goed"
        onPlayNative={jest.fn()}
        onPlayUser={jest.fn()}
        onRetry={jest.fn()}
        onNeedsPractice={jest.fn()}
        onComplete={jest.fn()}
      />
    );

    expect(getByTestId("shadow-rail-native").props.accessibilityState).toEqual({ selected: false });
    expect(getByTestId("shadow-rail-user").props.accessibilityState).toEqual({ selected: true });

    await unmount();
    expect(mockCancelAnimation).toHaveBeenCalled();
  });
});
