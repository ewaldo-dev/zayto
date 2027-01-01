import { Platform } from "react-native";
import * as Haptics from "expo-haptics";
import {
  setHapticsEnabled,
  triggerImpactHaptic,
  triggerNotificationHaptic,
  triggerSelectionHaptic,
  triggerStreakHaptic,
} from "../../../src/core/utils/hapticsUtils";

describe("hapticsUtils", () => {
  const originalOsDescriptor = Object.getOwnPropertyDescriptor(Platform, "OS");

  afterEach(() => {
    jest.clearAllMocks();
    setHapticsEnabled(true);
    if (originalOsDescriptor) {
      Object.defineProperty(Platform, "OS", originalOsDescriptor);
    }
  });

  test("triggers selection, impact, and notification haptics with semantic mappings", () => {
    triggerSelectionHaptic();
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);

    triggerImpactHaptic();
    triggerImpactHaptic("medium");
    triggerImpactHaptic("heavy");
    expect(Haptics.impactAsync).toHaveBeenNthCalledWith(1, Haptics.ImpactFeedbackStyle.Light);
    expect(Haptics.impactAsync).toHaveBeenNthCalledWith(2, Haptics.ImpactFeedbackStyle.Medium);
    expect(Haptics.impactAsync).toHaveBeenNthCalledWith(3, Haptics.ImpactFeedbackStyle.Heavy);

    triggerNotificationHaptic();
    triggerNotificationHaptic("warning");
    triggerNotificationHaptic("error");
    expect(Haptics.notificationAsync).toHaveBeenNthCalledWith(
      1,
      Haptics.NotificationFeedbackType.Success
    );
    expect(Haptics.notificationAsync).toHaveBeenNthCalledWith(
      2,
      Haptics.NotificationFeedbackType.Warning
    );
    expect(Haptics.notificationAsync).toHaveBeenNthCalledWith(
      3,
      Haptics.NotificationFeedbackType.Error
    );
  });

  describe("triggerStreakHaptic", () => {
    const pulses = () => [
      ...jest.mocked(Haptics.impactAsync).mock.calls,
      ...jest.mocked(Haptics.notificationAsync).mock.calls,
      ...jest.mocked(Haptics.performAndroidHapticsAsync).mock.calls,
    ];

    test.each([
      ["ios", "leaf", "soft"],
      ["ios", "check", "medium"],
      ["ios", "milestone", "success"],
      ["android", "leaf", "clock-tick"],
      ["android", "check", "context-click"],
      ["android", "milestone", "confirm"],
    ] as const)("%s: %s is one %s pulse", (os, cue, expected) => {
      Object.defineProperty(Platform, "OS", { value: os, configurable: true });
      triggerStreakHaptic(cue);
      expect(pulses()).toEqual([[expected]]);
      expect(Haptics.performAndroidHapticsAsync).toHaveBeenCalledTimes(os === "android" ? 1 : 0);
    });

    test("stays silent on web and with haptics off", () => {
      Object.defineProperty(Platform, "OS", { value: "web", configurable: true });
      triggerStreakHaptic("leaf");
      Object.defineProperty(Platform, "OS", { value: "android", configurable: true });
      setHapticsEnabled(false);
      triggerStreakHaptic("check");
      expect(pulses()).toEqual([]);
    });

    test("never throws on a phone without these pulses", async () => {
      Object.defineProperty(Platform, "OS", { value: "android", configurable: true });
      jest
        .mocked(Haptics.performAndroidHapticsAsync)
        .mockImplementationOnce(() => {
          throw new Error("Unsupported");
        })
        .mockRejectedValueOnce(new Error("Unavailable"));
      expect(() => triggerStreakHaptic("leaf")).not.toThrow();
      triggerStreakHaptic("check");
      await Promise.resolve();
      await Promise.resolve();
      expect(Haptics.performAndroidHapticsAsync).toHaveBeenCalledTimes(2);
    });
  });

  test("stays silent while the learner has haptics off", () => {
    setHapticsEnabled(false);
    triggerSelectionHaptic();
    triggerImpactHaptic("heavy");
    triggerNotificationHaptic("success");
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();

    setHapticsEnabled(true);
    triggerImpactHaptic();
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
  });

  test("is a no-op on web and does not invoke expo-haptics", () => {
    Object.defineProperty(Platform, "OS", {
      value: "web",
      configurable: true,
    });

    triggerSelectionHaptic();
    triggerImpactHaptic("medium");
    triggerNotificationHaptic("warning");

    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  });

  test("swallows synchronous throws from expo-haptics", () => {
    (Haptics.selectionAsync as jest.Mock).mockImplementationOnce(() => {
      throw new Error("Unsupported");
    });
    (Haptics.impactAsync as jest.Mock).mockImplementationOnce(() => {
      throw new Error("Unsupported");
    });
    (Haptics.notificationAsync as jest.Mock).mockImplementationOnce(() => {
      throw new Error("Unsupported");
    });

    expect(() => triggerSelectionHaptic()).not.toThrow();
    expect(() => triggerImpactHaptic("heavy")).not.toThrow();
    expect(() => triggerNotificationHaptic("error")).not.toThrow();
  });

  test("swallows rejected promises from expo-haptics without unhandled rejections", async () => {
    (Haptics.selectionAsync as jest.Mock).mockRejectedValueOnce(new Error("Unavailable"));
    (Haptics.impactAsync as jest.Mock).mockRejectedValueOnce(new Error("Unavailable"));
    (Haptics.notificationAsync as jest.Mock).mockRejectedValueOnce(new Error("Unavailable"));

    triggerSelectionHaptic();
    triggerImpactHaptic("light");
    triggerNotificationHaptic("success");

    await Promise.resolve();
    await Promise.resolve();

    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
  });
});
