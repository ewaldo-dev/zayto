import { render } from "@testing-library/react-native";
import { StatsSkeleton } from "../../../src/features/stats/components/StatsSkeleton";

describe("StatsSkeleton", () => {
  test("renders warm parchment skeleton with accessible progressbar label", async () => {
    const { getByLabelText } = await render(<StatsSkeleton />);
    expect(getByLabelText("Voortgang laden")).toBeTruthy();
  });
});
