import { Text, StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { PressableScale } from "../../../src/components/suryoye-ui/PressableScale";

describe("PressableScale", () => {
  test("preserves caller backgroundColor and renders tint overlay below children without clipping shadows", async () => {
    const callerStyle = {
      backgroundColor: "#FCFBF7",
      borderRadius: 14,
      shadowOpacity: 0.1,
      shadowRadius: 6,
    };

    const { getByRole, getByTestId, getByText } = await render(
      <PressableScale accessibilityRole="button" style={callerStyle}>
        <Text>Actie</Text>
      </PressableScale>
    );

    const button = getByRole("button");
    const overlay = getByTestId("pressable-tint-overlay");
    const label = getByText("Actie");

    fireEvent(button, "pressIn");

    const buttonStyle = StyleSheet.flatten(button.props.style);
    expect(buttonStyle.backgroundColor).toBe("#FCFBF7");
    expect(buttonStyle.overflow).toBeUndefined();

    const overlayStyle = StyleSheet.flatten(overlay.props.style);
    expect(overlayStyle.borderRadius).toBe(14);
    expect(overlay.props.pointerEvents).toBe("none");

    // Tint overlay must be mounted before children so text/icons stay crisp on top
    const childOrder = button.children.map((child) =>
      typeof child === "object" && child !== null ? child.props : null
    );
    expect(childOrder[0]?.testID).toBe("pressable-tint-overlay");
    expect(label).toBeTruthy();
  });
});
