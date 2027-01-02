import { BackHandler } from "react-native";
import { act, fireEvent, render } from "@testing-library/react-native";
import { SessionUnsavedView } from "../../../src/features/post-session/components/SessionUnsavedView";

describe("SessionUnsavedView", () => {
  const onRetry = jest.fn();
  const onLeave = jest.fn();
  let pressBack: () => unknown;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(BackHandler, "addEventListener").mockImplementation((_event, handler) => {
      pressBack = handler as () => unknown;
      return { remove: jest.fn() };
    });
  });

  afterEach(() => jest.restoreAllMocks());

  test("Android back waits for a save and leaves otherwise", async () => {
    const props = { onRetry, onLeave };
    const view = await render(<SessionUnsavedView {...props} isSaving />);
    await act(async () => void expect(pressBack()).toBe(true));
    expect(onLeave).not.toHaveBeenCalled();
    await view.rerender(<SessionUnsavedView {...props} isSaving={false} />);
    await act(async () => void expect(pressBack()).toBe(true));
    expect(onLeave).toHaveBeenCalledTimes(1);
    await fireEvent.press(view.getByText("Opnieuw opslaan"));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
