import { fireEvent, render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { FeedbackPromptBanner } from "../../../src/features/feedback/components/FeedbackPromptBanner";

jest.mock("react-native-reanimated", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  const layoutAnimation = { duration: () => undefined };
  return {
    __esModule: true,
    default: { View },
    FadeInUp: layoutAnimation,
    FadeOutUp: layoutAnimation,
  };
});
jest.mock("expo-blur", () => ({
  BlurView: jest.requireActual<typeof import("react-native")>("react-native").View,
}));
jest.mock("lucide-react-native", () => ({ Camera: () => null, X: () => null }));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

describe("FeedbackPromptBanner", () => {
  test("offers wrapping text and 44dp targets", async () => {
    const onPressReport = jest.fn();
    const onDismiss = jest.fn();
    const { getByText, getByLabelText } = await render(
      <FeedbackPromptBanner visible onPressReport={onPressReport} onDismiss={onDismiss} />
    );
    expect(getByText("Scherm melden").props.numberOfLines).toBeUndefined();

    const report = getByLabelText("Feedback melden over dit scherm");
    const dismiss = getByLabelText("Sluit melding");
    expect(StyleSheet.flatten(report.props.style).minHeight).toBe(44);
    expect(StyleSheet.flatten(dismiss.props.style)).toMatchObject({ width: 44, height: 44 });
    await fireEvent.press(report);
    await fireEvent.press(dismiss);
    expect(onPressReport).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
