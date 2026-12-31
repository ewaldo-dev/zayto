import { render } from "@testing-library/react-native";
import { cancelAnimation, useReducedMotion, withTiming } from "react-native-reanimated";
import { OliveTwig } from "@suryoye-ui";

const hidden = { includeHiddenElements: true };

describe("OliveTwig", () => {
  beforeEach(() => {
    jest.mocked(useReducedMotion).mockReturnValue(false);
    jest.mocked(withTiming).mockClear();
    jest.mocked(cancelAnimation).mockClear();
  });

  test.each([1, 2, 3] as const)(
    "draws %d olives and stays out of the row label",
    async (olives) => {
      const view = await render(<OliveTwig olives={olives} selected={false} />);
      expect(view.getAllByTestId("olive-twig-fruit", hidden)).toHaveLength(olives);
      expect(view.queryByTestId("olive-twig")).toBeNull();
    }
  );

  test("sways at most 300 ms, once, and only when it becomes selected", async () => {
    const view = await render(<OliveTwig olives={2} selected />);
    expect(withTiming).not.toHaveBeenCalled();

    await view.rerender(<OliveTwig olives={2} selected={false} />);
    expect(withTiming).not.toHaveBeenCalled();

    await view.rerender(<OliveTwig olives={2} selected />);
    const calls = jest.mocked(withTiming).mock.calls;
    expect(calls.reduce((sum, [, config]) => sum + (config?.duration ?? 0), 0)).toBeLessThanOrEqual(
      300
    );
    expect(calls.at(-1)?.[0]).toBe(0);
  });

  test("stops its sway when another row is chosen and when it leaves", async () => {
    const view = await render(<OliveTwig olives={1} selected={false} />);
    await view.rerender(<OliveTwig olives={1} selected />);
    jest.mocked(cancelAnimation).mockClear();
    jest.mocked(withTiming).mockClear();
    await view.rerender(<OliveTwig olives={1} selected={false} />);
    expect(cancelAnimation).toHaveBeenCalledTimes(1);
    expect(withTiming).not.toHaveBeenCalled();

    jest.mocked(cancelAnimation).mockClear();
    await view.unmount();
    expect(cancelAnimation).toHaveBeenCalledTimes(1);
  });

  test("stands still with reduced motion", async () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    const view = await render(<OliveTwig olives={3} selected={false} />);
    await view.rerender(<OliveTwig olives={3} selected />);
    expect(withTiming).not.toHaveBeenCalled();
  });
});
