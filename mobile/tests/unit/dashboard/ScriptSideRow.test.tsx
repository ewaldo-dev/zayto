import { fireEvent, render } from "@testing-library/react-native";
import { SCRIPT_LESSONS } from "../../../src/features/alphabet/engine/scriptCurriculum";
import { ScriptSideRow } from "../../../src/features/dashboard/components/ScriptSideRow";
import { useBesidePath } from "../../helpers/besidePath";

jest.mock("../../../src/core/db/repositories", () => ({}));
afterEach(() => jest.restoreAllMocks());

test("offers the script lesson that is due", async () => {
  const onPress = jest.fn();
  const view = await render(
    <ScriptSideRow
      action={{
        kind: "script_lesson",
        lesson: SCRIPT_LESSONS[1],
        completedCount: 1,
        totalCount: 6,
      }}
      onPress={onPress}
    />
  );
  expect(view.getByText(SCRIPT_LESSONS[1].roundMetaNl)).toBeTruthy();
  expect(view.queryByText(/ min/)).toBeNull();
  await fireEvent.press(view.getByText(`Schriftles 2: ${SCRIPT_LESSONS[1].dashboardTitleNl}`));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test("offers the script exam, or the mistakes that come before it", async () => {
  useBesidePath();
  const action = { kind: "script_phase_exam", examKey: "phase_script" } as const;
  const view = await render(
    <ScriptSideRow action={{ ...action, needsRemediation: false }} onPress={jest.fn()} />
  );
  expect(view.getByText("Schrifttoets")).toBeTruthy();
  await view.rerender(
    <ScriptSideRow action={{ ...action, needsRemediation: true }} onPress={jest.fn()} />
  );
  expect(view.getByText("Oefen eerst de tekens die je miste")).toBeTruthy();
});
