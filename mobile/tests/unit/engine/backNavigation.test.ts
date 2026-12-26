import type { Href } from "expo-router";
import {
  navigateBackOrReplace,
  type BackNavigationRouter,
} from "../../../src/engine/backNavigation";

function createMockRouter(canGoBackResult: boolean): BackNavigationRouter {
  return {
    canGoBack: jest.fn(() => canGoBackResult),
    back: jest.fn(),
    replace: jest.fn(),
  };
}

describe("navigateBackOrReplace", () => {
  it("calls router.back() when navigation history exists", () => {
    const router = createMockRouter(true);

    navigateBackOrReplace(router, "/(tabs)/learn");

    expect(router.canGoBack).toHaveBeenCalledTimes(1);
    expect(router.back).toHaveBeenCalledTimes(1);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("calls router.replace(fallback) with a string Href when history is empty", () => {
    const router = createMockRouter(false);
    const fallback: Href = "/(tabs)/learn";

    navigateBackOrReplace(router, fallback);

    expect(router.canGoBack).toHaveBeenCalledTimes(1);
    expect(router.back).not.toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledTimes(1);
    expect(router.replace).toHaveBeenCalledWith(fallback);
  });

  it("calls router.replace(fallback) with a typed route object when history is empty", () => {
    const router = createMockRouter(false);
    const fallback: Href = { pathname: "/reading/[id]", params: { id: "story_1" } };

    navigateBackOrReplace(router, fallback);

    expect(router.canGoBack).toHaveBeenCalledTimes(1);
    expect(router.back).not.toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledTimes(1);
    expect(router.replace).toHaveBeenCalledWith(fallback);
  });
});
