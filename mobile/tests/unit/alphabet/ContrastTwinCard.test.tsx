import { render } from "@testing-library/react-native";
import { ContrastTwinCard } from "../../../src/features/alphabet/components/ContrastTwinCard";

describe("ContrastTwinCard", () => {
  test("renders side-by-side labeled current and earlier letters with padded Serto glyphs", async () => {
    const { getByText } = await render(
      <ContrastTwinCard
        currentSerto="ܪ"
        currentNameNl="Rish"
        currentSound="r"
        hint={{
          twinOrder: 7,
          twinSerto: "ܕ",
          twinNameNl: "Dolat",
          twinSound: "d",
          tipNl: "Rish (r) heeft de punt boven; Dolat (d) heeft de punt onder.",
        }}
      />
    );

    expect(getByText("NU")).toBeTruthy();
    expect(getByText("EERDER")).toBeTruthy();
    expect(getByText("\u2009ܪ\u2009")).toBeTruthy();
    expect(getByText("\u2009ܕ\u2009")).toBeTruthy();
    expect(getByText("Rish (r)")).toBeTruthy();
    expect(getByText("Dolat (d)")).toBeTruthy();
    expect(getByText("Rish (r) heeft de punt boven; Dolat (d) heeft de punt onder.")).toBeTruthy();
  });
});
