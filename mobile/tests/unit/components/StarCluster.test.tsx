import { render } from "@testing-library/react-native";
import { cancelAnimation, useReducedMotion, withTiming } from "react-native-reanimated";
import { StarCluster } from "@suryoye-ui";

const hidden = { includeHiddenElements: true };

describe("StarCluster", () => {
  beforeEach(() => {
    jest.mocked(useReducedMotion).mockReturnValue(false);
    jest.mocked(withTiming).mockClear();
    jest.mocked(cancelAnimation).mockClear();
  });

  test.each([1, 2, 3] as const)("draws %d stars and stays out of the row label", async (stars) => {
    const view = await render(<StarCluster stars={stars} selected={false} />);
    expect(view.getAllByTestId("star-cluster-star", hidden)).toHaveLength(stars);
    expect(view.queryByTestId("star-cluster-star")).toBeNull();
  });

  test("pops every star once, only when it becomes selected, and ends at normal size", async () => {
    const view = await render(<StarCluster stars={3} selected />);
    expect(withTiming).not.toHaveBeenCalled();
    await view.rerender(<StarCluster stars={3} selected={false} />);
    expect(withTiming).not.toHaveBeenCalled();

    await view.rerender(<StarCluster stars={3} selected />);
    const targets = jest.mocked(withTiming).mock.calls.map(([value]) => value);
    expect(targets).toHaveLength(6);
    expect(targets.filter((value) => value === 1)).toHaveLength(3);

    await view.rerender(<StarCluster stars={3} selected />);
    expect(withTiming).toHaveBeenCalledTimes(6);
  });

  test("stops waiting stars when another row is chosen and when it leaves", async () => {
    const view = await render(<StarCluster stars={2} selected={false} />);
    await view.rerender(<StarCluster stars={2} selected />);
    jest.mocked(cancelAnimation).mockClear();
    await view.rerender(<StarCluster stars={2} selected={false} />);
    expect(cancelAnimation).toHaveBeenCalledTimes(2);

    await view.rerender(<StarCluster stars={2} selected />);
    jest.mocked(cancelAnimation).mockClear();
    await view.unmount();
    expect(cancelAnimation).toHaveBeenCalledTimes(2);
  });

  test("stands still with reduced motion", async () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    const view = await render(<StarCluster stars={3} selected={false} />);
    await view.rerender(<StarCluster stars={3} selected />);
    expect(withTiming).not.toHaveBeenCalled();
  });
});
