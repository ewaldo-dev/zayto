import { render } from "@testing-library/react-native";
import { cancelAnimation, useReducedMotion, withTiming } from "react-native-reanimated";
import { StartPointIcon } from "@suryoye-ui";

const hidden = { includeHiddenElements: true };

describe("StartPointIcon", () => {
  beforeEach(() => {
    jest.mocked(useReducedMotion).mockReturnValue(false);
    jest.mocked(withTiming).mockClear();
    jest.mocked(cancelAnimation).mockClear();
  });

  test.each(["beginner", "heritage", "reader", "returning"] as const)(
    "draws %s and stays out of the row label",
    async (kind) => {
      const view = await render(<StartPointIcon kind={kind} selected={false} />);
      expect(view.getByTestId(`start-point-icon-${kind}`, hidden)).toBeTruthy();
      expect(view.queryByTestId(`start-point-icon-${kind}`)).toBeNull();
    }
  );

  test("pops once when chosen, not on mount and not when the chosen row is tapped again", async () => {
    const view = await render(<StartPointIcon kind="reader" selected />);
    expect(withTiming).not.toHaveBeenCalled();
    await view.rerender(<StartPointIcon kind="reader" selected={false} />);
    expect(withTiming).not.toHaveBeenCalled();

    await view.rerender(<StartPointIcon kind="reader" selected />);
    expect(jest.mocked(withTiming).mock.calls.map(([value]) => value)).toEqual([
      expect.any(Number),
      1,
    ]);
    await view.rerender(<StartPointIcon kind="reader" selected />);
    expect(withTiming).toHaveBeenCalledTimes(2);
  });

  test("stops the pop when another row is chosen and when it leaves", async () => {
    const view = await render(<StartPointIcon kind="returning" selected={false} />);
    await view.rerender(<StartPointIcon kind="returning" selected />);
    jest.mocked(cancelAnimation).mockClear();
    jest.mocked(withTiming).mockClear();
    await view.rerender(<StartPointIcon kind="returning" selected={false} />);
    expect(cancelAnimation).toHaveBeenCalledTimes(1);
    expect(withTiming).not.toHaveBeenCalled();

    jest.mocked(cancelAnimation).mockClear();
    await view.unmount();
    expect(cancelAnimation).toHaveBeenCalledTimes(1);
  });

  test("stands still with reduced motion", async () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    const view = await render(<StartPointIcon kind="heritage" selected={false} />);
    await view.rerender(<StartPointIcon kind="heritage" selected />);
    expect(withTiming).not.toHaveBeenCalled();
  });
});
