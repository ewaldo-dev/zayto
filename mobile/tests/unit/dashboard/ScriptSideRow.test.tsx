import { fireEvent, render } from "@testing-library/react-native";
import { ScriptSideRow } from "../../../src/features/dashboard/components/ScriptSideRow";
import { useBesidePath } from "../../helpers/besidePath";

jest.mock("../../../src/core/db/repositories", () => ({}));
afterEach(() => jest.restoreAllMocks());

test("offers the script exam, or the mistakes that come before it", async () => {
  useBesidePath();
  const action = { kind: "script_phase_exam", examKey: "phase_script" } as const;
  const onPress = jest.fn();
  const view = await render(
    <ScriptSideRow action={{ ...action, needsRemediation: false }} onPress={onPress} />
  );
  await fireEvent.press(view.getByText("Schrifttoets"));
  expect(onPress).toHaveBeenCalledTimes(1);
  await view.rerender(
    <ScriptSideRow action={{ ...action, needsRemediation: true }} onPress={jest.fn()} />
  );
  expect(view.getByText("Oefen eerst de tekens die je miste")).toBeTruthy();
});
