import React from "react";
import { render } from "@testing-library/react-native";
import ReadingIndexRedirect from "../../../src/app/reading/index";

const mockUseLocalSearchParams = jest.fn();
const mockRedirect = jest.fn((props: unknown) => {
  void props;
  return null;
});

jest.mock("expo-router", () => ({
  useLocalSearchParams: () => mockUseLocalSearchParams(),
  Redirect: (props: unknown) => {
    mockRedirect(props);
    return null;
  },
}));

describe("ReadingIndexRedirect", () => {
  beforeEach(() => {
    mockUseLocalSearchParams.mockReset();
    mockRedirect.mockClear();
  });

  it("redirects /reading without params to readings section", async () => {
    mockUseLocalSearchParams.mockReturnValue({});
    await render(<ReadingIndexRedirect />);

    expect(mockRedirect).toHaveBeenCalledWith({
      href: {
        pathname: "/(tabs)/dictionary",
        params: { section: "readings" },
      },
    });
  });

  it("redirects ?tab=surcofo (case-insensitive) to surcofo section", async () => {
    mockUseLocalSearchParams.mockReturnValue({ tab: "surcofo" });
    await render(<ReadingIndexRedirect />);

    expect(mockRedirect).toHaveBeenLastCalledWith({
      href: {
        pathname: "/(tabs)/dictionary",
        params: { section: "surcofo" },
      },
    });

    mockUseLocalSearchParams.mockReturnValue({ tab: "SURCOFO" });
    await render(<ReadingIndexRedirect />);

    expect(mockRedirect).toHaveBeenLastCalledWith({
      href: {
        pathname: "/(tabs)/dictionary",
        params: { section: "surcofo" },
      },
    });
  });

  it("normalizes array tab params and falls back unknown values to readings", async () => {
    mockUseLocalSearchParams.mockReturnValue({ tab: ["surcofo", "readings"] });
    await render(<ReadingIndexRedirect />);

    expect(mockRedirect).toHaveBeenLastCalledWith({
      href: {
        pathname: "/(tabs)/dictionary",
        params: { section: "surcofo" },
      },
    });

    mockUseLocalSearchParams.mockReturnValue({ tab: "onbekend" });
    await render(<ReadingIndexRedirect />);

    expect(mockRedirect).toHaveBeenLastCalledWith({
      href: {
        pathname: "/(tabs)/dictionary",
        params: { section: "readings" },
      },
    });
  });
});
