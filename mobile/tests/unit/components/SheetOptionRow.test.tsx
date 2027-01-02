import { Platform } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { SheetOptionRow } from "@suryoye-ui";

const originalOS = Platform.OS;
afterEach(() => {
  Platform.OS = originalOS;
});

const keyDown = (key: string) => ({ nativeEvent: { key }, preventDefault: jest.fn() });

describe("SheetOptionRow as a radio on web", () => {
  it("chooses with the spacebar without scrolling the sheet, and says it is checked", async () => {
    Platform.OS = "web";
    const onPress = jest.fn();
    await render(
      <SheetOptionRow title="Deel 1" selected accessibilityRole="radio" onPress={onPress} />
    );
    const row = screen.getByRole("radio");
    const space = keyDown(" ");
    await fireEvent(row, "keyDown", space);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(space.preventDefault).toHaveBeenCalledTimes(1);

    // Enter already becomes a press in React Native Web.
    const enter = keyDown("Enter");
    await fireEvent(row, "keyDown", enter);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(enter.preventDefault).not.toHaveBeenCalled();
    expect(row.props["aria-checked"] ?? row.props.accessibilityState.checked).toBe(true);
  });

  it("leaves a plain button alone, which already reacts to the spacebar", async () => {
    Platform.OS = "web";
    const onPress = jest.fn();
    await render(<SheetOptionRow title="Deel 1" selected={false} onPress={onPress} />);
    await fireEvent(screen.getByRole("button"), "keyDown", keyDown(" "));
    expect(onPress).not.toHaveBeenCalled();
  });
});
