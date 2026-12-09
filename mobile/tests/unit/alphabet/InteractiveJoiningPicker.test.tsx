import { fireEvent, render } from "@testing-library/react-native";
import { InteractiveJoiningPicker } from "../../../src/features/alphabet/components/InteractiveJoiningPicker";
import { buildLetterJoiningForms } from "../../../src/features/alphabet/model/alphabetHubModel";

jest.mock("lucide-react-native", () => ({
  Check: () => null,
  MoveLeft: () => null,
}));

describe("InteractiveJoiningPicker", () => {
  test("omits redundant Los tab, starts on Begin, and switches cleanly to Midden and Einde", async () => {
    const model = buildLetterJoiningForms({
      sertoIsolated: "ܒ",
      joiningType: "dual",
    });

    const { getByText, queryByText } = await render(<InteractiveJoiningPicker model={model} />);

    expect(getByText("Rechts naar links")).toBeTruthy();
    expect(queryByText("Los")).toBeNull();
    expect(getByText("Verbindt naar links")).toBeTruthy();

    await fireEvent.press(getByText("Midden"));
    expect(getByText("Verbindt beide kanten")).toBeTruthy();
    const medialContext = getByText("\u2009ܡܒܡ\u2009");
    expect(typeof medialContext.props.children).toBe("string");

    await fireEvent.press(getByText("Einde"));
    expect(getByText("Sluit rechts aan")).toBeTruthy();
  });
});
