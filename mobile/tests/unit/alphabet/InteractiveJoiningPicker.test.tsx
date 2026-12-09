import { fireEvent, render } from "@testing-library/react-native";
import { InteractiveJoiningPicker } from "../../../src/features/alphabet/components/InteractiveJoiningPicker";
import { buildLetterJoiningForms } from "../../../src/features/alphabet/model/alphabetHubModel";

jest.mock("lucide-react-native", () => ({
  MoveLeft: () => null,
}));

describe("InteractiveJoiningPicker", () => {
  test("switches positions interactively and keeps unbroken Serto context strings", async () => {
    const model = buildLetterJoiningForms({
      sertoIsolated: "ܒ",
      joiningType: "dual",
    });

    const { getByText } = await render(<InteractiveJoiningPicker model={model} />);

    expect(getByText("Rechts naar links")).toBeTruthy();
    expect(getByText("Alleenstaand")).toBeTruthy();

    await fireEvent.press(getByText("Midden"));
    expect(getByText("Verbindt beide kanten")).toBeTruthy();
    const medialContext = getByText("\u2009ܡܒܡ\u2009");
    expect(typeof medialContext.props.children).toBe("string");

    await fireEvent.press(getByText("Einde"));
    expect(getByText("Sluit rechts aan")).toBeTruthy();
  });
});
